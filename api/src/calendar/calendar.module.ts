/* Module lịch (docs 12): kết nối Google Calendar, ghi lịch Công việc theo việc; link iCal. NotifyModule dùng CalendarSyncService để ghi lại lịch khi đổi cấu hình. */
import { Module } from '@nestjs/common';
import { NotifyService } from '../notify/notify.service';
import { CalendarAccountsService } from './calendar-accounts.service';
import { CalendarFeedController } from './calendar-feed.controller';
import { CalendarFeedService } from './calendar-feed.service';
import { CalendarSyncService } from './calendar-sync.service';
import { CalendarController } from './calendar.controller';

@Module({ controllers: [CalendarController, CalendarFeedController], providers: [CalendarAccountsService, CalendarFeedService, CalendarSyncService, NotifyService], exports: [CalendarSyncService, CalendarAccountsService] })
export class CalendarModule {}
