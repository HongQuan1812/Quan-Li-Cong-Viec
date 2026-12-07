/* Module công việc: đọc việc (TasksService), vòng đời việc (WorkflowService). Kiểm quyền theo nhóm bằng TeamAccessGuard của TeamsModule. */
import { Module } from '@nestjs/common';
import { TeamsModule } from '../teams/teams.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { WorkflowService } from './workflow.service';

@Module({
  imports: [TeamsModule],
  controllers: [TasksController],
  providers: [TasksService, WorkflowService],
})
export class TasksModule {}
