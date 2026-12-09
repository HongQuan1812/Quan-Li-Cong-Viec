/* Module nhóm API thông báo (docs 12): cấu hình, thiết bị nhận thông báo đẩy; gửi tin theo sự việc (TaskNotices, PostNotices: module việc, tin, nhóm dùng). */
import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { NotifyController } from './notify.controller';
import { NotifyService } from './notify.service';
import { PostNotices } from './post-notices';
import { PushController } from './push.controller';
import { PushSender, WebPushSender } from './push-sender';
import { PushService } from './push.service';
import { TaskNotices } from './task-notices';

@Module({
  controllers: [NotifyController, PushController],
  providers: [NotifyService, PushService, { provide: PushSender, useClass: WebPushSender }, NotificationsService, TaskNotices, PostNotices],
  exports: [TaskNotices, PostNotices],
})
export class NotifyModule {}
