/* Khung Công việc theo thành viên ở thẻ Thành viên: số liệu, Xuất Excel (quyền Xem thành viên hoặc Quản lí nhóm). */
import { Controller, Get, Query, Res, StreamableFile } from '@nestjs/common';
import { ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  MEMBER_WORK_ENDPOINTS,
  MEMBER_WORK_MESSAGES,
  MemberWorkResponseSchema,
  TEAM_PERMISSION_MESSAGES,
  canViewMembers,
  parseMemberWorkQuery,
  type MemberWorkQuery,
  type MemberWorkResponse,
} from '@qlcv/shared';
import type { Response } from 'express';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { ApiException } from '../common/api-exception';
import { openApiSchemaOf } from '../common/swagger';
import type { User } from '../generated/prisma/client';
import { MemberWorkService } from './member-work.service';
import { XLSX_CONTENT_TYPE } from './members.controller';
import { CurrentTeam, RequireTeam, type TeamContext } from './team-access.guard';

/**
 * Đọc các lựa chọn từ tham số GET.
 * @param queryParams  tham số
 * @returns            các lựa chọn
 * @throws             422 tham số sai
 */
function readMemberWorkQuery(queryParams: Record<string, string | undefined>): MemberWorkQuery {
  const query = parseMemberWorkQuery(queryParams);
  if (!query) throw new ApiException(422, MEMBER_WORK_MESSAGES.badQuery);
  return query;
}

@ApiTags('members')
@Controller()
@RequireLogin()
export class MemberWorkController {
  /** @param memberWorkService  đếm việc, dựng file Excel */
  constructor(private readonly memberWorkService: MemberWorkService) {}

  /** @throws  422 tham số sai */
  @Get(MEMBER_WORK_ENDPOINTS.table)
  @RequireTeam(canViewMembers, TEAM_PERMISSION_MESSAGES.viewMembers)
  @ApiOkResponse({ schema: openApiSchemaOf(MemberWorkResponseSchema) })
  table(@CurrentTeam() { team }: TeamContext, @Query() queryParams: Record<string, string | undefined>): Promise<MemberWorkResponse> {
    return this.memberWorkService.table(team.id, readMemberWorkQuery(queryParams));
  }

  /** @throws  422 tham số sai, chưa chọn việc nào */
  @Get(MEMBER_WORK_ENDPOINTS.export)
  @RequireTeam(canViewMembers, TEAM_PERMISSION_MESSAGES.viewMembers)
  @ApiProduces(XLSX_CONTENT_TYPE)
  async export(
    @CurrentUser() user: User,
    @CurrentTeam() { team }: TeamContext,
    @Query() queryParams: Record<string, string | undefined>,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const exportFile = await this.memberWorkService.export(team, readMemberWorkQuery(queryParams), user.name);
    response.setHeader('Content-Type', XLSX_CONTENT_TYPE);
    response.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(exportFile.fileName)}`);
    return new StreamableFile(exportFile.content);
  }
}
