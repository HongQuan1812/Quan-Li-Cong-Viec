/* Nơi lưu Google Drive của trang Sao lưu (docs 13; chép Cổng xử lí đơn): kết nối tài khoản Google (popup, quyền drive.file: app chỉ thấy tệp, thư mục do nó tạo
   hoặc Admin chọn bằng Google Picker), cấp token cho Picker, kiểm thư mục đã chọn, tải tệp sao lưu lên, xóa bản cũ.
   Kết nối, mã hóa, đổi token dùng chung với Drive của người dùng (google/google-connect, google/google-token), với target BACKUP_DRIVE_CONNECT riêng
   (redirect URI <địa chỉ app>/api/backups/google-drive/callback, phải khai báo thêm trong OAuth client). Tài khoản không lưu thành DriveAccount:
   lần kết nối giữ trong bộ nhớ (driveGrantId) tới khi Admin bấm Lưu nơi lưu. */
import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { Injectable } from '@nestjs/common';
import { DRIVE_ROOT_FOLDER_ID, type BackupDriveGrant, type BackupDrivePickerResponse, type GoogleConnectMode } from '@qlcv/shared';
import { GoogleOAuthService } from '../auth/google-oauth.service';
import { AppConfig } from '../config/app-config';
import type { BackupTarget as BackupTargetRow } from '../generated/prisma/client';
import { BACKUP_DRIVE_CONNECT, buildConnectAuthorizeUrl, createConnectState, pickerAppIdOf, type GoogleConnectState } from '../google/google-connect';
import { encryptToken, refreshAccessToken } from '../google/google-token';

/** Chờ Google trả lời tối đa (gọi API), mili giây; tải tệp lên không giới hạn. */
const GOOGLE_TIMEOUT_MS = 15_000;
const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable';
const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';

/** Lần kết nối giữ được bao lâu nếu chưa bấm Lưu, mili giây. */
const DRIVE_GRANT_TTL_MS = 30 * 60 * 1000;

/** Một tài khoản Drive: của nơi lưu, hoặc lần kết nối chưa gắn vào nơi lưu nào (chờ Admin bấm Lưu). */
export interface DriveGrant {
  /** email tài khoản Google */
  email: string;
  /** refresh token đã mã hóa; null = bản giả dev-google-drive (không có quyền thật) */
  encryptedRefreshToken: string | null;
}

/**
 * Đường dẫn mở một tệp trên Google Drive.
 * @param fileId  id tệp Drive
 * @returns       vd https://drive.google.com/file/d/<id>/view
 */
export function driveFileUrlOf(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`;
}

/**
 * Đường dẫn mở một thư mục trên Google Drive.
 * @param folderId  id thư mục Drive
 * @returns         vd https://drive.google.com/drive/folders/<id>; My Drive thì đường dẫn My Drive
 */
export function driveFolderUrlOf(folderId: string): string {
  return folderId === DRIVE_ROOT_FOLDER_ID ? 'https://drive.google.com/drive/my-drive' : `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;
}

/**
 * Câu lỗi đọc được từ response lỗi của Google.
 * @param response  response không thành công
 * @param action    đang làm gì, vd 'tải tệp lên Drive'
 * @returns         câu lỗi
 */
async function googleError(response: Response, action: string): Promise<Error> {
  const body = (await response.text()).slice(0, 300);
  return new Error(`Google Drive từ chối ${action} (${response.status}): ${body}`);
}

/**
 * Tài khoản Google của một nơi lưu.
 * @param target  nơi lưu Drive
 * @returns       email và refresh token đã mã hóa
 */
export function accountOf(target: BackupTargetRow): DriveGrant {
  return { email: target.googleAccount ?? '', encryptedRefreshToken: target.googleRefreshToken };
}

@Injectable()
export class GoogleDriveBackupService {
  /** Các lần kết nối đang chờ Lưu, theo driveGrantId. Giữ trong bộ nhớ: backend khởi động lại thì phải kết nối lại. */
  private readonly grants = new Map<string, DriveGrant & { userId: string; expiresAt: number }>();

