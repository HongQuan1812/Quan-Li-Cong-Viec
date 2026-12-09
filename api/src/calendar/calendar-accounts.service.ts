/* Tài khoản Google Calendar của từng người (docs 12, mục Kênh Google Calendar): mỗi người một tài khoản. Kết nối (bản thật: popup Google,
   bản giả dev-google-calendar: gõ email), xem tình trạng, ngắt kết nối (xóa lịch Công việc, thu hồi token ở Google rồi xóa).
   Kết nối xong thì ghi lịch ngay (CalendarSyncService). */
import { Injectable, Logger } from '@nestjs/common';
import { CALENDAR_MESSAGES, toVietnamTime, type CalendarAccount, type CalendarStatusResponse, type GoogleConnectMode } from '@qlcv/shared';
import { GoogleOAuthService } from '../auth/google-oauth.service';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { AppConfig } from '../config/app-config';
import { buildConnectAuthorizeUrl, CALENDAR_CONNECT, createConnectState, type GoogleConnectState } from '../google/google-connect';
import { encryptToken, revokeRefreshToken } from '../google/google-token';
import { CalendarSyncService } from './calendar-sync.service';

@Injectable()
export class CalendarAccountsService {
  private readonly logger = new Logger(CalendarAccountsService.name);

  /**
   * @param prisma              đọc, ghi CalendarAccount, CalendarEvent
   * @param appConfig           OAuth client, API giả / thật
   * @param googleOAuthService  đổi code lấy ID token, refresh token
   * @param calendarSync        ghi lịch, hàng đợi ghi lịch
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly appConfig: AppConfig,
    private readonly googleOAuthService: GoogleOAuthService,
    private readonly calendarSync: CalendarSyncService,
  ) {}

  /** Cách kết nối của máy chủ: bản giả (gõ email), cửa sổ Google, hoặc chưa cấu hình Google. */
  get connectMode(): GoogleConnectMode {
    if (this.appConfig.usesDemoApi('dev-google-calendar')) return 'demo';
    return this.appConfig.google ? 'google' : 'unavailable';
  }

  /**
   * Tình trạng Google Calendar của một người.
   * @param userId  người dùng
   * @returns       CalendarStatusResponse
   */
  async status(userId: string): Promise<CalendarStatusResponse> {
    const account = await this.prisma.calendarAccount.findUnique({ where: { userId } });
    if (!account) return { connectMode: this.connectMode, account: null };
    const events = await this.prisma.calendarEvent.count({ where: { userId } });
    return {
      connectMode: this.connectMode,
      account: {
        email: account.email,
        events,
        syncedAt: account.syncedAt ? toVietnamTime(account.syncedAt) : null,
        problem: account.problem === 'revoked' ? 'revoked' : null,
      },
    };
  }

  /**
   * Chặn kết nối khi đã kết nối.
   * @param userId  người dùng
   * @throws        409 đã kết nối
   */
  async ensureNotConnected(userId: string): Promise<void> {
    if (await this.prisma.calendarAccount.findUnique({ where: { userId }, select: { userId: true } })) throw new ApiException(409, CALENDAR_MESSAGES.alreadyConnected);
  }

  /* JUST FOR DEMO: START · bản giả dev-google-calendar: không qua Google, tài khoản là email gõ vào, không có refresh token. Bản thật: startConnect / finishConnect */
  /**
   * Kết nối bằng email gõ vào, rồi ghi lịch giả.
   * @param userId  người kết nối
   * @param email   email đã viết thường; không gửi thì email đăng nhập
   * @returns       tài khoản vừa kết nối
   * @throws        409 đã kết nối
   */
  async connectDemo(userId: string, email: string | undefined): Promise<CalendarAccount> {
    await this.ensureNotConnected(userId);
    const accountEmail = email ?? (await this.prisma.user.findUniqueOrThrow({ where: { id: userId } })).email;
    await this.prisma.calendarAccount.create({ data: { userId, googleSub: `demo:${accountEmail}`, email: accountEmail } });
    await this.calendarSync.syncUser(userId);
    return { email: accountEmail };
  }
  /* JUST FOR DEMO: END */

  /**
   * Bắt đầu kết nối (bản thật): state, mã PKCE và đường dẫn sang Google.
   * @param userId  người bấm Kết nối
   * @returns       state cần đặt vào cookie, đường dẫn mở trong popup
   * @throws        409 đã kết nối · 503 chưa cấu hình OAuth client Google
   */
  async startConnect(userId: string): Promise<{ connectState: GoogleConnectState; url: string }> {
    const google = this.appConfig.google;
    if (!google) throw new ApiException(503, CALENDAR_MESSAGES.notConfigured);
    await this.ensureNotConnected(userId);
    const connectState = createConnectState(userId);
    return { connectState, url: buildConnectAuthorizeUrl(google, CALENDAR_CONNECT, connectState) };
  }

  /**
   * Google chuyển về: đổi code lấy refresh token và tài khoản, lưu (mã hóa token), rồi ghi lịch. Đã có dòng (bấm Kết nối hai lần): thay token, bỏ problem.
   * @param connectState  state đọc từ cookie
   * @param code          mã Google gửi kèm
   * @returns             tài khoản vừa kết nối; Google từ chối, không có refresh token: null
   */
  async finishConnect(connectState: GoogleConnectState, code: string): Promise<CalendarAccount | null> {
    const google = this.appConfig.google;
    if (!google) return null;
    const exchanged = await this.googleOAuthService.exchangeCode(google, code, connectState.codeVerifier, google.calendarRedirectUri);
    if (!exchanged?.refreshToken) return null;

    const { identity, refreshToken } = exchanged;
    const { userId } = connectState;
    const encryptedRefreshToken = encryptToken(refreshToken, google.clientSecret);
    const columns = { googleSub: identity.sub, email: identity.email, encryptedRefreshToken, problem: null };
    await this.prisma.calendarAccount.upsert({ where: { userId }, create: { userId, ...columns }, update: columns });
    this.calendarSync.forgetToken(userId);
    void this.calendarSync.syncUser(userId);
    return { email: identity.email };
  }

  /**
   * Ngắt kết nối (chạy trong hàng đợi ghi lịch): bản thật xóa lịch Công việc trên Google, thu hồi token (Google lỗi vẫn xóa); xóa tài khoản, sự kiện đã ghi.
   * @param userId  người đang đăng nhập
   * @returns       tài khoản đã ngắt
   * @throws        404 chưa kết nối
   */
  async disconnect(userId: string): Promise<CalendarAccount> {
    const account = await this.prisma.calendarAccount.findUnique({ where: { userId } });
    if (!account) throw new ApiException(404, CALENDAR_MESSAGES.notConnected);
    await this.calendarSync.run('ngắt kết nối Google Calendar', async () => {
      // Xóa lịch Công việc (cùng mọi sự kiện) khi còn quyền
      if (account.calendarId && !account.problem) {
        try {
          const writer = await this.calendarSync.writerOf(account);
          await writer.removeCalendar(account.calendarId);
        } catch (error) {
          this.logger.warn(`Không xóa được lịch Công việc của ${account.email}: ${String(error)}`);
        }
      }
      const problem = await revokeRefreshToken(this.appConfig.google, account.encryptedRefreshToken);
      if (problem) this.logger.warn(`Không thu hồi được token Google Calendar của ${account.email}: ${problem}`);
      this.calendarSync.forgetToken(userId);
      await this.prisma.$transaction([this.prisma.calendarEvent.deleteMany({ where: { userId } }), this.prisma.calendarAccount.deleteMany({ where: { userId } })]);
    });
    return { email: account.email };
  }
}
