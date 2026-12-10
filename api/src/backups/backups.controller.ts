/* Nhóm API Sao lưu (docs 13; chép Cổng xử lí đơn): tổng quan, nơi lưu, kết nối Google Drive, lịch định kì, sao lưu ngay, tải về. Chỉ Admin.
   Các lệnh trả tệp gửi .tar.gz, tên tệp trong Content-Disposition. */
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  BACKUP_DRIVE_CONNECT_MESSAGE_TYPE,
  BACKUP_ENDPOINTS,
  BACKUP_MESSAGES,
  BACKUP_RUN_LIST_FIELDS,
  BackupDrivePickerRequestSchema,
  BackupDrivePickerResponseSchema,
  BackupRunSchema,
  BackupRunsResponseSchema,
  BackupScheduleSchema,
  BackupTargetInputSchema,
  BackupTargetSchema,
  BackupsResponseSchema,
  ConnectBackupDriveRequestSchema,
  ConnectBackupDriveResponseSchema,
  RunBackupRequestSchema,
  type BackupDriveGrant,
  type BackupDrivePickerRequest,
  type BackupDrivePickerResponse,
  type BackupRun,
  type BackupRunsResponse,
  type BackupSchedule,
  type BackupTarget,
  type BackupTargetInput,
  type BackupsResponse,
  type ConnectBackupDriveRequest,
  type ConnectBackupDriveResponse,
  type RunBackupRequest,
} from '@qlcv/shared';
import type { Request, Response } from 'express';
import { CurrentUser, RequireAdmin } from '../auth/require-permission.decorator';
import { ApiException } from '../common/api-exception';
import { readListQuery } from '../common/list-page';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AppConfig } from '../config/app-config';
import type { User } from '../generated/prisma/client';
import { BACKUP_DRIVE_CONNECT, connectStateCookieOptions, encodeConnectState } from '../google/google-connect';
import { answerConnectCallback } from '../google/google-connect-page';
import { BackupsService, type BackupDownload } from './backups.service';
import { GoogleDriveBackupService } from './google-drive-backup.service';

/**
 * Gửi tệp sao lưu về trình duyệt.
 * @param backupFile  tệp
 * @param response    để đặt Content-Type, Content-Length, Content-Disposition
 * @returns           nội dung đọc dần
 */
