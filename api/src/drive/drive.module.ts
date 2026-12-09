/* Module Google Drive: tài khoản Drive đã kết nối của từng người, mở Google Picker, xem trước tệp vừa chọn (đọc tệp: DriveFilesService của FilesModule). */
import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { DriveAccountsService } from './drive-accounts.service';
import { DriveController } from './drive.controller';

@Module({ imports: [FilesModule], controllers: [DriveController], providers: [DriveAccountsService], exports: [DriveAccountsService] })
export class DriveModule {}
