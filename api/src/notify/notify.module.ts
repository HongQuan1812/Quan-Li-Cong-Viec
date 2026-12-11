/* Module nhóm API thông báo (docs 12): cấu hình, thiết bị nhận thông báo đẩy; gửi tin theo sự việc (TaskNotices, PostNotices, TeamNotices: module việc, tin, nhóm dùng); nhắc định kì (TaskReminders). Đổi cấu hình thì ghi lại lịch Google Calendar (CalendarModule). */
import { Module } from '@nestjs/common';
import { CalendarModule } from '../calendar/calendar.module';
import { NotificationsService } from './notifications.service';
import { NotifyController } from './notify.controller';
import { NotifyService } from './notify.service';
import { PostNotices } from './post-notices';
import { PushController } from './push.controller';
import { PushSender, WebPushSender } from './push-sender';
import { PushService } from './push.service';
import { TaskNotices } from './task-notices';
import { TeamNotices } from './team-notices';
import { TaskReminders } from './task-reminders';

@Module({
  imports: [CalendarModule],
  controllers: [NotifyController, PushController],
  providers: [NotifyService, PushService, { provide: PushSender, useClass: WebPushSender }, NotificationsService, TaskNotices, PostNotices, TeamNotices, TaskReminders],
  exports: [TaskNotices, PostNotices, TeamNotices],
})
export class NotifyModule {}
