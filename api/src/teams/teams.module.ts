/* Module nhóm API teams (nhóm) và memberships (vào, ra nhóm). TeamAccessGuard dùng lại ở các module sau (thành viên, việc, nguồn, tin).
   MembershipsController đứng trước để GET /teams/my-requests không bị /teams/:teamId bắt mất. */
import { Module } from '@nestjs/common';
import { MembershipsController } from './memberships.controller';
import { MembershipsService } from './memberships.service';
import { TeamAccessGuard } from './team-access.guard';
import { TeamsController } from './teams.controller';
import { TeamsService } from './teams.service';

@Module({ controllers: [MembershipsController, TeamsController], providers: [TeamsService, MembershipsService, TeamAccessGuard], exports: [TeamAccessGuard] })
export class TeamsModule {}
