/* Module nhóm API thông báo (docs 12). */
import { Module } from '@nestjs/common';
import { NotifyController } from './notify.controller';
import { NotifyService } from './notify.service';

@Module({ controllers: [NotifyController], providers: [NotifyService] })
export class NotifyModule {}