  /**
   * @param config              OAuth client của Google, API key của Picker, API giả / thật
   * @param googleOAuthService  đổi code lấy ID token, refresh token
   */
  constructor(
    private readonly config: AppConfig,
    private readonly googleOAuthService: GoogleOAuthService,
  ) {}

  /** Cách kết nối tài khoản của máy chủ: bản giả (gõ email), cửa sổ Google, hoặc chưa cấu hình Google. */
  get connectMode(): GoogleConnectMode {
    if (this.config.usesDemoApi('dev-google-drive')) return 'demo';
    return this.config.google ? 'google' : 'unavailable';
  }

  /**
   * Giữ một lần kết nối tài khoản Drive để Admin gắn vào nơi lưu khi bấm Lưu.
   * @param userId  người kết nối (chỉ người này dùng được)
   * @param grant   email và refresh token đã mã hóa
   * @returns       driveGrantId (ngẫu nhiên, dùng một lần) và email
   */
  createGrant(userId: string, grant: DriveGrant): BackupDriveGrant {
    const now = Date.now();
    for (const [grantId, stored] of this.grants) if (stored.expiresAt <= now) this.grants.delete(grantId);
    const driveGrantId = randomBytes(24).toString('base64url');
    this.grants.set(driveGrantId, { ...grant, userId, expiresAt: now + DRIVE_GRANT_TTL_MS });
    return { driveGrantId, email: grant.email };
  }

  /**
   * Xem một lần kết nối mà không bỏ (để mở Picker trước khi Lưu).
   * @param grantId  driveGrantId giao diện gửi kèm
   * @param userId   người đang chọn thư mục
   * @returns        email, refresh token; không có, quá hạn hoặc của người khác thì null
   */
  peekGrant(grantId: string, userId: string): DriveGrant | null {
    const stored = this.grants.get(grantId);
    if (!stored || stored.userId !== userId || stored.expiresAt <= Date.now()) return null;
    return { email: stored.email, encryptedRefreshToken: stored.encryptedRefreshToken };
  }

  /**
   * Lấy (và bỏ) một lần kết nối để gắn vào nơi lưu.
   * @param grantId  driveGrantId giao diện gửi kèm
   * @param userId   người đang lưu
   * @returns        email, refresh token; không có, quá hạn hoặc của người khác thì null
   */
  takeGrant(grantId: string, userId: string): DriveGrant | null {
    const grant = this.peekGrant(grantId, userId);
    if (grant) this.grants.delete(grantId);
    return grant;
  }

  /**
   * Bắt đầu kết nối (bản thật): state, mã PKCE và đường dẫn sang Google.
   * @param userId  người bấm Kết nối
   * @returns       state cần đặt vào cookie và đường dẫn; chưa có OAuth client thì null
   */
  startConnect(userId: string): { connectState: GoogleConnectState; url: string } | null {
    const google = this.config.google;
    if (!google) return null;
    const connectState = createConnectState(userId);
    return { connectState, url: buildConnectAuthorizeUrl(google, BACKUP_DRIVE_CONNECT, connectState) };
  }

  /**
   * Google chuyển về: đổi code lấy refresh token và email, giữ thành một lần kết nối chờ Admin bấm Lưu (refresh token mã hóa).
   * @param connectState  state đọc từ cookie
   * @param code          mã Google gửi kèm
   * @returns             driveGrantId và email; Google từ chối, không có refresh token hoặc email chưa xác minh thì null
   */
  async finishConnect(connectState: GoogleConnectState, code: string): Promise<BackupDriveGrant | null> {
    const google = this.config.google;
    if (!google) return null;
    const exchanged = await this.googleOAuthService.exchangeCode(google, code, connectState.codeVerifier, google.backupDriveRedirectUri);
    if (!exchanged?.refreshToken) return null;
    return this.createGrant(connectState.userId, { email: exchanged.identity.email, encryptedRefreshToken: encryptToken(exchanged.refreshToken, google.clientSecret) });
  }

