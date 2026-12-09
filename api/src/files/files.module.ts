/* Module tệp: tệp lưu ở máy chủ và tệp trên Google Drive (DriveFilesService đọc bằng token của người chọn tệp). */
import { Module } from '@nestjs/common';
import { DriveFilesService } from '../drive/drive-files.service';
import { FileStorageService } from './file-storage.service';
import { FilesController } from './files.controller';
import { FilesService } from './files.service';

@Module({ controllers: [FilesController], providers: [FilesService, FileStorageService, DriveFilesService], exports: [FilesService, DriveFilesService] })
export class FilesModule {}
