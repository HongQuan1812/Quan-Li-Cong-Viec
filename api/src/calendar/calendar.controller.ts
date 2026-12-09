/* Nhóm API Google Calendar (docs 12, mục Kênh Google Calendar): tình trạng, kết nối (bản thật: popup Google; bản giả dev-google-calendar: gõ email),
   Google chuyển về, ngắt kết nối. Mỗi người chỉ làm với lịch của mình, không cần quyền trong nhóm. */
import { Body, Controller, Delete, Get, HttpCode, Post, Query, Req, Res } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  CALENDAR_CONNECT_MESSAGE_TYPE,
  CALENDAR_ENDPOINTS,
  CALENDAR_MESSAGES,
  CalendarStatusResponseSchema,
  ConnectCalendarRequestSchema,
  ConnectCalendarResponseSchema,
  type CalendarAccount,
  type CalendarStatusResponse,
  type ConnectCalendarRequest,
  type ConnectCalendarResponse,
} from '@qlcv/shared';
import type { Request, Response } from 'express';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AppConfig } from '../config/app-config';
import type { User } from '../generated/prisma/client';
import { CALENDAR_CONNECT, connectStateCookieOptions, encodeConnectState } from '../google/google-connect';
import { answerConnectCallback } from '../google/google-connect-page';
import { CalendarAccountsService } from './calendar-accounts.service';

@ApiTags('calendar')
@Controller()
@RequireLogin()
export class CalendarController {
  /**
   * @param calendarAccounts  tài khoản Google Calendar
   * @param appConfig         chế độ dev (cookie), địa chỉ gốc của app, API giả / thật
   */
  constructor(
    private readonly calendarAccounts: CalendarAccountsService,
    private readonly appConfig: AppConfig,
  ) {}

  /**
   * Tình trạng Google Calendar của mình.
   * @param user  người đang đăng nhập
   * @returns     CalendarStatusResponse
   */
  @Get(CALENDAR_ENDPOINTS.status)
  @ApiOkResponse({ schema: openApiSchemaOf(CalendarStatusResponseSchema) })
  status(@CurrentUser() user: User): Promise<CalendarStatusResponse> {
    return this.calendarAccounts.status(user.id);
  }

  /**
   * Kết nối Google Calendar, lưu ngay.
   * @param user          người đang đăng nhập
   * @param connectInput  ConnectCalendarRequest (bản giả: email)
   * @param response      để đặt cookie state (bản thật)
   * @returns             bản giả: 'connected' · bản thật: 'redirect' kèm đường dẫn sang Google
   * @throws              422 email sai dạng · 409 đã kết nối · 503 chưa cấu hình Google
   */
  @Post(CALENDAR_ENDPOINTS.connect)
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(ConnectCalendarResponseSchema) })
  async connect(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(ConnectCalendarRequestSchema, CALENDAR_MESSAGES.invalidEmail)) connectInput: ConnectCalendarRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ConnectCalendarResponse> {
    /* JUST FOR DEMO: START · bản giả dev-google-calendar: không qua Google, tài khoản là email gửi kèm. Bản thật: trả 'redirect' sang Google (popup) */
    if (this.appConfig.usesDemoApi('dev-google-calendar')) return { kind: 'connected', account: await this.calendarAccounts.connectDemo(user.id, connectInput.email) };
    /* JUST FOR DEMO: END */

    const started = await this.calendarAccounts.startConnect(user.id);
    response.cookie(CALENDAR_CONNECT.cookieName, encodeConnectState(started.connectState), connectStateCookieOptions(this.appConfig.isDev, CALENDAR_CONNECT));
    return { kind: 'redirect', url: started.url };
  }

  /**
   * Google chuyển về (trong popup): đổi code lấy refresh token, lưu tài khoản, rồi trả trang nhỏ gửi kết quả cho cửa sổ của app và tự đóng.
   * @param user      người đang đăng nhập (phải là người đã bấm Kết nối)
   * @param code      mã Google gửi kèm (không có khi bấm Hủy)
   * @param state     phải trùng state trong cookie
   * @param error     Google gửi 'access_denied' khi bấm Hủy
   * @param request   để đọc cookie state
   * @param response  để xóa cookie state, gửi trang
   */
  @Get(CALENDAR_ENDPOINTS.callback)
  @ApiProduces('text/html')
  @ApiOkResponse({ description: 'Trang nhỏ gửi CalendarConnectMessage cho cửa sổ của app rồi tự đóng' })
  async finishConnect(
    @CurrentUser() user: User,
    @Query('code') code: unknown,
    @Query('state') state: unknown,
    @Query('error') error: unknown,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    await answerConnectCallback<typeof CALENDAR_CONNECT_MESSAGE_TYPE, CalendarAccount>(user.id, { code, state, error }, request, response, {
      target: CALENDAR_CONNECT,
      messageType: CALENDAR_CONNECT_MESSAGE_TYPE,
      title: 'Kết nối Google Calendar',
      textOf: (message) => (message.ok ? `${CALENDAR_MESSAGES.connected(message.account.email)}.` : CALENDAR_MESSAGES.connectError[message.error]),
      finish: (connectState, connectCode) => this.calendarAccounts.finishConnect(connectState, connectCode),
      isDev: this.appConfig.isDev,
      webBaseUrl: this.appConfig.webBaseUrl,
    });
  }

  /**
   * Ngắt kết nối Google Calendar (bản thật: xóa lịch Công việc, thu hồi token ở Google rồi xóa).
   * @param user  người đang đăng nhập
   * @throws      404 chưa kết nối
   */
  @Delete(CALENDAR_ENDPOINTS.status)
  @HttpCode(204)
  @ApiNoContentResponse()
  async disconnect(@CurrentUser() user: User): Promise<void> {
    await this.calendarAccounts.disconnect(user.id);
  }
}
