/* Tài khoản Google Drive đã kết nối của từng người (docs 06, mục Trang Tôi; docs 10, mục Bảo mật): danh sách, kết nối (bản thật: popup Google,
   bản giả dev-google-drive: gõ email), ngắt kết nối (thu hồi token ở Google rồi xóa). Mỗi người nhiều tài khoản, ghi theo mã tài khoản Google (sub).
   Trang Tôi: số nguồn, tổ hợp, tin đang đọc tệp từ mỗi tài khoản theo nhóm sở hữu; Ngừng chia sẻ, Chia sẻ lại với một nhóm. */
import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { DRIVE_MESSAGES, type DriveAccount, type DriveAccountUses, type DriveTeamUse, type GoogleConnectMode } from '@qlcv/shared';
import { GoogleOAuthService } from '../auth/google-oauth.service';
import { ApiException } from '../common/api-exception';
import { isUniqueViolation } from '../common/prisma-errors';
import { PrismaService } from '../common/prisma.service';
import { AppConfig } from '../config/app-config';
import { FilesService } from '../files/files.service';
import type { DriveAccount as DriveAccountRow, Prisma } from '../generated/prisma/client';
import { buildConnectAuthorizeUrl, createConnectState, DRIVE_CONNECT, type GoogleConnectState } from '../google/google-connect';
import { encryptToken, revokeRefreshToken } from '../google/google-token';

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
   * @param filesService        Ngừng chia sẻ, Chia sẻ lại: đánh dấu, bỏ đánh dấu tệp
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly appConfig: AppConfig,
    private readonly googleOAuthService: GoogleOAuthService,
    private readonly filesService: FilesService,
  ) {}

  /** Cách kết nối tài khoản của máy chủ: bản giả (gõ email), cửa sổ Google, hoặc chưa cấu hình Google. */
  get connectMode(): GoogleConnectMode {
    if (this.appConfig.usesDemoApi('dev-google-drive')) return 'demo';
    return this.appConfig.google ? 'google' : 'unavailable';
  }

  /**
   * Các tài khoản Drive của một người, theo lúc kết nối, kèm số nguồn, tổ hợp, việc, tin đang đọc tệp từ mỗi tài khoản theo nhóm sở hữu (việc: nhóm của việc)
   * (tệp đã mất, đã ngừng chia sẻ không đếm), và các nhóm đã ngừng chia sẻ mà mình còn ở (đếm thứ mất tệp vì ngừng chia sẻ).
   * @param userId  người dùng
   * @returns       tài khoản (id, email, các nhóm đang đọc, các nhóm đã ngừng chia sẻ)
   */
  async list(userId: string): Promise<DriveAccountUses[]> {
    const accounts = await this.prisma.driveAccount.findMany({ where: { userId }, orderBy: [{ connectedAt: 'asc' }, { id: 'asc' }] });
    if (!accounts.length) return [];
    const [reading, stopped] = await Promise.all([
      this.teamUses(accounts, { driveUserId: userId, driveStopped: false, missingAt: null }, {}),
      this.teamUses(accounts, { driveUserId: userId, driveStopped: true, driveLostReason: 'stopped' }, { members: { some: { userId } } }),
    ]);
    return accounts.map((account) => ({ ...driveAccountOf(account), teams: reading.get(account.id) ?? [], stoppedTeams: stopped.get(account.id) ?? [] }));
  }

  /**
   * Đếm nguồn, tổ hợp, việc, tin có tệp thỏa điều kiện, theo tài khoản rồi theo nhóm sở hữu (việc: nhóm của việc); cá nhân trước, rồi theo tên.
   * @param accounts   các tài khoản của một người
   * @param fileWhere  điều kiện của tệp
   * @param teamWhere  điều kiện của nhóm sở hữu
   * @returns          id tài khoản → các nhóm (tài khoản không có gì: không có khóa)
   */
  private async teamUses(accounts: DriveAccountRow[], fileWhere: Prisma.FileObjectWhereInput, teamWhere: Prisma.TeamWhereInput): Promise<Map<string, DriveTeamUse[]>> {
    // Nguồn, tổ hợp, việc, tin có tệp thỏa điều kiện
    const team = { select: { id: true, name: true, personal: true } } as const;
    const inTeam = { team: teamWhere };
    const matchingFiles = { where: { file: fileWhere }, select: { file: { select: { driveGoogleSub: true } } } } as const;
    const [sources, groups, tasks, posts] = await Promise.all([
      this.prisma.source.findMany({ where: { file: fileWhere, ...inTeam }, select: { team, file: { select: { driveGoogleSub: true } } } }),
      this.prisma.sourceGroup.findMany({ where: { files: { some: { file: fileWhere } }, ...inTeam }, select: { team, files: matchingFiles } }),
      this.prisma.task.findMany({ where: { file: fileWhere, ...inTeam }, select: { team, file: { select: { driveGoogleSub: true } } } }),
      this.prisma.post.findMany({ where: { files: { some: { file: fileWhere } }, ...inTeam }, select: { team, files: matchingFiles } }),
    ]);

    // Gom theo tài khoản rồi theo nhóm; cá nhân trước, rồi theo tên
    const usesByAccount = new Map<string, DriveTeamUse[]>();
    for (const account of accounts) {
      const teams = new Map<string, DriveTeamUse>();
      const countIn = (holderTeam: { id: string; name: string; personal: boolean }, kind: 'sources' | 'groups' | 'tasks' | 'posts') => {
        const use = teams.get(holderTeam.id) ?? { teamId: holderTeam.id, name: holderTeam.name, personal: holderTeam.personal, sources: 0, groups: 0, tasks: 0, posts: 0 };
        use[kind] += 1;
        teams.set(holderTeam.id, use);
      };
      for (const source of sources) if (source.file.driveGoogleSub === account.googleSub) countIn(source.team, 'sources');
      const fromAccount = (holder: { files: { file: { driveGoogleSub: string | null } }[] }) => holder.files.some(({ file }) => file.driveGoogleSub === account.googleSub);
      for (const group of groups) if (fromAccount(group)) countIn(group.team, 'groups');
      for (const task of tasks) if (task.file?.driveGoogleSub === account.googleSub) countIn(task.team, 'tasks');
      for (const post of posts) if (fromAccount(post)) countIn(post.team, 'posts');
      if (teams.size) {
        usesByAccount.set(
          account.id,
          [...teams.values()].sort((first, second) => Number(second.personal) - Number(first.personal) || first.name.localeCompare(second.name, 'vi')),
        );
      }
    }
    return usesByAccount;
  }

  /**
   * Ngừng chia sẻ một tài khoản của mình với một nhóm: nguồn, tổ hợp, việc, tin của nhóm đó đọc tệp từ tài khoản này thành Mất tệp, lưu ngay; không gọi Google.
   * Không cần là thành viên nhóm, không cần quyền: ai cũng tự làm với Drive của mình.
   * @param userId     người đang đăng nhập
   * @param accountId  id tài khoản
   * @param teamId     nhóm sở hữu nguồn, tổ hợp, tin
   * @throws           404 tài khoản không có, không phải của mình · 422 nhóm cá nhân
   */
  async stopShare(userId: string, accountId: string, teamId: string): Promise<void> {
    const account = await this.ownAccount(userId, accountId);
    const team = await this.prisma.team.findUnique({ where: { id: teamId }, select: { personal: true } });
    if (team?.personal) throw new ApiException(422, DRIVE_MESSAGES.stopPersonal);
    await this.filesService.stopDriveShare(account, teamId);
  }

  /**
   * Chia sẻ lại một tài khoản của mình với một nhóm đã ngừng chia sẻ: tệp mất vì ngừng chia sẻ đọc lại được, lưu ngay. Chỉ khi còn ở nhóm.
   * @param userId     người đang đăng nhập
   * @param accountId  id tài khoản
   * @param teamId     nhóm sở hữu nguồn, tổ hợp, việc, tin
   * @throws           404 tài khoản không có, không phải của mình · 403 không còn ở nhóm
   */
  async reshare(userId: string, accountId: string, teamId: string): Promise<void> {
    const account = await this.ownAccount(userId, accountId);
    if (!(await this.prisma.member.findUnique({ where: { teamId_userId: { teamId, userId } } }))) throw new ApiException(403, DRIVE_MESSAGES.reshareNotMember);
    await this.filesService.reshareDrive(account, teamId);
  }

  /**
   * Một tài khoản Drive của chính mình.
   * @param userId     người đang đăng nhập
   * @param accountId  id tài khoản
   * @returns          dòng tài khoản
   * @throws           404 không có, hoặc không phải của mình
   */
  private async ownAccount(userId: string, accountId: string): Promise<DriveAccountRow> {
    const account = await this.prisma.driveAccount.findFirst({ where: { id: accountId, userId } });
    if (!account) throw new ApiException(404, DRIVE_MESSAGES.accountNotFound);
    return account;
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
  startConnect(userId: string): { connectState: GoogleConnectState; url: string } {
    const google = this.appConfig.google;
    if (!google) throw new ApiException(503, DRIVE_MESSAGES.notConfigured);
    const connectState = createConnectState(userId);
    return { connectState, url: buildConnectAuthorizeUrl(google, DRIVE_CONNECT, connectState) };
  }

  /**
   * Google chuyển về: đổi code lấy refresh token và tài khoản, lưu (mã hóa token). Tài khoản này đã kết nối rồi thì thay token mới (kết nối lại).
   * @param connectState  state đọc từ cookie
   * @param code          mã Google gửi kèm
   * @returns             tài khoản vừa kết nối; Google từ chối, không có refresh token hoặc email chưa xác minh thì null
   */
  async finishConnect(connectState: GoogleConnectState, code: string): Promise<DriveAccount | null> {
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
    const account = await this.ownAccount(userId, accountId);
    await this.revoke(account);
    await this.prisma.driveAccount.delete({ where: { id: account.id } });
    return driveAccountOf(account);
  }

  /**
   * Thu hồi refresh token của một tài khoản ở Google. Tài khoản bản giả (không có token), chưa cấu hình Google, đổi bí mật: bỏ qua.
   * @param account  dòng tài khoản
   */
  private async revoke(account: DriveAccountRow): Promise<void> {
    const problem = await revokeRefreshToken(this.appConfig.google, account.encryptedRefreshToken);
    if (problem) this.logger.warn(`Không thu hồi được token Drive của ${account.email}: ${problem}`);
  }
}
