/* Module Google Calendar (docs 12): kết nối tài khoản, ghi lịch Công việc theo việc. NotifyModule dùng CalendarSyncService để ghi lại lịch khi đổi cấu hình. */
import { Module } from '@nestjs/common';
import { NotifyService } from '../notify/notify.service';
import { CalendarAccountsService } from './calendar-accounts.service';
import { CalendarSyncService } from './calendar-sync.service';
import { CalendarController } from './calendar.controller';

@Module({ controllers: [CalendarController], providers: [CalendarAccountsService, CalendarSyncService, NotifyService], exports: [CalendarSyncService] })
export class CalendarModule {}
