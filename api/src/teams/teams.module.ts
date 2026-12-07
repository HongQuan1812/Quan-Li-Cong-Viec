/* Module nhóm API teams (nhóm). TeamAccessGuard dùng lại ở các module sau (thành viên, việc, nguồn, tin). */
import { Module } from '@nestjs/common';
import { TeamAccessGuard } from './team-access.guard';
import { TeamsController } from './teams.controller';
import { TeamsService } from './teams.service';

@Module({ controllers: [TeamsController], providers: [TeamsService, TeamAccessGuard], exports: [TeamAccessGuard] })
export class TeamsModule {}
