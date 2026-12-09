/* Nhóm API thông báo: cấu hình thông báo của chính người đang đăng nhập. */
import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { NOTIFY_ENDPOINTS, NOTIFY_MESSAGES, NotifySettingsSchema, type NotifySettings } from '@qlcv/shared';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { CalendarSyncService } from '../calendar/calendar-sync.service';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { User } from '../generated/prisma/client';
import { NotifyService } from './notify.service';

@ApiTags('notify')
@Controller()
@RequireLogin()
export class NotifyController {
  /**
   * @param notifyService  đọc, lưu cấu hình
   * @param calendarSync   ghi lại lịch Google Calendar theo cấu hình mới
   */
  constructor(
    private readonly notifyService: NotifyService,
    private readonly calendarSync: CalendarSyncService,
  ) {}

  /** @returns cấu hình thông báo của mình (chưa đổi gì: mặc định) */
  @Get(NOTIFY_ENDPOINTS.settings)
  @ApiOkResponse({ schema: openApiSchemaOf(NotifySettingsSchema) })
  settings(@CurrentUser() user: User): Promise<NotifySettings> {
    return this.notifyService.findSettings(user.id);
  }

  /**
   * Lưu cả cấu hình thông báo của mình; đã kết nối Google Calendar thì ghi lại lịch (cột Google Calendar, Nhắc trước) sau khi trả lời.
   * @returns  cấu hình vừa lưu
   * @throws   422 cấu hình sai (thiếu loại tin, loại tin không có mốc giờ mà ghi lên Google Calendar, giờ yên lặng Từ trùng Đến)
   */
  @Put(NOTIFY_ENDPOINTS.settings)
  @ApiOkResponse({ schema: openApiSchemaOf(NotifySettingsSchema) })
  async saveSettings(@CurrentUser() user: User, @Body(new ZodValidationPipe(NotifySettingsSchema, NOTIFY_MESSAGES.invalid)) settings: NotifySettings): Promise<NotifySettings> {
    const saved = await this.notifyService.saveSettings(user.id, settings);
    void this.calendarSync.syncUser(user.id);
    return saved;
  }
}
