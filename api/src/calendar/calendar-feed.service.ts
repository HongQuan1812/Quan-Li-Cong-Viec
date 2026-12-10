/* Link iCal của từng người (docs 12, mục Kênh Link iCal): mỗi người một link chứa mã ngẫu nhiên. Tạo / đổi mã, tắt link;
   tải link (không cần đăng nhập) trả tệp lịch tính lúc tải từ đúng các sự kiện ghi lên Google Calendar. */
import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { CALENDAR_FEED_EXTENSION, CALENDAR_MESSAGES, calendarFeedPath, toVietnamTime, type CalendarFeedResponse } from '@qlcv/shared';
import type { CalendarFeed } from '../generated/prisma/client';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { AppConfig } from '../config/app-config';
import { CalendarSyncService } from './calendar-sync.service';
import { buildICalendar } from './icalendar';

/** Số byte ngẫu nhiên của mã (base64url: 43 kí tự). */
const TOKEN_BYTES = 32;

/** Tên tệp hợp lệ trong link: mã base64url rồi đuôi .ics. */
const FEED_FILE_PATTERN = new RegExp(`^([A-Za-z0-9_-]{43})${CALENDAR_FEED_EXTENSION.replace('.', '\\.')}$`);

@Injectable()
export class CalendarFeedService {
  /**
   * @param prisma        đọc, ghi CalendarFeed
   * @param appConfig     địa chỉ app (link đầy đủ)
   * @param calendarSync  các sự kiện của lịch Công việc
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly appConfig: AppConfig,
    private readonly calendarSync: CalendarSyncService,
  ) {}

  /**
   * Link của một dòng CalendarFeed theo dạng trả cho giao diện.
   * @param feed  dòng; chưa bật: null
   * @returns     CalendarFeedResponse
   */
  private responseOf(feed: CalendarFeed | null): CalendarFeedResponse {
    if (!feed) return { feed: null };
    return {
      feed: {
        url: new URL(`/api${calendarFeedPath(feed.token)}`, this.appConfig.webBaseUrl).toString(),
        fetchedAt: feed.fetchedAt ? toVietnamTime(feed.fetchedAt) : null,
      },
    };
  }

  /**
   * Link iCal của mình.
   * @param userId  người dùng
   * @returns       CalendarFeedResponse
   */
  async status(userId: string): Promise<CalendarFeedResponse> {
    return this.responseOf(await this.prisma.calendarFeed.findUnique({ where: { userId } }));
  }

  /**
   * Tạo link; đã có thì đổi mã (link cũ không dùng được nữa), quên lần tải cũ.
   * @param userId  người dùng
   * @returns       CalendarFeedResponse với link mới
   */
  async create(userId: string): Promise<CalendarFeedResponse> {
    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    const feed = await this.prisma.calendarFeed.upsert({
      where: { userId },
      create: { userId, token },
      update: { token, createdAt: new Date(), fetchedAt: null },
    });
    return this.responseOf(feed);
  }

  /**
   * Tắt link.
   * @param userId  người dùng
   * @throws        404 chưa bật
   */
  async remove(userId: string): Promise<void> {
    const removed = await this.prisma.calendarFeed.deleteMany({ where: { userId } });
    if (!removed.count) throw new ApiException(404, CALENDAR_MESSAGES.feedNotFound);
  }

  /**
   * Tệp lịch của link (không cần đăng nhập): ghi lần tải, tính sự kiện lúc này.
   * @param file  phần cuối của link: '<mã>.ics'
   * @param now   bây giờ
   * @returns     nội dung text/calendar
   * @throws      404 tên tệp sai dạng, mã không có (đã đổi / đã tắt)
   */
  async fileOf(file: string, now: Date = new Date()): Promise<string> {
    const token = FEED_FILE_PATTERN.exec(file)?.[1];
    const feed = token ? await this.prisma.calendarFeed.findUnique({ where: { token } }) : null;
    if (!feed) throw new ApiException(404, CALENDAR_MESSAGES.feedNotFound);
    await this.prisma.calendarFeed.update({ where: { userId: feed.userId }, data: { fetchedAt: now } });
    const events = await this.calendarSync.eventsOf(feed.userId, now);
    return buildICalendar(events, new URL(this.appConfig.webBaseUrl).hostname, now);
  }
}
