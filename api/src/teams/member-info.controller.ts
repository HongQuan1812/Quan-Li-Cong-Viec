/* Nhóm API member-info: điền thông tin của mình cho nhóm (multipart, tệp tự điền gửi cùng lúc lưu), xem thông tin một thành viên. */
import { Body, Controller, Get, Param, Put, Query, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  MEMBER_INFO_ENDPOINTS,
  MEMBER_INFO_MESSAGES,
  MemberInfoSheetSchema,
  SaveMemberInfoRequestSchema,
  type MemberInfoSheet,
} from '@qlcv/shared';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { openApiSchemaOf } from '../common/swagger';
import type { MulterFile } from '../common/multipart-form';
import type { User } from '../generated/prisma/client';
import { memberInfoFilesInterceptor, readMemberInfoForm } from './member-info-form';
import { MemberInfoService } from './member-info.service';
import { CurrentTeam, RequireTeam, type TeamContext } from './team-access.guard';

@ApiTags('member-info')
@Controller()
@RequireLogin()
export class MemberInfoController {
  /** @param memberInfoService  đọc, ghi thông tin thành viên */
  constructor(private readonly memberInfoService: MemberInfoService) {}

  /** @returns thông tin của mình cho nhóm, kèm gợi ý · 404 nhóm riêng tư mình không ở, không được mời */
  @Get(MEMBER_INFO_ENDPOINTS.mine)
  @ApiOkResponse({ schema: openApiSchemaOf(MemberInfoSheetSchema) })
  mySheet(@CurrentUser() user: User, @Param('teamId') teamId: string): Promise<MemberInfoSheet> {
    return this.memberInfoService.findMySheet(teamId, user);
  }

  /** @returns thông tin sau khi lưu · 404 không ở nhóm · 422 giá trị sai, tệp sai định dạng, quá cỡ, thiếu trường bắt buộc */
  @Put(MEMBER_INFO_ENDPOINTS.mine)
  @RequireTeam()
  @UseInterceptors(memberInfoFilesInterceptor)
  @ApiOkResponse({ schema: openApiSchemaOf(MemberInfoSheetSchema) })
  saveMine(
    @CurrentUser() user: User,
    @CurrentTeam() { team }: TeamContext,
    @Body() body: Record<string, unknown> | undefined,
    @UploadedFiles() files: MulterFile[] | undefined,
  ): Promise<MemberInfoSheet> {
    const { input, uploads } = readMemberInfoForm(body, files, SaveMemberInfoRequestSchema, MEMBER_INFO_MESSAGES[422]);
    return this.memberInfoService.saveMine(team.id, user, input, uploads);
  }

  /** @returns thông tin một thành viên / người xin vào · 403 thiếu quyền · 404 người đó không ở nhóm */
  @Get(MEMBER_INFO_ENDPOINTS.member)
  @RequireTeam()
  @ApiOkResponse({ schema: openApiSchemaOf(MemberInfoSheetSchema) })
  memberSheet(
    @CurrentUser() user: User,
    @CurrentTeam() { team, access }: TeamContext,
    @Param('userId') userId: string,
    @Query('showCccd') showCccd?: string,
  ): Promise<MemberInfoSheet> {
    return this.memberInfoService.findMemberSheet(team, access, user.id, userId, showCccd === 'true');
  }
}