  /**
   * Lấy access token mới từ refresh token đã lưu.
   * @param account  tài khoản: email và refresh token đã mã hóa (của nơi lưu, hoặc lần kết nối chưa Lưu)
   * @returns        access token
   * @throws         lỗi khi chưa kết nối, kết nối bằng bản giả, đã đổi GOOGLE_CLIENT_SECRET, tài khoản đã thu hồi quyền, hoặc không gọi được Google
   */
  private async accessToken(account: DriveGrant): Promise<string> {
    if (!this.config.google) throw new Error('Máy chủ chưa cấu hình Google (GOOGLE_CLIENT_ID).');
    if (account.email && !account.encryptedRefreshToken) {
      throw new Error('Tài khoản Google này được kết nối bằng bản giả (dev-google-drive), không lưu thật lên Drive được.');
    }
    if (!account.encryptedRefreshToken) throw new Error('Chưa kết nối tài khoản Google Drive (hoặc cần kết nối lại).');
    const refreshed = await refreshAccessToken(this.config.google, account.encryptedRefreshToken);
    if (refreshed === 'revoked') throw new Error('Tài khoản Google đã thu hồi quyền hoặc hết hạn: sửa nơi lưu, bấm “Đổi tài khoản” để kết nối lại.');
    if (refreshed === 'failed') throw new Error('Không gọi được Google để cấp quyền, thử lại sau.');
    return refreshed.token;
  }

  /**
   * Mở Google Picker cho một tài khoản: access token ngắn hạn, API key, appId.
   * @param account  email và refresh token đã mã hóa (lần kết nối chưa Lưu, hoặc của nơi lưu đang sửa)
   * @returns        'google' kèm token; tài khoản kết nối bằng bản giả thì 'demo'; chưa có API key thì null
   * @throws         lỗi khi Google từ chối cấp token (đã thu hồi quyền…)
   */
  async pickerSession(account: DriveGrant): Promise<BackupDrivePickerResponse | null> {
    /* JUST FOR DEMO: START · tài khoản kết nối bằng bản giả dev-google-drive không có refresh token: giao diện cho gõ tên thư mục.
       Bản thật: luôn có refresh token, trả token cho Picker */
    if (!account.encryptedRefreshToken) return { kind: 'demo' };
    /* JUST FOR DEMO: END */

    const google = this.config.google;
    if (!google?.pickerApiKey) return null;
    const accessToken = await this.accessToken(account);
    return { kind: 'google', accessToken, apiKey: google.pickerApiKey, appId: pickerAppIdOf(google) };
  }

