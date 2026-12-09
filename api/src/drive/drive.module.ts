/* Module Google Drive: tài khoản Drive đã kết nối của từng người. */
import { Module } from '@nestjs/common';
import { DriveAccountsService } from './drive-accounts.service';
import { DriveController } from './drive.controller';

@Module({ controllers: [DriveController], providers: [DriveAccountsService], exports: [DriveAccountsService] })
export class DriveModule {}
