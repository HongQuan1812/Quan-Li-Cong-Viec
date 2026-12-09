/* Tài khoản Google Drive đã kết nối của từng người (docs 06, mục Trang Tôi; docs 10, mục Bảo mật): danh sách, kết nối (bản thật: popup Google,
   bản giả dev-google-drive: gõ email), ngắt kết nối (thu hồi token ở Google rồi xóa). Mỗi người nhiều tài khoản, ghi theo mã tài khoản Google (sub).
   Trang Tôi: số nguồn, tổ hợp, tin đang đọc tệp từ mỗi tài khoản theo nhóm sở hữu; Ngừng chia sẻ với một nhóm. */
import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { DRIVE_MESSAGES, type DriveAccount, type DriveAccountUses, type DriveConnectMode, type DriveTeamUse } from '@qlcv/shared';
import { GoogleOAuthService } from '../auth/google-oauth.service';
import { ApiException } from '../common/api-exception';
import { isUniqueViolation } from '../common/prisma-errors';
import { PrismaService } from '../common/prisma.service';
import { AppConfig } from '../config/app-config';
import { FilesService } from '../files/files.service';
import type { DriveAccount as DriveAccountRow, Prisma } from '../generated/prisma/client';
import { buildDriveAuthorizeUrl, createDriveConnectState, type DriveConnectState } from './drive-oauth';
import { decryptToken, encryptToken } from './drive-token';

/** Nơi thu hồi token của Google. */
const GOOGLE_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
/** Chờ Google trả lời tối đa, mili giây. */
const GOOGLE_TIMEOUT_MS = 10_000;

/**
 * Tài khoản theo DriveAccountSchema (giao diện chỉ thấy email, không thấy token).
 * @param account  dòng tài khoản
 * @returns        id, email
 */
export function driveAccountOf(account: Pick<DriveAccountRow, 'id' | 'email'>): DriveAccount {
  return { id: account.id, email: account.email };
}

@Injectable()
export class DriveAccountsService {
  private readonly logger = new Logger(DriveAccountsService.name);

  /**
   * @param prisma              đọc, ghi bảng DriveAccount
   * @param appConfig           OAuth client, API giả / thật
   * @param googleOAuthService  đổi code lấy ID token, refresh token
   * @param filesService        Ngừng chia sẻ: đánh dấu tệp
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly appConfig: AppConfig,
    private readonly googleOAuthService: GoogleOAuthService,
    private readonly filesService: FilesService,
  ) {}

  /** Cách kết nối tài khoản của máy chủ: bản giả (gõ email), cửa sổ Google, hoặc chưa cấu hình Google. */
  get connectMode(): DriveConnectMode {
    if (this.appConfig.usesDemoApi('dev-google-drive')) return 'demo';
    return this.appConfig.google ? 'google' : 'unavailable';
  }

  /**
   * Các tài khoản Drive của một người, theo lúc kết nối, kèm số nguồn, tổ hợp, tin đang đọc tệp từ mỗi tài khoản theo nhóm sở hữu
   * (tệp đã mất, đã ngừng chia sẻ không đếm).
   * @param userId  người dùng
   * @returns       tài khoản (id, email, các nhóm)
   */
  async list(userId: string): Promise<DriveAccountUses[]> {
    const accounts = await this.prisma.driveAccount.findMany({ where: { userId }, orderBy: [{ connectedAt: 'asc' }, { id: 'asc' }] });
    if (!accounts.length) return [];

    // Nguồn, tổ hợp, tin có tệp còn đọc được từ các tài khoản này
    const readable = { driveUserId: userId, driveStopped: false, missingAt: null } satisfies Prisma.FileObjectWhereInput;
    const team = { select: { id: true, name: true, personal: true } } as const;
    const readableFiles = { where: { file: readable }, select: { file: { select: { driveGoogleSub: true } } } } as const;
    const [sources, groups, posts] = await Promise.all([
      this.prisma.source.findMany({ where: { file: readable }, select: { team, file: { select: { driveGoogleSub: true } } } }),
      this.prisma.sourceGroup.findMany({ where: { files: { some: { file: readable } } }, select: { team, files: readableFiles } }),
      this.prisma.post.findMany({ where: { files: { some: { file: readable } } }, select: { team, files: readableFiles } }),
    ]);

    // Gom theo tài khoản rồi theo nhóm; cá nhân trước, rồi theo tên
    return accounts.map((account) => {
      const teams = new Map<string, DriveTeamUse>();
      const countIn = (holderTeam: { id: string; name: string; personal: boolean }, kind: 'sources' | 'groups' | 'posts') => {
        const use = teams.get(holderTeam.id) ?? { teamId: holderTeam.id, name: holderTeam.name, personal: holderTeam.personal, sources: 0, groups: 0, posts: 0 };
        use[kind] += 1;
        teams.set(holderTeam.id, use);
      };
      for (const source of sources) if (source.file.driveGoogleSub === account.googleSub) countIn(source.team, 'sources');
      const fromAccount = (holder: { files: { file: { driveGoogleSub: string | null } }[] }) => holder.files.some(({ file }) => file.driveGoogleSub === account.googleSub);
      for (const group of groups) if (fromAccount(group)) countIn(group.team, 'groups');
      for (const post of posts) if (fromAccount(post)) countIn(post.team, 'posts');
      const ordered = [...teams.values()].sort((first, second) => Number(second.personal) - Number(first.personal) || first.name.localeCompare(second.name, 'vi'));
      return { ...driveAccountOf(account), teams: ordered };
    });
  }

