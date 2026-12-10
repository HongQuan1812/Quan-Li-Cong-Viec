/* Nhóm API Link iCal (docs 12, mục Kênh Link iCal): xem / tạo / đổi / tắt link của mình (cần đăng nhập);
   tải tệp lịch bằng link (không cần đăng nhập: ứng dụng lịch tải, mã trong link là quyền xem). */
import { Controller, Delete, Get, HttpCode, Param, Post, Res } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import { CALENDAR_ENDPOINTS, CalendarFeedResponseSchema, type CalendarFeedResponse } from '@qlcv/shared';
import type { Response } from 'express';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { openApiSchemaOf } from '../common/swagger';
import type { User } from '../generated/prisma/client';
import { CalendarFeedService } from './calendar-feed.service';

@ApiTags('calendar')
@Controller()
export class CalendarFeedController {
  /** @param calendarFeeds  link iCal */
  constructor(private readonly calendarFeeds: CalendarFeedService) {}

  /**
   * Link iCal của mình.
   * @param user  người đang đăng nhập
   * @returns     CalendarFeedResponse (chưa bật: feed null)
   */
  @Get(CALENDAR_ENDPOINTS.feed)
  @RequireLogin()
  @ApiOkResponse({ schema: openApiSchemaOf(CalendarFeedResponseSchema) })
  status(@CurrentUser() user: User): Promise<CalendarFeedResponse> {
    return this.calendarFeeds.status(user.id);
  }

  /**
   * Tạo link iCal; đã có thì đổi mã (link cũ 404). Lưu ngay.
   * @param user  người đang đăng nhập
   * @returns     CalendarFeedResponse với link mới
   */
  @Post(CALENDAR_ENDPOINTS.feed)
  @RequireLogin()
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(CalendarFeedResponseSchema) })
  create(@CurrentUser() user: User): Promise<CalendarFeedResponse> {
    return this.calendarFeeds.create(user.id);
  }

  /**
   * Tắt link iCal. Lưu ngay.
   * @param user  người đang đăng nhập
   * @throws      404 chưa bật
   */
  @Delete(CALENDAR_ENDPOINTS.feed)
  @RequireLogin()
  @HttpCode(204)
  @ApiNoContentResponse()
  async remove(@CurrentUser() user: User): Promise<void> {
    await this.calendarFeeds.remove(user.id);
  }

  /**
   * Tệp lịch của link (ứng dụng lịch tải, không cần đăng nhập).
   * @param file      '<mã>.ics'
   * @param response  để đặt kiểu nội dung, không lưu đệm
   * @returns         nội dung text/calendar
   * @throws          404 mã sai / đã đổi / đã tắt
   */
  @Get(CALENDAR_ENDPOINTS.feedFile)
  @ApiProduces('text/calendar')
  @ApiOkResponse({ description: 'Tệp lịch iCalendar của lịch Công việc' })
  async file(@Param('file') file: string, @Res({ passthrough: true }) response: Response): Promise<string> {
    const calendar = await this.calendarFeeds.fileOf(file);
    response.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    response.setHeader('Content-Disposition', 'inline; filename="cong-viec.ics"');
    response.setHeader('Cache-Control', 'no-cache, no-store');
    return calendar;
  }
}
