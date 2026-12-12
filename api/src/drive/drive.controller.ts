/* Nhóm API Google Drive: tài khoản Drive đã kết nối của mình, kết nối thêm (bản thật: popup Google; bản giả dev-google-drive: gõ email), ngắt kết nối,
   mở Google Picker (bản giả: tệp Drive mẫu), xem trước tệp vừa chọn.
   Ai cũng tự làm với Drive của mình, không cần quyền trong nhóm (docs 06). */
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  ConnectDriveRequestSchema,
  ConnectDriveResponseSchema,
  DRIVE_CONNECT_MESSAGE_TYPE,
  DRIVE_ENDPOINTS,
  DRIVE_MESSAGES,
  DriveAccountsResponseSchema,
  DrivePickerResponseSchema,
  type ConnectDriveRequest,
  type ConnectDriveResponse,
  type DriveAccount,
  type DriveAccountsResponse,
  type DrivePickerResponse,
} from '@qlcv/shared';
import type { Request, Response } from 'express';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AppConfig } from '../config/app-config';
import type { User } from '../generated/prisma/client';
import { sendFile } from '../files/files.controller';
import { DriveAccountsService } from './drive-accounts.service';
import { DriveFilesService } from './drive-files.service';
import { connectStateCookieOptions, DRIVE_CONNECT, encodeConnectState } from '../google/google-connect';
import { answerConnectCallback } from '../google/google-connect-page';

@ApiTags('drive')
@Controller()
@RequireLogin()
export class DriveController {
  /**
   * @param driveAccounts  tài khoản Drive đã kết nối
   * @param driveFiles     mở Picker, đọc tệp vừa chọn
   * @param appConfig      chế độ dev (cookie), địa chỉ gốc của app
   */
  constructor(
    private readonly driveAccounts: DriveAccountsService,
    private readonly driveFiles: DriveFilesService,
    private readonly appConfig: AppConfig,
  ) {}

  /**
   * Các tài khoản Drive mình đã kết nối, kèm cách kết nối của máy chủ (giao diện hiện ô gõ email khi bản giả, mở popup khi bản thật).
   * @param user  người đang đăng nhập
   * @returns     DriveAccountsResponse
   */
  @Get(DRIVE_ENDPOINTS.accounts)
  @ApiOkResponse({ schema: openApiSchemaOf(DriveAccountsResponseSchema) })
  async accounts(@CurrentUser() user: User): Promise<DriveAccountsResponse> {
    return { accounts: await this.driveAccounts.list(user.id), connectMode: this.driveAccounts.connectMode };
  }

