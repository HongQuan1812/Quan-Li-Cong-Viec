/* Module công việc: đọc việc (TasksService, cho cả đoạn trích dùng), vòng đời việc (WorkflowService). Tag của việc lưu bằng hàm của tags/tag-lists (khung Tag công việc ở TagsModule). Tệp đính kèm báo cáo lưu bằng FilesService. Kiểm quyền theo nhóm bằng TeamAccessGuard của TeamsModule. Báo tin về việc bằng TaskNotices của NotifyModule. */
import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { NotifyModule } from '../notify/notify.module';
import { TeamsModule } from '../teams/teams.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { WorkflowService } from './workflow.service';

@Module({
  imports: [FilesModule, TeamsModule, NotifyModule],
  controllers: [TasksController],
  providers: [TasksService, WorkflowService],
  exports: [TasksService],
})
export class TasksModule {}