function sendBackupFile(backupFile: BackupDownload, response: Response): StreamableFile {
  response.setHeader('Content-Type', 'application/gzip');
  response.setHeader('Content-Length', String(backupFile.sizeBytes));
  response.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(backupFile.fileName)}`);

  // Đường truyền đóng: báo để ghi lịch sử (gửi đủ hay đứt giữa chừng do onSent tự đếm)
  const { onSent } = backupFile;
  if (onSent) response.once('close', () => void onSent());

  return new StreamableFile(backupFile.stream as never);
}

@ApiTags('backups')
@Controller()
@RequireAdmin(BACKUP_MESSAGES[403])
export class BackupsController {
  /**
   * @param backupsService  nơi lưu, lịch, chạy sao lưu
   * @param googleDrive     kết nối Google Drive
   * @param appConfig       địa chỉ gốc của app, APP_ENV (cookie), API giả / thật
   */
  constructor(
    private readonly backupsService: BackupsService,
    private readonly googleDrive: GoogleDriveBackupService,
    private readonly appConfig: AppConfig,
  ) {}

  /** Tổng quan trang Sao lưu. */
  @Get(BACKUP_ENDPOINTS.overview)
  @ApiOkResponse({ schema: openApiSchemaOf(BackupsResponseSchema) })
  overview(): Promise<BackupsResponse> {
    return this.backupsService.overview();
  }

  /**
   * Một trang lịch sử sao lưu.
   * @param queryParams  page, pageSize, search, sort, filters (xem listQueryParams)
   * @throws             422 điều kiện tìm, lọc, sắp xếp sai
   */
  @Get(BACKUP_ENDPOINTS.runs)
  @ApiOkResponse({ schema: openApiSchemaOf(BackupRunsResponseSchema) })
  runs(@Query() queryParams: Record<string, string | undefined>): Promise<BackupRunsResponse> {
    return this.backupsService.findRunsPage(readListQuery(queryParams, BACKUP_RUN_LIST_FIELDS));
  }

  /**
   * Thêm nơi lưu.
   * @throws  422 sai dạng, Drive chưa kết nối / kết nối hết hạn · 409 trùng thư mục
   */
  @Post(BACKUP_ENDPOINTS.targets)
  @ApiOkResponse({ schema: openApiSchemaOf(BackupTargetSchema) })
  addTarget(@CurrentUser() user: User, @Body(new ZodValidationPipe(BackupTargetInputSchema, BACKUP_MESSAGES[422])) targetInput: BackupTargetInput): Promise<BackupTarget> {
    return this.backupsService.saveTarget(targetInput, user);
  }

  /**
   * Sửa nơi lưu.
   * @throws  422 sai dạng · 404 không có · 409 trùng thư mục
   */
  @Put(BACKUP_ENDPOINTS.target)
  @ApiOkResponse({ schema: openApiSchemaOf(BackupTargetSchema) })
  saveTarget(
    @CurrentUser() user: User,
    @Param('targetId') targetId: string,
    @Body(new ZodValidationPipe(BackupTargetInputSchema, BACKUP_MESSAGES[422])) targetInput: BackupTargetInput,
  ): Promise<BackupTarget> {
    return this.backupsService.saveTarget(targetInput, user, targetId);
  }

  /**
   * Bỏ nơi lưu.
   * @throws  404 không có
   */
  @Delete(BACKUP_ENDPOINTS.target)
  @HttpCode(204)
  @ApiNoContentResponse()
  removeTarget(@Param('targetId') targetId: string): Promise<void> {
    return this.backupsService.removeTarget(targetId);
  }

  /**
   * Kết nối một tài khoản Google Drive (từ hộp thêm / sửa nơi lưu, trước khi Lưu).
   * Bản thật: đặt cookie state (state, mã PKCE, người bấm), trả đường dẫn sang Google để giao diện mở trong popup.
   * @param user          người đang đăng nhập (chỉ người này dùng được driveGrantId)
   * @param connectInput  ConnectBackupDriveRequest (bản giả: email)
   * @param response      để đặt cookie state
   * @returns             bản giả: 'connected' kèm driveGrantId, email · bản thật: 'redirect' kèm đường dẫn sang Google
   * @throws              422 email sai dạng · 503 máy chủ chưa cấu hình Google
   */
  @Post(BACKUP_ENDPOINTS.driveConnect)
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(ConnectBackupDriveResponseSchema) })
  connectDrive(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(ConnectBackupDriveRequestSchema, BACKUP_MESSAGES[422])) connectInput: ConnectBackupDriveRequest,
    @Res({ passthrough: true }) response: Response,
  ): ConnectBackupDriveResponse {
    /* JUST FOR DEMO: START · bản giả dev-google-drive: không qua Google, tài khoản là email gửi kèm (mặc định email người đang đăng nhập),
       không có refresh token nên sao lưu vào đó báo lỗi trong lịch sử. Bản thật: trả 'redirect' sang Google (popup), callback báo driveGrantId */
    if (this.appConfig.usesDemoApi('dev-google-drive')) {
      return { kind: 'connected', account: this.googleDrive.createGrant(user.id, { email: connectInput.email ?? user.email, encryptedRefreshToken: null }) };
    }
    /* JUST FOR DEMO: END */

    const started = this.googleDrive.startConnect(user.id);
    if (!started) throw new ApiException(503, BACKUP_MESSAGES.driveUnavailable);
    response.cookie(BACKUP_DRIVE_CONNECT.cookieName, encodeConnectState(started.connectState), connectStateCookieOptions(this.appConfig.isDev, BACKUP_DRIVE_CONNECT));
    return { kind: 'redirect', url: started.url };
  }

  /**
   * Google chuyển về (trong popup) sau khi Admin chọn tài khoản, đồng ý hoặc bấm Hủy: đổi code lấy quyền, giữ thành driveGrantId,
   * rồi trả trang nhỏ gửi kết quả cho hộp thoại và tự đóng. Không gọi từ giao diện.
   * @param user      người đang đăng nhập (phải là người đã bấm Kết nối)
   * @param code      mã Google gửi kèm (không có khi bấm Hủy)
   * @param state     phải trùng state trong cookie
   * @param error     Google gửi 'access_denied' khi bấm Hủy
   * @param request   để đọc cookie state
   * @param response  để xóa cookie state, gửi trang
   */
  @Get(BACKUP_ENDPOINTS.driveCallback)
  @ApiProduces('text/html')
  @ApiOkResponse({ description: 'Trang nhỏ gửi BackupDriveConnectMessage cho hộp thoại rồi tự đóng' })
  async finishDrive(
    @CurrentUser() user: User,
    @Query('code') code: unknown,
    @Query('state') state: unknown,
    @Query('error') error: unknown,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    await answerConnectCallback<typeof BACKUP_DRIVE_CONNECT_MESSAGE_TYPE, BackupDriveGrant>(user.id, { code, state, error }, request, response, {
      target: BACKUP_DRIVE_CONNECT,
      messageType: BACKUP_DRIVE_CONNECT_MESSAGE_TYPE,
      title: 'Kết nối Google Drive',
      textOf: (message) => (message.ok ? BACKUP_MESSAGES.drivePopupConnected(message.account.email) : BACKUP_MESSAGES.drivePopupFailed),
      finish: (connectState, connectCode) => this.googleDrive.finishConnect(connectState, connectCode),
      isDev: this.appConfig.isDev,
      webBaseUrl: this.appConfig.webBaseUrl,
    });
  }

  /**
   * Mở Google Picker chọn thư mục Drive cho nơi lưu: access token ngắn hạn (drive.file) của tài khoản đã kết nối, API key, appId.
   * @param user           người đang đăng nhập (lần kết nối phải của người này)
   * @param pickerRequest  BackupDrivePickerRequest
   * @returns              'google' · tài khoản kết nối bằng bản giả: 'demo'
   * @throws               422 sai dạng, kết nối hết hạn · 404 không có nơi lưu · 409 chưa kết nối, Google từ chối · 503 chưa có GOOGLE_PICKER_API_KEY
   */
  @Post(BACKUP_ENDPOINTS.drivePicker)
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(BackupDrivePickerResponseSchema) })
  drivePicker(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(BackupDrivePickerRequestSchema, BACKUP_MESSAGES[422])) pickerRequest: BackupDrivePickerRequest,
  ): Promise<BackupDrivePickerResponse> {
    return this.backupsService.drivePicker(pickerRequest, user);
  }

  /**
   * Thêm một lịch định kì.
   * @throws  422 sai dạng, nơi lưu không có
   */
  @Post(BACKUP_ENDPOINTS.schedules)
  @ApiOkResponse({ schema: openApiSchemaOf(BackupsResponseSchema) })
  addSchedule(@Body(new ZodValidationPipe(BackupScheduleSchema, BACKUP_MESSAGES[422])) schedule: BackupSchedule): Promise<BackupsResponse> {
    return this.backupsService.saveSchedule(schedule);
  }

  /**
   * Sửa một lịch định kì.
   * @throws  422 sai dạng, nơi lưu không có · 404 không có lịch
   */
  @Put(BACKUP_ENDPOINTS.schedule)
  @ApiOkResponse({ schema: openApiSchemaOf(BackupsResponseSchema) })
  saveSchedule(
    @Param('scheduleId') scheduleId: string,
    @Body(new ZodValidationPipe(BackupScheduleSchema, BACKUP_MESSAGES[422])) schedule: BackupSchedule,
  ): Promise<BackupsResponse> {
    return this.backupsService.saveSchedule(schedule, scheduleId);
  }

  /**
   * Bỏ một lịch định kì.
   * @throws  404 không có lịch
   */
  @Delete(BACKUP_ENDPOINTS.schedule)
  @ApiOkResponse({ schema: openApiSchemaOf(BackupsResponseSchema) })
  removeSchedule(@Param('scheduleId') scheduleId: string): Promise<BackupsResponse> {
    return this.backupsService.removeSchedule(scheduleId);
  }

  /**
   * Sao lưu ngay vào các nơi đã chọn (chạy nền).
   * @throws  422 sai dạng · 404 có nơi lưu không còn · 409 đang chạy, Drive chưa kết nối
   */
  @Post(BACKUP_ENDPOINTS.run)
  @HttpCode(202)
  @ApiOkResponse({ schema: openApiSchemaOf(BackupRunSchema.array()) })
  run(@CurrentUser() starter: User, @Body(new ZodValidationPipe(RunBackupRequestSchema, BACKUP_MESSAGES[422])) runInput: RunBackupRequest): Promise<BackupRun[]> {
    return this.backupsService.runNow(runInput.targetIds, starter);
  }

  /**
   * Sao lưu rồi tải thẳng về máy.
   * @throws  409 đang chạy · 500 không tạo được
   */
  @Post(BACKUP_ENDPOINTS.download)
  @HttpCode(200)
  @ApiProduces('application/gzip')
  async download(@CurrentUser() starter: User, @Res({ passthrough: true }) response: Response): Promise<StreamableFile> {
    return sendBackupFile(await this.backupsService.download(starter), response);
  }

  /**
   * Tải về một bản đã lưu ở thư mục trên máy chủ.
   * @throws  404 không có, hoặc tệp không còn
   */
  @Get(BACKUP_ENDPOINTS.runFile)
  @ApiProduces('application/gzip')
  async runFile(@Param('runId') runId: string, @Res({ passthrough: true }) response: Response): Promise<StreamableFile> {
    return sendBackupFile(await this.backupsService.runFile(runId), response);
  }
}