  /**
   * Ngừng chia sẻ một tài khoản của mình với một nhóm: nguồn, tổ hợp, tin của nhóm đó đọc tệp từ tài khoản này thành Mất tệp, lưu ngay; không gọi Google.
   * Không cần là thành viên nhóm, không cần quyền: ai cũng tự làm với Drive của mình.
   * @param userId     người đang đăng nhập
   * @param accountId  id tài khoản
   * @param teamId     nhóm sở hữu nguồn, tổ hợp, tin
   * @throws           404 tài khoản không có, không phải của mình · 422 nhóm cá nhân
   */
  async stopShare(userId: string, accountId: string, teamId: string): Promise<void> {
    const account = await this.prisma.driveAccount.findFirst({ where: { id: accountId, userId } });
    if (!account) throw new ApiException(404, DRIVE_MESSAGES.accountNotFound);
    const team = await this.prisma.team.findUnique({ where: { id: teamId }, select: { personal: true } });
    if (team?.personal) throw new ApiException(422, DRIVE_MESSAGES.stopPersonal);
    await this.filesService.stopDriveShare(account, teamId);
  }

  /* JUST FOR DEMO: START · bản giả dev-google-drive: không qua Google, tài khoản là email gõ vào, không có refresh token. Bản thật: startConnect / finishConnect */
  /**
   * Kết nối một tài khoản bằng email gõ vào.
   * @param userId  người kết nối
   * @param email   email đã viết thường; không gửi thì email đăng nhập của người đó
   * @returns       tài khoản vừa kết nối
   * @throws        409 đã kết nối tài khoản này
   */
  async connectDemo(userId: string, email: string | undefined): Promise<DriveAccount> {
    const accountEmail = email ?? (await this.prisma.user.findUniqueOrThrow({ where: { id: userId } })).email;
    try {
      return driveAccountOf(
        await this.prisma.driveAccount.create({ data: { id: `da-${randomUUID()}`, userId, googleSub: `demo:${accountEmail}`, email: accountEmail } }),
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw new ApiException(409, DRIVE_MESSAGES.alreadyConnected);
      throw error;
    }
  }
  /* JUST FOR DEMO: END */

  /**
   * Bắt đầu kết nối (bản thật): state, mã PKCE và đường dẫn sang Google.
   * @param userId  người bấm Thêm tài khoản
   * @returns       state cần đặt vào cookie, đường dẫn mở trong popup
   * @throws        503 chưa cấu hình OAuth client Google
   */
  startConnect(userId: string): { connectState: DriveConnectState; url: string } {
    const google = this.appConfig.google;
    if (!google) throw new ApiException(503, DRIVE_MESSAGES.notConfigured);
    const connectState = createDriveConnectState(userId);
    return { connectState, url: buildDriveAuthorizeUrl(google, connectState) };
  }

  /**
   * Google chuyển về: đổi code lấy refresh token và tài khoản, lưu (mã hóa token). Tài khoản này đã kết nối rồi thì thay token mới (kết nối lại).
   * @param connectState  state đọc từ cookie
   * @param code          mã Google gửi kèm
   * @returns             tài khoản vừa kết nối; Google từ chối, không có refresh token hoặc email chưa xác minh thì null
   */
  async finishConnect(connectState: DriveConnectState, code: string): Promise<DriveAccount | null> {
    const google = this.appConfig.google;
    if (!google) return null;
    const exchanged = await this.googleOAuthService.exchangeCode(google, code, connectState.codeVerifier, google.driveRedirectUri);
    if (!exchanged?.refreshToken) return null;

    // Ghi theo mã tài khoản Google (sub), không theo email
    const { identity, refreshToken } = exchanged;
    const encryptedRefreshToken = encryptToken(refreshToken, google.clientSecret);
    const account = await this.prisma.driveAccount.upsert({
      where: { userId_googleSub: { userId: connectState.userId, googleSub: identity.sub } },
      create: { id: `da-${randomUUID()}`, userId: connectState.userId, googleSub: identity.sub, email: identity.email, encryptedRefreshToken },
      update: { email: identity.email, encryptedRefreshToken },
    });
    return driveAccountOf(account);
  }

  /**
   * Ngắt kết nối một tài khoản của mình: thu hồi token ở Google (bản thật; Google lỗi thì vẫn xóa, token không còn dùng nữa) rồi xóa.
   * @param userId     người đang đăng nhập
   * @param accountId  id tài khoản
   * @returns          tài khoản đã ngắt
   * @throws           404 không có, hoặc không phải của mình
   */
  async disconnect(userId: string, accountId: string): Promise<DriveAccount> {
    const account = await this.prisma.driveAccount.findFirst({ where: { id: accountId, userId } });
    if (!account) throw new ApiException(404, DRIVE_MESSAGES.accountNotFound);
    await this.revoke(account);
    await this.prisma.driveAccount.delete({ where: { id: account.id } });
    return driveAccountOf(account);
  }

  /**
   * Thu hồi refresh token của một tài khoản ở Google. Tài khoản bản giả (không có token), chưa cấu hình Google, đổi bí mật: bỏ qua.
   * @param account  dòng tài khoản
   */
  private async revoke(account: DriveAccountRow): Promise<void> {
    const google = this.appConfig.google;
    const refreshToken = google && account.encryptedRefreshToken ? decryptToken(account.encryptedRefreshToken, google.clientSecret) : null;
    if (!refreshToken) return;
    try {
      const response = await fetch(GOOGLE_REVOKE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token: refreshToken }),
        signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
      });
      if (!response.ok) this.logger.warn(`Google không thu hồi được token Drive của ${account.email} (${response.status}): ${await response.text()}`);
    } catch (error) {
      this.logger.warn(`Không gọi được Google để thu hồi token Drive của ${account.email}: ${String(error)}`);
    }
  }
}
