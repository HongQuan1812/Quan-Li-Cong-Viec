/* Module nhóm API accounts (Quản lí tài khoản). Xóa tài khoản dùng nhóm, tệp, thông báo, Drive, Google Calendar. */
import { Module } from '@nestjs/common';
import { CalendarModule } from '../calendar/calendar.module';
import { DriveModule } from '../drive/drive.module';
import { FilesModule } from '../files/files.module';
import { NotifyModule } from '../notify/notify.module';
import { TeamsModule } from '../teams/teams.module';
import { AccountDeletionService } from './account-deletion.service';
import { AccountsController } from './accounts.controller';
import { AccountsService } from './accounts.service';

@Module({
  imports: [TeamsModule, FilesModule, NotifyModule, DriveModule, CalendarModule],
  controllers: [AccountsController],
  providers: [AccountsService, AccountDeletionService],
})
export class AccountsModule {}
