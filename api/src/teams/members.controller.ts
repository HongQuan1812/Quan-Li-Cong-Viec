/* Nhóm API members: bảng thành viên, Xuất Excel (quyền Xem thành viên hoặc Quản lí nhóm), đổi vai trò (Quản lí nhóm). */
import { Body, Controller, Get, HttpCode, Param, Put, Query, Res, StreamableFile } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  COMMON_MESSAGES,
  ChangeRoleRequestSchema,
  MEMBER_ENDPOINTS,
  MEMBER_LIST_FIELDS,
  MEMBERSHIP_MESSAGES,
  TEAM_PERMISSION_MESSAGES,
  TeamMembersResponseSchema,
  canManageTeam,
  canViewMembers,
  parseListQuery,
  type ChangeRoleRequest,
  type ListQuery,
  type TeamMembersResponse,
} from '@qlcv/shared';
import type { Response } from 'express';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { ApiException } from '../common/api-exception';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { User } from '../generated/prisma/client';
import { MembersService } from './members.service';
import { CurrentTeam, RequireTeam, type TeamContext } from './team-access.guard';

/** Kiểu nội dung file .xlsx. */
const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * Đọc tìm kiếm, sắp xếp, lọc, trang trên đường dẫn.
 * @param queryParams  tham số trên đường dẫn
 * @returns            lần hỏi trang
 * @throws             422 tham số sai
 */
function readListQuery(queryParams: Record<string, string | undefined>): ListQuery {
  const listQuery = parseListQuery(queryParams, MEMBER_LIST_FIELDS);
  if (!listQuery) throw new ApiException(422, COMMON_MESSAGES.listQuery);
  return listQuery;
}

@ApiTags('members')
@Controller()
@RequireLogin()
export class MembersController {
  /** @param membersService  đọc thành viên, dựng file Excel, đổi vai trò */
  constructor(private readonly membersService: MembersService) {}

  /**
   * @returns  một trang thành viên
   * @throws   422 tham số trang sai
   */
  @Get(MEMBER_ENDPOINTS.list)
  @RequireTeam(canViewMembers, TEAM_PERMISSION_MESSAGES.viewMembers)
  @ApiOkResponse({ schema: openApiSchemaOf(TeamMembersResponseSchema) })
  list(@CurrentTeam() { team, access }: TeamContext, @Query() queryParams: Record<string, string | undefined>): Promise<TeamMembersResponse> {
    return this.membersService.findPage(team, access, readListQuery(queryParams));
  }

  /**
   * @returns  file .xlsx các dòng đang khớp
   * @throws   422 tham số sai, không có dòng nào khớp
   */
  @Get(MEMBER_ENDPOINTS.export)
  @RequireTeam(canViewMembers, TEAM_PERMISSION_MESSAGES.viewMembers)
  @ApiProduces(XLSX_CONTENT_TYPE)
  async export(
    @CurrentUser() user: User,
    @CurrentTeam() { team, access }: TeamContext,
    @Query() queryParams: Record<string, string | undefined>,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const exportFile = await this.membersService.exportMembers(team, access, readListQuery(queryParams), user.name);
    response.setHeader('Content-Type', XLSX_CONTENT_TYPE);
    response.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(exportFile.fileName)}`);
    return new StreamableFile(exportFile.content);
  }

  /** @throws  404 người đó không ở nhóm · 422 vai trò không có, đổi làm nhóm hết người quản lí */
  @Put(MEMBER_ENDPOINTS.role)
  @RequireTeam(canManageTeam, TEAM_PERMISSION_MESSAGES.manage)
  @HttpCode(204)
  @ApiNoContentResponse()
  async changeRole(
    @CurrentTeam() { team }: TeamContext,
    @Param('userId') userId: string,
    @Body(new ZodValidationPipe(ChangeRoleRequestSchema, MEMBERSHIP_MESSAGES[422])) roleInput: ChangeRoleRequest,
  ): Promise<void> {
    await this.membersService.changeRole(team.id, userId, roleInput.roleId);
  }
}
