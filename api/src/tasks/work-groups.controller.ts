/* Nhóm API Nhóm công việc (docs 04): của nhóm (mọi thành viên xem; tạo, đổi tên, xóa cần quyền Thêm việc) · của tôi (danh sách của nhóm cá nhân, luôn sửa được).
   Gắn nhóm công việc của tôi cho một việc: PUT /tasks/:taskId/my-work-group, khai báo ở TasksController (đường dẫn của nhóm API Công việc). */
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  WORK_GROUP_ENDPOINTS,
  WORK_GROUP_MESSAGES,
  WorkGroupListResponseSchema,
  WorkGroupRequestSchema,
  WorkGroupSchema,
  canEditWorkGroups,
  type WorkGroup,
  type WorkGroupListResponse,
  type WorkGroupRequest,
} from '@qlcv/shared';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { User } from '../generated/prisma/client';
import { CurrentTeam, RequireTeam, type TeamContext } from '../teams/team-access.guard';
import { personalTeamId } from '../teams/personal-team';
import { WorkGroupsService } from './work-groups.service';

/** Kiểm body tạo, đổi tên (tên kiểm ở WorkGroupsService). */
const workGroupBody = new ZodValidationPipe(WorkGroupRequestSchema, WORK_GROUP_MESSAGES[422]);

@ApiTags('work-groups')
@Controller()
@RequireLogin()
export class WorkGroupsController {
  /** @param workGroupsService  đọc, tạo, đổi tên, xóa nhóm công việc */
  constructor(private readonly workGroupsService: WorkGroupsService) {}

  /** @throws  404 không ở nhóm */
  @Get(WORK_GROUP_ENDPOINTS.teamWorkGroups)
  @RequireTeam()
  @ApiOkResponse({ schema: openApiSchemaOf(WorkGroupListResponseSchema) })
  listTeam(@CurrentTeam() { team, access }: TeamContext, @CurrentUser() user: User): Promise<WorkGroupListResponse> {
    return this.workGroupsService.listTeam(team.id, access, user.id);
  }

  /** @throws  404 không ở nhóm · 403 thiếu quyền Thêm việc · 422 tên trống, quá dài, trùng */
  @Post(WORK_GROUP_ENDPOINTS.teamWorkGroups)
  @RequireTeam(canEditWorkGroups, WORK_GROUP_MESSAGES.editForbidden)
  @ApiCreatedResponse({ schema: openApiSchemaOf(WorkGroupSchema) })
  createTeam(@CurrentTeam() { team }: TeamContext, @Body(workGroupBody) workGroupInput: WorkGroupRequest): Promise<WorkGroup> {
    return this.workGroupsService.create(team.id, workGroupInput.name);
  }

  /** @throws  404 không ở nhóm, nhóm công việc không có · 403 thiếu quyền Thêm việc · 422 tên sai */
  @Put(WORK_GROUP_ENDPOINTS.teamWorkGroup)
  @RequireTeam(canEditWorkGroups, WORK_GROUP_MESSAGES.editForbidden)
  @ApiOkResponse({ schema: openApiSchemaOf(WorkGroupSchema) })
  renameTeam(@CurrentTeam() { team }: TeamContext, @Param('workGroupId') workGroupId: string, @Body(workGroupBody) workGroupInput: WorkGroupRequest): Promise<WorkGroup> {
    return this.workGroupsService.rename(team.id, workGroupId, workGroupInput.name);
  }

  /** @throws  404 không ở nhóm, nhóm công việc không có · 403 thiếu quyền Thêm việc */
  @Delete(WORK_GROUP_ENDPOINTS.teamWorkGroup)
  @RequireTeam(canEditWorkGroups, WORK_GROUP_MESSAGES.editForbidden)
  @HttpCode(204)
  @ApiNoContentResponse()
  removeTeam(@CurrentTeam() { team }: TeamContext, @Param('workGroupId') workGroupId: string): Promise<void> {
    return this.workGroupsService.remove(team.id, workGroupId);
  }

  @Get(WORK_GROUP_ENDPOINTS.myWorkGroups)
  @ApiOkResponse({ schema: openApiSchemaOf(WorkGroupListResponseSchema) })
  listMine(@CurrentUser() user: User): Promise<WorkGroupListResponse> {
    return this.workGroupsService.listMine(user.id);
  }

  /** @throws  422 tên trống, quá dài, trùng */
  @Post(WORK_GROUP_ENDPOINTS.myWorkGroups)
  @ApiCreatedResponse({ schema: openApiSchemaOf(WorkGroupSchema) })
  createMine(@CurrentUser() user: User, @Body(workGroupBody) workGroupInput: WorkGroupRequest): Promise<WorkGroup> {
    return this.workGroupsService.create(personalTeamId(user.id), workGroupInput.name);
  }

  /** @throws  404 nhóm công việc không có (hoặc của người khác) · 422 tên sai */
  @Put(WORK_GROUP_ENDPOINTS.myWorkGroup)
  @ApiOkResponse({ schema: openApiSchemaOf(WorkGroupSchema) })
  renameMine(@CurrentUser() user: User, @Param('workGroupId') workGroupId: string, @Body(workGroupBody) workGroupInput: WorkGroupRequest): Promise<WorkGroup> {
    return this.workGroupsService.rename(personalTeamId(user.id), workGroupId, workGroupInput.name);
  }

  /** @throws  404 nhóm công việc không có (hoặc của người khác) */
  @Delete(WORK_GROUP_ENDPOINTS.myWorkGroup)
  @HttpCode(204)
  @ApiNoContentResponse()
  removeMine(@CurrentUser() user: User, @Param('workGroupId') workGroupId: string): Promise<void> {
    return this.workGroupsService.remove(personalTeamId(user.id), workGroupId);
  }
}
