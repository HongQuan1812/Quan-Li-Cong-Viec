/* Module nhóm API teams (nhóm), memberships (vào, ra nhóm), members (thẻ Thành viên), team-settings (thẻ Thiết lập). TeamAccessGuard dùng lại ở các module sau (thành viên, việc, nguồn, tin).
   MembershipsController đứng trước để GET /teams/my-requests không bị /teams/:teamId bắt mất. */
import { Module } from '@nestjs/common';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';
import { MembershipsController } from './memberships.controller';
import { MembershipsService } from './memberships.service';
import { TeamAccessGuard } from './team-access.guard';
import { TeamSettingsController } from './team-settings.controller';
import { TeamSettingsService } from './team-settings.service';
import { TeamsController } from './teams.controller';
import { TeamsService } from './teams.service';

@Module({
  controllers: [MembershipsController, MembersController, TeamSettingsController, TeamsController],
  providers: [TeamsService, MembershipsService, MembersService, TeamSettingsService, TeamAccessGuard],
  exports: [TeamAccessGuard],
})
export class TeamsModule {}
