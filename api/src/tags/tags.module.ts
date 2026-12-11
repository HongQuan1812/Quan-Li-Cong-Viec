/* Module tag (docs 04, mục Tag công việc · docs 06, mục Tag nguồn): khung Tag công việc, Tag nguồn, tạo / đổi tên / xóa tag, tag của tôi của một việc.
   Đếm việc, nguồn, tổ hợp bằng TasksService, SourcesService, SourceGroupsService. Kiểm quyền theo nhóm bằng TeamAccessGuard của TeamsModule.
   Lưu tag ở form việc, form nguồn, tổ hợp, mục Tag của trang nguồn, tổ hợp dùng hàm của tag-lists, item-tags ngay trong service của mục. */
import { Module } from '@nestjs/common';
import { SourceGroupsModule } from '../source-groups/source-groups.module';
import { SourcesModule } from '../sources/sources.module';
import { TasksModule } from '../tasks/tasks.module';
import { TeamsModule } from '../teams/teams.module';
import { TagsController } from './tags.controller';
import { TagsService } from './tags.service';

@Module({
  imports: [TasksModule, SourcesModule, SourceGroupsModule, TeamsModule],
  controllers: [TagsController],
  providers: [TagsService],
})
export class TagsModule {}
