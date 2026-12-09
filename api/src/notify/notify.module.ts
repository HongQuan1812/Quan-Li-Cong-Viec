/* Module nhóm API thông báo (docs 12): cấu hình, thiết bị nhận thông báo đẩy. */
import { Module } from '@nestjs/common';
import { NotifyController } from './notify.controller';
import { NotifyService } from './notify.service';
import { PushController } from './push.controller';
import { PushSender, WebPushSender } from './push-sender';
import { PushService } from './push.service';

@Module({ controllers: [NotifyController, PushController], providers: [NotifyService, PushService, { provide: PushSender, useClass: WebPushSender }] })
export class NotifyModule {}
