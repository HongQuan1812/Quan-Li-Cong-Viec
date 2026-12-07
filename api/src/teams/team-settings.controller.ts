/* Nhóm API Thiết lập: vai trò, thông tin thành viên phải cung cấp. Đọc đi cùng GET /teams/:teamId; thêm, sửa, xóa cần quyền Sửa thiết lập (mọi route). */
import { Body, Controller, Delete, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  RoleRequestSchema,
  TEAM_PERMISSION_MESSAGES,
  TEAM_SETTINGS_ENDPOINTS,
  TEAM_SETTINGS_MESSAGES,
  SaveInfoFieldResponseSchema,
  TeamInfoFieldRequestSchema,
  TeamRoleSchema,
  canEditTeamSettings,
  type SaveInfoFieldResponse,
  type TeamRole,
} from '@qlcv/shared';
import type { z } from 'zod';
import { RequireLogin } from '../auth/require-permission.decorator';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CurrentTeam, RequireTeam, type TeamContext } from './team-access.guard';
import { TeamSettingsService } from './team-settings.service';

/** Kiểm body vai trò, trường (sai thì 422 kèm câu của ô đầu tiên). */
const roleBody = new ZodValidationPipe(RoleRequestSchema, TEAM_SETTINGS_MESSAGES[422]);
const infoFieldBody = new ZodValidationPipe(TeamInfoFieldRequestSchema, TEAM_SETTINGS_MESSAGES[422]);

@ApiTags('team-settings')
@Controller()
@RequireLogin()
export class TeamSettingsController {
  /** @param teamSettingsService  thêm, sửa, xóa vai trò và trường */
  constructor(private readonly teamSettingsService: TeamSettingsService) {}

  /** @throws  422 tên trùng */
  @Post(TEAM_SETTINGS_ENDPOINTS.roles)
  @RequireTeam(canEditTeamSettings, TEAM_PERMISSION_MESSAGES.settings)
  @ApiCreatedResponse({ schema: openApiSchemaOf(TeamRoleSchema) })
  createRole(@CurrentTeam() { team }: TeamContext, @Body(roleBody) roleInput: z.output<typeof RoleRequestSchema>): Promise<TeamRole> {
    return this.teamSettingsService.createRole(team.id, roleInput);
  }

  /** @throws  404 vai trò không có · 422 tên trùng, bỏ Quản lí nhóm ở vai trò quản lí cuối cùng */
  @Put(TEAM_SETTINGS_ENDPOINTS.role)
  @RequireTeam(canEditTeamSettings, TEAM_PERMISSION_MESSAGES.settings)
  @ApiOkResponse({ schema: openApiSchemaOf(TeamRoleSchema) })
  updateRole(
    @CurrentTeam() { team }: TeamContext,
    @Param('roleId') roleId: string,
    @Body(roleBody) roleInput: z.output<typeof RoleRequestSchema>,
  ): Promise<TeamRole> {
    return this.teamSettingsService.updateRole(team.id, roleId, roleInput);
  }

  /** @throws  404 vai trò không có · 422 còn người giữ, vai trò cuối cùng */
  @Delete(TEAM_SETTINGS_ENDPOINTS.role)
  @RequireTeam(canEditTeamSettings, TEAM_PERMISSION_MESSAGES.settings)
  @HttpCode(204)
  @ApiNoContentResponse()
  deleteRole(@CurrentTeam() { team }: TeamContext, @Param('roleId') roleId: string): Promise<void> {
    return this.teamSettingsService.deleteRole(team.id, roleId);
  }

  /** @throws  422 body sai (tên trống, ít lựa chọn, kiểu Tệp) */
  @Post(TEAM_SETTINGS_ENDPOINTS.infoFields)
  @RequireTeam(canEditTeamSettings, TEAM_PERMISSION_MESSAGES.settings)
  @ApiCreatedResponse({ schema: openApiSchemaOf(SaveInfoFieldResponseSchema) })
  createInfoField(@CurrentTeam() { team }: TeamContext, @Body(infoFieldBody) fieldInput: z.output<typeof TeamInfoFieldRequestSchema>): Promise<SaveInfoFieldResponse> {
    return this.teamSettingsService.createInfoField(team.id, fieldInput);
  }

  /** @throws  404 trường không có · 422 body sai, đổi kiểu trường đã có người điền */
  @Put(TEAM_SETTINGS_ENDPOINTS.infoField)
  @RequireTeam(canEditTeamSettings, TEAM_PERMISSION_MESSAGES.settings)
  @ApiOkResponse({ schema: openApiSchemaOf(SaveInfoFieldResponseSchema) })
  updateInfoField(
    @CurrentTeam() { team }: TeamContext,
    @Param('fieldId') fieldId: string,
    @Body(infoFieldBody) fieldInput: z.output<typeof TeamInfoFieldRequestSchema>,
  ): Promise<SaveInfoFieldResponse> {
    return this.teamSettingsService.updateInfoField(team.id, fieldId, fieldInput);
  }

  /** @throws  404 trường không có */
  @Delete(TEAM_SETTINGS_ENDPOINTS.infoField)
  @RequireTeam(canEditTeamSettings, TEAM_PERMISSION_MESSAGES.settings)
  @HttpCode(204)
  @ApiNoContentResponse()
  deleteInfoField(@CurrentTeam() { team }: TeamContext, @Param('fieldId') fieldId: string): Promise<void> {
    return this.teamSettingsService.deleteInfoField(team.id, fieldId);
  }
}
