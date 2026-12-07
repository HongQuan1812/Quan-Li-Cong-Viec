/* Module công việc: đọc việc (TasksService), vòng đời việc (WorkflowService), nhóm công việc (WorkGroupsService). Kiểm quyền theo nhóm bằng TeamAccessGuard của TeamsModule. */
import { Module } from '@nestjs/common';
import { TeamsModule } from '../teams/teams.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { WorkGroupsController } from './work-groups.controller';
import { WorkGroupsService } from './work-groups.service';
import { WorkflowService } from './workflow.service';

@Module({
  imports: [TeamsModule],
  controllers: [TasksController, WorkGroupsController],
  providers: [TasksService, WorkflowService, WorkGroupsService],
})
export class TasksModule {}