  /**
   * Kiểm một thư mục Admin vừa chọn bằng Picker: app mở được, là thư mục, chưa vào thùng rác.
   * @param account   email và refresh token đã mã hóa của tài khoản sẽ lưu vào
   * @param folderId  id thư mục
   * @returns         tên thư mục trên Drive; không mở được thì null
   * @throws          lỗi khi không lấy được access token
   */
  async checkFolder(account: DriveGrant, folderId: string): Promise<string | null> {
    const accessToken = await this.accessToken(account);
    const response = await fetch(`${DRIVE_FILES_URL}/${encodeURIComponent(folderId)}?fields=name,mimeType,trashed`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const folder = (await response.json()) as { name?: string; mimeType?: string; trashed?: boolean };
    return folder.mimeType === DRIVE_FOLDER_MIME && !folder.trashed && folder.name ? folder.name : null;
  }

  /**
   * Tạo một thư mục mới trên Drive (quyền drive.file cho tạo trong My Drive hoặc trong thư mục Admin đã chọn bằng Picker).
   * Picker không tạo được thư mục, nên Admin gõ tên thư mục mới và máy chủ tạo lúc lưu nơi lưu.
   * @param account   email và refresh token đã mã hóa của tài khoản
   * @param parentId  thư mục cha ('root' = My Drive)
   * @param name      tên thư mục mới
   * @returns         id và tên thư mục vừa tạo
   * @throws          lỗi khi không lấy được access token, hoặc Drive từ chối (không có quyền vào thư mục cha…)
   */
  async createFolder(account: DriveGrant, parentId: string, name: string): Promise<{ id: string; name: string }> {
    const accessToken = await this.accessToken(account);
    const response = await fetch(`${DRIVE_FILES_URL}?fields=id,name`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, mimeType: DRIVE_FOLDER_MIME, parents: [parentId] }),
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
    });
    if (!response.ok) throw await googleError(response, 'tạo thư mục');
    const created = (await response.json()) as { id: string; name?: string };
    return { id: created.id, name: created.name ?? name };
  }

  /**
   * Thư mục của nơi lưu trên Drive (Admin chọn bằng Picker), kiểm lại còn mở được không.
   * @param target       nơi lưu Drive
   * @param accessToken  access token
   * @returns            id thư mục ('root' = My Drive)
   * @throws             lỗi khi chưa chọn thư mục, thư mục đã xóa hoặc app không còn quyền
   */
  private async folderId(target: BackupTargetRow, accessToken: string): Promise<string> {
    if (!target.googleFolderId) throw new Error('Nơi lưu chưa chọn thư mục trên Drive: sửa nơi lưu, bấm “Chọn…”.');
    if (target.googleFolderId === DRIVE_ROOT_FOLDER_ID) return DRIVE_ROOT_FOLDER_ID;
    const existing = await fetch(`${DRIVE_FILES_URL}/${encodeURIComponent(target.googleFolderId)}?fields=trashed`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
    });
    if (!existing.ok || ((await existing.json()) as { trashed?: boolean }).trashed) {
      throw new Error('Thư mục trên Drive đã bị xóa hoặc app không còn quyền vào: sửa nơi lưu, bấm “Chọn…” để chọn lại.');
    }
    return target.googleFolderId;
  }

  /**
   * Tải tệp sao lưu lên thư mục của nơi lưu (tải kiểu resumable, đọc dần từ ổ đĩa).
   * @param target    nơi lưu Drive
   * @param filePath  tệp trên máy chủ
   * @param fileName  tên tệp trên Drive
   * @returns         id tệp trên Drive
   */
  async upload(target: BackupTargetRow, filePath: string, fileName: string): Promise<string> {
    const accessToken = await this.accessToken(accountOf(target));
    const parentId = await this.folderId(target, accessToken);
    const { size } = await stat(filePath);

    // Mở phiên tải lên, rồi gửi cả tệp
    const session = await fetch(DRIVE_UPLOAD_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', 'X-Upload-Content-Type': 'application/gzip', 'X-Upload-Content-Length': String(size) },
      body: JSON.stringify({ name: fileName, parents: [parentId] }),
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
    });
    const uploadUrl = session.headers.get('Location');
    if (!session.ok || !uploadUrl) throw await googleError(session, 'mở phiên tải lên');
    const uploaded = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/gzip', 'Content-Length': String(size) },
      body: Readable.toWeb(createReadStream(filePath)) as ReadableStream,
      duplex: 'half',
    } as RequestInit);
    if (!uploaded.ok) throw await googleError(uploaded, 'tải tệp lên');
    return ((await uploaded.json()) as { id: string }).id;
  }

  /**
   * Xóa một bản cũ trên Drive (đã không còn thì thôi).
   * @param target       nơi lưu Drive
   * @param driveFileId  id tệp
   */
  async remove(target: BackupTargetRow, driveFileId: string): Promise<void> {
    const accessToken = await this.accessToken(accountOf(target));
    const response = await fetch(`${DRIVE_FILES_URL}/${encodeURIComponent(driveFileId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
    });
    if (!response.ok && response.status !== 404) throw await googleError(response, 'xóa bản cũ');
  }
}
