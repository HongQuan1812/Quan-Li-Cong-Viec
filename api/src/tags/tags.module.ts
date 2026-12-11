/* Module tag (docs 04, mục Tag công việc): khung tag (Tag công việc, Tag nguồn), tạo / đổi tên / xóa tag, tag của tôi của một việc. Đếm, đọc việc bằng TasksService.
   Kiểm quyền theo nhóm bằng TeamAccessGuard của TeamsModule. Lưu tag ở form việc dùng hàm của tag-lists ngay trong WorkflowService. */
import { Module } from '@nestjs/common';
import { TasksModule } from '../tasks/tasks.module';
import { TeamsModule } from '../teams/teams.module';
import { TagsController } from './tags.controller';
import { TagsService } from './tags.service';

@Module({
  imports: [TasksModule, TeamsModule],
  controllers: [TagsController],
  providers: [TagsService],
})
export class TagsModule {}
