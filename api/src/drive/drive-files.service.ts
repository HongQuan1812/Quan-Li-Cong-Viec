/* Đọc tệp trên Google Drive (docs 06, mục Bản thật đọc tệp Drive thế nào; docs 10, mục Bảo mật): máy chủ dùng token của người chọn tệp,
   hỏi thông tin tệp (còn không, sửa lúc nào), đọc nội dung chuyển tiếp từng phần, không ghi xuống ổ đĩa. Google Docs / Sheets / Slides: export.
   Cấp access token ngắn hạn cho Google Picker. Tài khoản kết nối bằng bản giả (không có refresh token): Drive mẫu (demo-drive.ts).
   Chép phần cấp token, Picker từ nơi lưu Google Drive ở trang Sao lưu của Cổng xử lí đơn. */
import { Readable } from 'node:stream';
import { Injectable } from '@nestjs/common';
import {
  DRIVE_EXPORT_FORMATS,
  DRIVE_MESSAGES,
  driveFileNameOf,
  isDriveLink,
  type DriveFileChoice,
  type DriveLostReason,
  type DrivePickerResponse,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { AppConfig } from '../config/app-config';
import { FileStorageService } from '../files/file-storage.service';
import type { DriveAccount } from '../generated/prisma/client';
import { demoDriveContent, demoDriveFiles, demoDriveMeta } from './demo-drive';
import { decryptToken } from './drive-token';

/** Nơi đổi refresh token lấy access token, nơi hỏi tệp của Drive API. */
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
/** Chờ Google trả lời tối đa, mili giây (đọc nội dung: chỉ chờ lúc bắt đầu trả). */
const GOOGLE_TIMEOUT_MS = 15_000;
/** Dùng lại access token đến trước khi hết hạn chừng này, mili giây. */
const TOKEN_MARGIN_MS = 60_000;

/** Thông tin một tệp trên Drive, lấy từ Google (không lấy từ trình duyệt). */
export interface DriveFileMeta {
  fileId: string;
  /** tên như khi xem trong app (Docs, Sheets, Slides: thêm đuôi bản export) */
  name: string;
  mimeType: string;
  /** số byte; Docs, Sheets, Slides: 0 */
  size: number;
  modifiedAt: Date;
  /** chỉ drive.google.com, docs.google.com; không có: null */
  webViewLink: string | null;
}

/** Tệp Drive đã lưu: đủ để đọc lại bằng token của người chọn tệp. */
export interface StoredDriveFile {
  driveFileId: string | null;
  driveUserId: string | null;
  driveGoogleSub: string | null;
  driveMimeType: string | null;
  /** ngừng chia sẻ với nhóm / rời nhóm mà không chép được: không đọc nữa */
  driveStopped: boolean;
  /** lí do mất tệp đã ghi (driveStopped: giữ lí do này) */
  driveLostReason: DriveLostReason | null;
}

/** Không đọc được tệp Drive (Mất tệp), kèm lí do. */
export class DriveLostError extends Error {
  /** @param reason  vì sao */
  constructor(readonly reason: DriveLostReason) {
    super(DRIVE_MESSAGES.lost[reason]);
  }
}

/** Nội dung một tệp Drive để chuyển tiếp. */
export interface DriveContent {
  body: Readable;
  /** số byte nếu biết trước (tệp thường); export: null */
  size: number | null;
}

@Injectable()
export class DriveFilesService {
  /** Access token còn hạn theo tài khoản (giữ trong bộ nhớ, không ghi database). */
  private readonly accessTokens = new Map<string, { token: string; expiresAt: number }>();

  /**
   * @param prisma     tìm tài khoản Drive của người chọn tệp
   * @param appConfig  OAuth client, API key của Picker, API giả / thật
   * @param storage    nội dung Drive mẫu (bản giả)
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly appConfig: AppConfig,
    private readonly storage: FileStorageService,
  ) {}

  /* JUST FOR DEMO: START · tài khoản kết nối bằng bản giả dev-google-drive (không có refresh token) đọc Drive mẫu. Bản thật: luôn gọi Google */
  /**
   * Tài khoản đọc Drive mẫu không.
   * @param account  tài khoản
   * @returns        true khi không có refresh token và đang bật dev-google-drive
   */
  private isDemo(account: DriveAccount): boolean {
    return !account.encryptedRefreshToken && this.appConfig.usesDemoApi('dev-google-drive');
  }
  /* JUST FOR DEMO: END */

  /**
   * Một tài khoản Drive của chính người dùng (docs 10, Bảo mật điểm 1: chỉ nhận tài khoản đứng tên người gửi).
   * @param userId     người dùng
   * @param accountId  id tài khoản
   * @returns          tài khoản
   * @throws           404 không có, hoặc không phải của mình
   */
  async ownAccount(userId: string, accountId: string): Promise<DriveAccount> {
    const account = await this.prisma.driveAccount.findFirst({ where: { id: accountId, userId } });
    if (!account) throw new ApiException(404, DRIVE_MESSAGES.accountNotFound);
    return account;
  }

  /**
   * Tài khoản đã chọn một tệp Drive (người chọn tệp + mã tài khoản Google).
   * @param file  tệp Drive đã lưu
   * @returns     tài khoản
   * @throws      DriveLostError 'disconnected' khi người đó đã ngắt kết nối · tệp đã ngừng đọc (driveStopped): lí do đã ghi, không dùng token
   */
  private async accountOf(file: StoredDriveFile): Promise<DriveAccount> {
    if (file.driveStopped) throw new DriveLostError(file.driveLostReason ?? 'stopped');
    const account =
      file.driveUserId && file.driveGoogleSub
        ? await this.prisma.driveAccount.findUnique({ where: { userId_googleSub: { userId: file.driveUserId, googleSub: file.driveGoogleSub } } })
        : null;
    if (!account) throw new DriveLostError('disconnected');
    return account;
  }

  /**
   * Các tệp Drive còn tài khoản (không gọi Google): dùng khi mở danh sách để biết tệp nào mất vì ngắt kết nối.
   * @param files  tệp Drive đã lưu
   * @returns      các khóa 'userId:googleSub' còn kết nối
   */
  async connectedKeys(files: readonly StoredDriveFile[]): Promise<Set<string>> {
    const userIds = [...new Set(files.map((file) => file.driveUserId).filter((userId): userId is string => !!userId))];
    if (!userIds.length) return new Set();
    const accounts = await this.prisma.driveAccount.findMany({ where: { userId: { in: userIds } }, select: { userId: true, googleSub: true } });
    return new Set(accounts.map((account) => `${account.userId}:${account.googleSub}`));
  }

  /**
   * Access token còn hạn của một tài khoản (đổi từ refresh token đã mã hóa).
   * @param account  tài khoản có refresh token
   * @returns        access token
   * @throws         DriveLostError 'revoked' khi Google từ chối (thu hồi quyền, hết hạn, đổi GOOGLE_CLIENT_SECRET) · 502 Google không trả lời
   */
  private async accessToken(account: DriveAccount): Promise<string> {
    const cached = this.accessTokens.get(account.id);
    if (cached && cached.expiresAt > Date.now() + TOKEN_MARGIN_MS) return cached.token;

    const google = this.appConfig.google;
    const refreshToken = google && account.encryptedRefreshToken ? decryptToken(account.encryptedRefreshToken, google.clientSecret) : null;
    if (!google || !refreshToken) throw new DriveLostError('revoked');
    const response = await this.callGoogle(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: google.clientId, client_secret: google.clientSecret, refresh_token: refreshToken, grant_type: 'refresh_token' }),
    });
    if (response.status === 400 || response.status === 401) throw new DriveLostError('revoked');
    if (!response.ok) throw new ApiException(502, DRIVE_MESSAGES.googleFailed);
    const tokens = (await response.json()) as { access_token: string; expires_in?: number };
    this.accessTokens.set(account.id, { token: tokens.access_token, expiresAt: Date.now() + (tokens.expires_in ?? 3600) * 1000 });
    return tokens.access_token;
  }

  /**
   * Gọi Google, lỗi mạng thì báo 502.
   * @param url   đường dẫn
   * @param init  tùy chọn fetch
   * @returns     response
   * @throws      502 không gọi được Google
   */
  private async callGoogle(url: string, init: RequestInit = {}): Promise<Response> {
    try {
      return await fetch(url, { ...init, signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS) });
    } catch {
      throw new ApiException(502, DRIVE_MESSAGES.googleFailed);
    }
  }

  /**
   * Thông tin một tệp, hỏi Google bằng token của tài khoản (quyền drive.file: Google chỉ trả lời khi tài khoản đã chọn tệp này).
   * @param account  tài khoản
   * @param fileId   id tệp trên Drive
   * @returns        thông tin tệp
   * @throws         DriveLostError 'deleted' (không có, vào thùng rác, không được đọc) / 'revoked' · 502 Google lỗi
   */
  private async metadataOf(account: DriveAccount, fileId: string): Promise<DriveFileMeta> {
    /* JUST FOR DEMO: START · Drive mẫu. Bản thật: chỉ hỏi Google */
    if (this.isDemo(account)) {
      const demoMeta = await demoDriveMeta(this.storage, fileId);
      if (!demoMeta) throw new DriveLostError('deleted');
      return demoMeta;
    }
    /* JUST FOR DEMO: END */

    const accessToken = await this.accessToken(account);
    const fields = 'id,name,mimeType,size,modifiedTime,webViewLink,trashed';
    const response = await this.callGoogle(`${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?fields=${fields}&supportsAllDrives=true`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (response.status === 401) throw new DriveLostError('revoked');
    if (response.status === 404 || response.status === 403) throw new DriveLostError('deleted');
    if (!response.ok) throw new ApiException(502, DRIVE_MESSAGES.googleFailed);
    const file = (await response.json()) as { id: string; name: string; mimeType: string; size?: string; modifiedTime: string; webViewLink?: string; trashed?: boolean };
    if (file.trashed) throw new DriveLostError('deleted');
    return {
      fileId: file.id,
      name: driveFileNameOf(file.name, file.mimeType),
      mimeType: file.mimeType,
      size: Number(file.size ?? 0),
      modifiedAt: new Date(file.modifiedTime),
      webViewLink: file.webViewLink && isDriveLink(file.webViewLink) ? file.webViewLink : null,
    };
  }

  /**
   * Thông tin một tệp Drive đã lưu (trang nguồn, đọc tệp): còn không, sửa lúc nào.
   * @param file  tệp Drive đã lưu
   * @returns     thông tin tệp
   * @throws      DriveLostError khi không đọc được · 502 Google lỗi
   */
  async inspect(file: StoredDriveFile): Promise<DriveFileMeta> {
    return this.metadataOf(await this.accountOf(file), file.driveFileId ?? '');
  }

  /**
   * Kiểm một tệp người dùng vừa chọn bằng Picker trước khi lưu vào nguồn: tài khoản phải của chính người gửi,
   * đọc thông tin bằng token của tài khoản đó (docs 10, Bảo mật điểm 1).
   * @param userId  người gửi
   * @param choice  tài khoản, id tệp
   * @returns       tài khoản, thông tin tệp lấy từ Google
   * @throws        422 tài khoản không phải của mình, không đọc được tệp · 502 Google lỗi
   */
  async choose(userId: string, choice: DriveFileChoice): Promise<{ account: DriveAccount; meta: DriveFileMeta }> {
    const account = await this.prisma.driveAccount.findFirst({ where: { id: choice.accountId, userId } });
    if (!account) throw new ApiException(422, DRIVE_MESSAGES.fileUnreadable);
    try {
      return { account, meta: await this.metadataOf(account, choice.fileId) };
    } catch (error) {
      if (error instanceof DriveLostError) throw new ApiException(422, DRIVE_MESSAGES.fileUnreadable);
      throw error;
    }
  }

  /**
   * Nội dung một tệp: tải thẳng, hoặc export (Docs, Sheets, Slides); chuyển tiếp, không ghi xuống ổ đĩa.
   * @param account  tài khoản
   * @param meta     thông tin tệp (vừa hỏi)
   * @returns        nội dung
   * @throws         DriveLostError · 422 quá cỡ export · 502 Google lỗi
   */
  private async contentOf(account: DriveAccount, meta: DriveFileMeta): Promise<DriveContent> {
    /* JUST FOR DEMO: START · Drive mẫu. Bản thật: chỉ đọc từ Google */
    if (this.isDemo(account)) {
      const content = await demoDriveContent(this.storage, meta.fileId);
      if (!content) throw new DriveLostError('deleted');
      return { body: Readable.from(content), size: content.byteLength };
    }
    /* JUST FOR DEMO: END */

    const accessToken = await this.accessToken(account);
    const exported = DRIVE_EXPORT_FORMATS[meta.mimeType];
    const url = exported
      ? `${DRIVE_FILES_URL}/${encodeURIComponent(meta.fileId)}/export?mimeType=${encodeURIComponent(exported.mimeType)}`
      : `${DRIVE_FILES_URL}/${encodeURIComponent(meta.fileId)}?alt=media&supportsAllDrives=true`;
    const response = await this.callGoogle(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (response.status === 401) throw new DriveLostError('revoked');
    if (response.status === 404) throw new DriveLostError('deleted');
    if (exported && response.status === 403) throw new ApiException(422, DRIVE_MESSAGES.exportTooBig(meta.name));
    if (!response.ok || !response.body) throw new ApiException(502, DRIVE_MESSAGES.googleFailed);
    return { body: Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]), size: exported ? null : meta.size };
  }

  /**
   * Đọc một tệp Drive đã lưu bằng token của người chọn tệp.
   * @param file  tệp Drive đã lưu
   * @returns     thông tin tệp (để ghi Tệp đã sửa), nội dung
   * @throws      DriveLostError · 422 quá cỡ export · 502 Google lỗi
   */
  async open(file: StoredDriveFile): Promise<{ meta: DriveFileMeta; content: DriveContent }> {
    const account = await this.accountOf(file);
    const meta = await this.metadataOf(account, file.driveFileId ?? '');
    return { meta, content: await this.contentOf(account, meta) };
  }

  /**
   * Đọc một tệp mình vừa chọn ở Picker (xem trước ở form, chưa lưu), bằng token của chính mình.
   * @param userId  người xem
   * @param choice  tài khoản, id tệp
   * @returns       thông tin tệp, nội dung
   * @throws        404 tài khoản không phải của mình, không đọc được tệp · 422 quá cỡ export · 502 Google lỗi
   */
  async openChosen(userId: string, choice: DriveFileChoice): Promise<{ meta: DriveFileMeta; content: DriveContent }> {
    const account = await this.ownAccount(userId, choice.accountId);
    try {
      const meta = await this.metadataOf(account, choice.fileId);
      return { meta, content: await this.contentOf(account, meta) };
    } catch (error) {
      if (error instanceof DriveLostError) throw new ApiException(404, DRIVE_MESSAGES.fileUnreadable);
      throw error;
    }
  }

  /**
   * Mở Google Picker cho một tài khoản của mình: access token ngắn hạn (drive.file), API key, appId (số hiệu project, phần đầu client id).
   * @param userId     người dùng
   * @param accountId  id tài khoản
   * @returns          'google'; tài khoản bản giả: 'demo' kèm tệp Drive mẫu
   * @throws           404 không phải của mình · 503 chưa có GOOGLE_PICKER_API_KEY · 409 Google từ chối cấp token
   */
  async pickerSession(userId: string, accountId: string): Promise<DrivePickerResponse> {
    const account = await this.ownAccount(userId, accountId);
    /* JUST FOR DEMO: START · tài khoản bản giả: Picker giả lập với tệp Drive mẫu. Bản thật: luôn trả token cho Google Picker */
    if (this.isDemo(account)) return { kind: 'demo', files: await demoDriveFiles(this.storage) };
    /* JUST FOR DEMO: END */

    const google = this.appConfig.google;
    if (!google?.pickerApiKey) throw new ApiException(503, DRIVE_MESSAGES.pickerUnavailable);
    try {
      const accessToken = await this.accessToken(account);
      return { kind: 'google', accessToken, apiKey: google.pickerApiKey, appId: google.clientId.split('-')[0] ?? '' };
    } catch (error) {
      if (error instanceof DriveLostError) throw new ApiException(409, DRIVE_MESSAGES.accountRevoked(account.email));
      throw error;
    }
  }
}
