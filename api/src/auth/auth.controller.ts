/* Nhóm API auth: phiên hiện tại, đăng nhập (bản giả: đăng nhập thử; bản thật: Google, chưa làm), đăng xuất. */
import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  AUTH_ENDPOINTS,
  AUTH_MESSAGES,
  DEFAULT_DEMO_USER_ID,
  DemoUsersResponseSchema,
  LoginRequestSchema,
  LoginResponseSchema,
  SessionSchema,
  type DemoUsersResponse,
  type LoginRequest,
  type LoginResponse,
  type Session,
} from '@qlcv/shared';
import type { Request, Response } from 'express';
import { ApiException } from '../common/api-exception';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AppConfig } from '../config/app-config';
import { realApiNotBuilt } from '../config/demo-apis';
import type { User } from '../generated/prisma/client';
import { AuthService } from './auth.service';
import { CurrentUser, RequireLogin } from './require-permission.decorator';
import { SESSION_COOKIE_NAME, readSessionToken, sessionCookieOptions } from './session-cookie';

@ApiTags('auth')
@Controller()
export class AuthController {
  /**
   * @param authService  tạo, tìm, xóa phiên
   * @param appConfig    cấu hình (chế độ dev, API bản giả / thật)
   */
  constructor(
    private readonly authService: AuthService,
    private readonly appConfig: AppConfig,
  ) {}

  /**
   * Phiên hiện tại.
   * @param user  người đang đăng nhập (guard đã kiểm tra cookie)
   * @returns     Session; chưa đăng nhập thì 401
   */
  @Get(AUTH_ENDPOINTS.me)
  @RequireLogin()
  @ApiOkResponse({ schema: openApiSchemaOf(SessionSchema) })
  me(@CurrentUser() user: User): Session {
    return this.authService.toSession(user);
  }

  /**
   * Nút "Đăng nhập bằng Google". Máy chủ quyết định đăng nhập cách nào:
   * bản giả dev-login (ENABLE_DEMO_APIS=true, không nằm trong ALWAYS_REAL_APIS) thì đăng nhập thử luôn vào tài khoản được chọn;
   * bản thật (đăng nhập Google) chưa làm thì báo 501.
   * @param loginRequest  trang cần mở sau khi đăng nhập; tài khoản thử (chỉ dùng ở bản giả)
   * @param request       request, để biết phiên cũ (đăng nhập thử)
   * @param response      response, để đặt cookie
   * @returns             { kind: 'session' } đã đăng nhập
   * @throws              422 body sai · 404 không có tài khoản thử · 501 bản thật chưa làm
   */
  @Post(AUTH_ENDPOINTS.login)
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(LoginResponseSchema) })
  async login(
    @Body(new ZodValidationPipe(LoginRequestSchema, AUTH_MESSAGES[422])) loginRequest: LoginRequest,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<LoginResponse> {
    /* JUST FOR DEMO: START · bản giả: đăng nhập thử, không qua Google. Bản thật: luôn sang Google */
    if (this.appConfig.usesDemoApi('dev-login')) {
      const session = await this.logInDemoAccount(loginRequest.userId ?? DEFAULT_DEMO_USER_ID, request, response);
      return { kind: 'session', session };
    }
    /* JUST FOR DEMO: END */

    // Đăng nhập Google: chép auth/ của Cổng xử lí đơn khi có OAuth client (Google Cloud cá nhân)
    throw realApiNotBuilt('dev-login');
  }

  /* JUST FOR DEMO: START · danh sách tài khoản để đăng nhập thử; bản thật không có */
  /**
   * Các tài khoản chọn được khi đăng nhập thử.
   * @returns  xếp theo họ tên; máy chủ không đăng nhập thử thì trống (giao diện không hiện ô chọn)
   */
  @Get(AUTH_ENDPOINTS.demoUsers)
  @ApiOkResponse({ schema: openApiSchemaOf(DemoUsersResponseSchema) })
  async demoUsers(): Promise<DemoUsersResponse> {
    if (!this.appConfig.usesDemoApi('dev-login')) return { users: [] };
    return { users: await this.authService.listDemoUsers() };
  }

  /**
   * Đăng nhập thử vào một tài khoản: tạo phiên, đặt cookie.
   * @param userId    id tài khoản
   * @param request   request, để xóa phiên cũ (nếu có)
   * @param response  response, để đặt cookie
   * @returns         Session của tài khoản đó
   * @throws          404 không có tài khoản này
   */
  private async logInDemoAccount(userId: string, request: Request, response: Response): Promise<Session> {
    // Tài khoản được chọn
    const user = await this.authService.findDemoUser(userId);
    if (!user) throw new ApiException(404, AUTH_MESSAGES.noDemoAccount);

    // Xóa phiên cũ (nếu có), tạo phiên mới, đặt cookie
    const previousToken = readSessionToken(request.headers.cookie);
    if (previousToken) await this.authService.destroySession(previousToken);
    const token = await this.authService.createSession(user.id);
    response.cookie(SESSION_COOKIE_NAME, token, sessionCookieOptions(this.appConfig.isDev));
    return this.authService.toSession(user);
  }
  /* JUST FOR DEMO: END */

  /**
   * Đăng xuất: xóa phiên trong database và cookie. Chưa đăng nhập cũng trả 204.
   * @param request   request, để đọc cookie phiên
   * @param response  response, để xóa cookie
   */
  @Post(AUTH_ENDPOINTS.logout)
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<void> {
    const token = readSessionToken(request.headers.cookie);
    if (token) await this.authService.destroySession(token);
    const { maxAge: _maxAge, ...clearOptions } = sessionCookieOptions(this.appConfig.isDev);
    response.clearCookie(SESSION_COOKIE_NAME, clearOptions);
  }
}