  /**
   * Kết nối thêm một tài khoản Drive, lưu ngay.
   * @param user          người đang đăng nhập
   * @param connectInput  ConnectDriveRequest (bản giả: email)
   * @param response      để đặt cookie state (bản thật)
   * @returns             bản giả: 'connected' kèm tài khoản · bản thật: 'redirect' kèm đường dẫn sang Google
   * @throws              422 email sai dạng · 409 đã kết nối tài khoản này (bản giả) · 503 chưa cấu hình Google
   */
  @Post(DRIVE_ENDPOINTS.connect)
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(ConnectDriveResponseSchema) })
  async connect(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(ConnectDriveRequestSchema, DRIVE_MESSAGES.invalidEmail)) connectInput: ConnectDriveRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ConnectDriveResponse> {
    /* JUST FOR DEMO: START · bản giả dev-google-drive: không qua Google, tài khoản là email gửi kèm. Bản thật: trả 'redirect' sang Google (popup) */
    if (this.appConfig.usesDemoApi('dev-google-drive')) return { kind: 'connected', account: await this.driveAccounts.connectDemo(user.id, connectInput.email) };
    /* JUST FOR DEMO: END */

    const started = this.driveAccounts.startConnect(user.id);
    response.cookie(DRIVE_CONNECT.cookieName, encodeConnectState(started.connectState), connectStateCookieOptions(this.appConfig.isDev, DRIVE_CONNECT));
    return { kind: 'redirect', url: started.url };
  }

  /**
   * Google chuyển về (trong popup) sau khi chọn tài khoản, Cho phép hoặc Hủy: đổi code lấy refresh token, lưu tài khoản,
   * rồi trả trang nhỏ gửi kết quả cho cửa sổ của app và tự đóng. Không gọi từ giao diện.
   * @param user      người đang đăng nhập (phải là người đã bấm Thêm tài khoản)
   * @param code      mã Google gửi kèm (không có khi bấm Hủy)
   * @param state     phải trùng state trong cookie
   * @param error     Google gửi 'access_denied' khi bấm Hủy
   * @param request   để đọc cookie state
   * @param response  để xóa cookie state, gửi trang
   */
  @Get(DRIVE_ENDPOINTS.callback)
  @ApiProduces('text/html')
  @ApiOkResponse({ description: 'Trang nhỏ gửi DriveConnectMessage cho cửa sổ của app rồi tự đóng' })
  async finishConnect(
    @CurrentUser() user: User,
    @Query('code') code: unknown,
    @Query('state') state: unknown,
    @Query('error') error: unknown,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    await answerConnectCallback<typeof DRIVE_CONNECT_MESSAGE_TYPE, DriveAccount>(user.id, { code, state, error }, request, response, {
      target: DRIVE_CONNECT,
      messageType: DRIVE_CONNECT_MESSAGE_TYPE,
      title: 'Kết nối Google Drive',
      textOf: (message) => (message.ok ? `${DRIVE_MESSAGES.connected(message.account.email)}.` : DRIVE_MESSAGES.connectError[message.error]),
      finish: (connectState, connectCode) => this.driveAccounts.finishConnect(connectState, connectCode),
      isDev: this.appConfig.isDev,
      webBaseUrl: this.appConfig.webBaseUrl,
    });
  }

  /**
   * Ngắt kết nối một tài khoản Drive của mình (bản thật: thu hồi token ở Google rồi xóa).
   * @param user       người đang đăng nhập
   * @param accountId  id tài khoản
   * @throws           404 không có, hoặc không phải của mình
   */
  @Delete(DRIVE_ENDPOINTS.account)
  @HttpCode(204)
  @ApiNoContentResponse()
  async disconnect(@CurrentUser() user: User, @Param('accountId') accountId: string): Promise<void> {
    await this.driveAccounts.disconnect(user.id, accountId);
  }

  /**
   * Ngừng chia sẻ một tài khoản Drive của mình với một nhóm, lưu ngay.
   * @param user       người đang đăng nhập
   * @param accountId  id tài khoản
   * @param teamId     id nhóm
   * @throws           404 tài khoản không phải của mình · 422 nhóm cá nhân
   */
  @Delete(DRIVE_ENDPOINTS.teamShare)
  @HttpCode(204)
  @ApiNoContentResponse()
  async stopShare(@CurrentUser() user: User, @Param('accountId') accountId: string, @Param('teamId') teamId: string): Promise<void> {
    await this.driveAccounts.stopShare(user.id, accountId, teamId);
  }

  /**
   * Chia sẻ lại một tài khoản Drive của mình với một nhóm đã ngừng chia sẻ, lưu ngay.
   * @param user       người đang đăng nhập
   * @param accountId  id tài khoản
   * @param teamId     id nhóm
   * @throws           404 tài khoản không phải của mình · 403 không còn ở nhóm
   */
  @Put(DRIVE_ENDPOINTS.teamShare)
  @HttpCode(204)
  @ApiNoContentResponse()
  async reshare(@CurrentUser() user: User, @Param('accountId') accountId: string, @Param('teamId') teamId: string): Promise<void> {
    await this.driveAccounts.reshare(user.id, accountId, teamId);
  }

  /**
   * Mở Google Picker cho một tài khoản của mình.
   * @param user       người đang đăng nhập
   * @param accountId  id tài khoản
   * @returns          'google' kèm access token, API key, appId · tài khoản bản giả: 'demo' kèm tệp Drive mẫu
   * @throws           404 không phải của mình · 409 Google từ chối cấp token · 503 chưa có GOOGLE_PICKER_API_KEY
   */
  @Get(DRIVE_ENDPOINTS.picker)
  @ApiOkResponse({ schema: openApiSchemaOf(DrivePickerResponseSchema) })
  picker(@CurrentUser() user: User, @Param('accountId') accountId: string): Promise<DrivePickerResponse> {
    return this.driveFiles.pickerSession(user.id, accountId);
  }

  /**
   * Nội dung một tệp mình vừa chọn ở Picker (xem trước ở form, chưa lưu), đọc bằng token của chính mình.
   * @param user         người đang đăng nhập
   * @param accountId    id tài khoản
   * @param driveFileId  id tệp trên Drive
   * @param response     để đặt header
   * @returns            nội dung tệp
   * @throws             404 không phải tài khoản của mình, không đọc được · 422 quá cỡ export · 502 Google lỗi
   */
  @Get(DRIVE_ENDPOINTS.file)
  @ApiOkResponse({ description: 'Nội dung tệp', content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } } })
  async file(
    @CurrentUser() user: User,
    @Param('accountId') accountId: string,
    @Param('driveFileId') driveFileId: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const { meta, content } = await this.driveFiles.openChosen(user.id, { accountId, fileId: driveFileId });
    return sendFile(response, meta.name, content);
  }
}
