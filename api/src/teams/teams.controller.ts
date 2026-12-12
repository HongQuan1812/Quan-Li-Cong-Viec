/* Nhóm API teams: nhóm của tôi, tìm nhóm công khai, tạo, sửa, xóa nhóm, chuyển chủ nhóm. Mọi người dùng đều tạo được nhóm. */
import { Body, Controller, Delete, Get, HttpCode, Post, Put, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  MyTeamsResponseSchema,
  PublicTeamsResponseSchema,
  TEAM_ENDPOINTS,
  TEAM_MESSAGES,
  TEAM_PERMISSION_MESSAGES,
  DeleteTeamQuerySchema,
  TeamDeleteInfoSchema,
  TeamRequestSchema,
  TeamSchema,
  TransferOwnerRequestSchema,
  OwnerVoteRequestSchema,
  canDeleteTeam,
  canManageTeam,
  canTransferOwner,
  type MyTeamsResponse,
  type PublicTeamsResponse,
  type Team,
  type TeamDeleteInfo,
  type TeamRequest,
  type TransferOwnerRequest,
  type OwnerVoteRequest,
} from '@qlcv/shared';
import type { z } from 'zod';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { readListQuery } from '../common/list-page';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { User } from '../generated/prisma/client';
import { CurrentTeam, RequireTeam, type TeamContext } from './team-access.guard';
import { OwnerVoteService } from './owner-vote.service';
import { TeamsService } from './teams.service';

/**
 * Kiểm tra body theo schema của hợp đồng nhóm.
 * @param schema  schema của body
 * @returns       pipe: sai thì 422 với câu báo của ô đầu tiên bị sai
 */
const bodyOf = <Schema extends z.ZodType>(schema: Schema) => new ZodValidationPipe(schema, TEAM_MESSAGES[422]);

@ApiTags('teams')
@Controller()
@RequireLogin()
export class TeamsController {
  /**
   * @param teamsService  đọc, ghi nhóm
   * @param ownerVotes    bầu chủ nhóm
   */
  constructor(
    private readonly teamsService: TeamsService,
    private readonly ownerVotes: OwnerVoteService,
  ) {}

  /** @returns các nhóm mình đang ở (trừ nhóm cá nhân) */
  @Get(TEAM_ENDPOINTS.list)
  @ApiOkResponse({ schema: openApiSchemaOf(MyTeamsResponseSchema) })
  async myTeams(@CurrentUser() user: User): Promise<MyTeamsResponse> {
    return { teams: await this.teamsService.findMyTeams(user.id) };
  }

  /** @returns một trang nhóm công khai mình chưa ở, khớp chữ gõ (từ 2 kí tự) · 422 tham số trang sai */
  @Get(TEAM_ENDPOINTS.search)
  @ApiOkResponse({ schema: openApiSchemaOf(PublicTeamsResponseSchema) })
  search(@CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<PublicTeamsResponse> {
    // Chỉ tìm theo chữ gõ (tên, mã), không lọc, sắp xếp theo cột
    return this.teamsService.searchPublicTeams(user.id, readListQuery(queryParams, []));
  }

  /** @returns nhóm vừa tạo · 409 trùng tên + mã · 422 */
  @Post(TEAM_ENDPOINTS.list)
  @ApiCreatedResponse({ schema: openApiSchemaOf(TeamSchema) })
  create(@CurrentUser() user: User, @Body(bodyOf(TeamRequestSchema)) teamInput: TeamRequest): Promise<Team> {
    return this.teamsService.createTeam(user.id, teamInput);
  }

  /** @returns nhóm mình đang ở · 404 không ở nhóm, nhóm cá nhân */
  @Get(TEAM_ENDPOINTS.team)
  @RequireTeam()
  @ApiOkResponse({ schema: openApiSchemaOf(TeamSchema) })
  team(@CurrentUser() user: User, @CurrentTeam() { team }: TeamContext): Promise<Team> {
    return this.teamsService.findTeam(team.id, user.id);
  }

  /** @returns nhóm sau khi sửa · 403 thiếu quyền Quản lí nhóm · 404 · 409 trùng tên + mã · 422 */
  @Put(TEAM_ENDPOINTS.team)
  @RequireTeam(canManageTeam, TEAM_PERMISSION_MESSAGES.manage)
  @ApiOkResponse({ schema: openApiSchemaOf(TeamSchema) })
  update(@CurrentUser() user: User, @CurrentTeam() { team }: TeamContext, @Body(bodyOf(TeamRequestSchema)) teamInput: TeamRequest): Promise<Team> {
    return this.teamsService.updateTeam(team.id, user.id, teamInput);
  }

  /** Xóa nhóm (?sources=personal | delete: nguồn, tổ hợp của nhóm) · 403 không phải chủ nhóm · 404 · 422 query sai */
  @Delete(TEAM_ENDPOINTS.team)
  @RequireTeam(canDeleteTeam, TEAM_PERMISSION_MESSAGES.owner)
  @HttpCode(204)
  @ApiNoContentResponse()
  async remove(@CurrentTeam() { team }: TeamContext, @Query(bodyOf(DeleteTeamQuerySchema)) deleteQuery: z.infer<typeof DeleteTeamQuerySchema>): Promise<void> {
    await this.teamsService.deleteTeam(team.id, deleteQuery.sources);
  }

  /** @returns số liệu cho hộp Xóa nhóm · 403 không phải chủ nhóm · 404 */
  @Get(TEAM_ENDPOINTS.deleteInfo)
  @RequireTeam(canDeleteTeam, TEAM_PERMISSION_MESSAGES.owner)
  @ApiOkResponse({ schema: openApiSchemaOf(TeamDeleteInfoSchema) })
  deleteInfo(@CurrentTeam() { team }: TeamContext): Promise<TeamDeleteInfo> {
    return this.teamsService.deleteInfo(team.id);
  }

  /** @returns nhóm sau khi chuyển chủ nhóm · 403 không phải chủ nhóm · 404 · 422 người nhận không ở nhóm */
  @Put(TEAM_ENDPOINTS.owner)
  @RequireTeam(canTransferOwner, TEAM_PERMISSION_MESSAGES.owner)
  @ApiOkResponse({ schema: openApiSchemaOf(TeamSchema) })
  transferOwner(
    @CurrentUser() user: User,
    @CurrentTeam() { team }: TeamContext,
    @Body(bodyOf(TransferOwnerRequestSchema)) ownerInput: TransferOwnerRequest,
  ): Promise<Team> {
    return this.teamsService.transferOwner(team.id, user.id, ownerInput.userId);
  }

  /** Bầu chủ nhóm (thành viên, nhóm đang bầu) · 404 không đang bầu · 409 đã bầu · 422 người được bầu không ở nhóm */
  @Post(TEAM_ENDPOINTS.ownerVote)
  @RequireTeam()
  @HttpCode(204)
  @ApiNoContentResponse()
  async voteOwner(@CurrentUser() user: User, @CurrentTeam() { team }: TeamContext, @Body(bodyOf(OwnerVoteRequestSchema)) voteInput: OwnerVoteRequest): Promise<void> {
    await this.ownerVotes.vote(team.id, user.id, voteInput.userId);
  }
}
