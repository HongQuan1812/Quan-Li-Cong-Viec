/* Module nhóm API teams (nhóm), memberships (vào, ra nhóm), members (thẻ Thành viên), member-work (khung Công việc theo thành viên), member-info (thông tin thành viên), team-settings (thẻ Thiết lập). TeamAccessGuard dùng lại ở các module sau (thành viên, việc, nguồn, tin).
   MembershipsController đứng trước để GET /teams/my-requests không bị /teams/:teamId bắt mất. */
import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { NotifyModule } from '../notify/notify.module';
import { MemberInfoController } from './member-info.controller';
import { MemberInfoService } from './member-info.service';
import { MemberWorkController } from './member-work.controller';
import { MemberWorkService } from './member-work.service';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';
import { MembershipsController } from './memberships.controller';
import { MembershipsService } from './memberships.service';
import { OwnerVoteService } from './owner-vote.service';
import { TeamAccessGuard } from './team-access.guard';
import { TeamSettingsController } from './team-settings.controller';
import { TeamSettingsService } from './team-settings.service';
import { TeamsController } from './teams.controller';
import { TeamsService } from './teams.service';

@Module({
  imports: [FilesModule, NotifyModule],
  controllers: [MembershipsController, MembersController, MemberWorkController, MemberInfoController, TeamSettingsController, TeamsController],
  providers: [TeamsService, MembershipsService, MembersService, MemberWorkService, MemberInfoService, TeamSettingsService, OwnerVoteService, TeamAccessGuard],
  exports: [TeamAccessGuard, TeamsService, MemberInfoService, OwnerVoteService],
})
export class TeamsModule {}
