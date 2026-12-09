/* Module công việc: đọc việc (TasksService, cho cả đoạn trích dùng), vòng đời việc (WorkflowService), nhóm công việc (WorkGroupsService). Tệp đính kèm báo cáo lưu bằng FilesService. Kiểm quyền theo nhóm bằng TeamAccessGuard của TeamsModule. Báo tin về việc bằng TaskNotices của NotifyModule. */
import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { NotifyModule } from '../notify/notify.module';
import { TeamsModule } from '../teams/teams.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { WorkGroupsController } from './work-groups.controller';
import { WorkGroupsService } from './work-groups.service';
import { WorkflowService } from './workflow.service';

@Module({
  imports: [FilesModule, TeamsModule, NotifyModule],
  controllers: [TasksController, WorkGroupsController],
  providers: [TasksService, WorkflowService, WorkGroupsService],
  exports: [TasksService],
})
export class TasksModule {}
