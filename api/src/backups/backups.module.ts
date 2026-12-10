/* Module Sao lưu (docs 13, chỉ Admin): nơi lưu, lịch định kì, lịch sử, chạy sao lưu; nơi lưu Google Drive. */
import { Module } from '@nestjs/common';
import { BackupsController } from './backups.controller';
import { BackupsService } from './backups.service';
import { GoogleDriveBackupService } from './google-drive-backup.service';

@Module({ controllers: [BackupsController], providers: [BackupsService, GoogleDriveBackupService] })
export class BackupsModule {}
