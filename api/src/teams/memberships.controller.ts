/* Nhóm API memberships: vào, ra nhóm (lời mời, xin vào, xin rời, duyệt, rời nhóm, bỏ khỏi nhóm). */
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  InviteRequestSchema,
  JoinTeamRequestSchema,
  JoinTeamResponseSchema,
  LeaveTeamResponseSchema,
  MEMBERSHIP_ENDPOINTS,
  MEMBERSHIP_MESSAGES,
  MembershipRequestSchema,
  MyMembershipRequestsResponseSchema,
  TEAM_PERMISSION_MESSAGES,
  TeamMembershipRequestsResponseSchema,
  canApproveMembers,
  canInvite,
  canManageTeam,
  canMembersTab,
  type InviteRequest,
  type JoinTeamResponse,
  type LeaveTeamResponse,
  type MembershipRequest,
  type MyMembershipRequestsResponse,
  type TeamMembershipRequestsResponse,
} from '@qlcv/shared';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { readListQuery } from '../common/list-page';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { MulterFile } from '../common/multipart-form';
import type { User } from '../generated/prisma/client';
import { memberInfoFilesInterceptor, readMemberInfoForm } from './member-info-form';
import { MembershipsService } from './memberships.service';
import { CurrentTeam, RequireTeam, type TeamContext } from './team-access.guard';

@ApiTags('memberships')
@Controller()
@RequireLogin()
export class MembershipsController {
  /** @param membershipsService  đọc, ghi việc chờ, thành viên */
  constructor(private readonly membershipsService: MembershipsService) {}

  /** @returns lời mời gửi tới mình, nhóm mình đã xin vào */
  @Get(MEMBERSHIP_ENDPOINTS.mine)
  @ApiOkResponse({ schema: openApiSchemaOf(MyMembershipRequestsResponseSchema) })
  myRequests(@CurrentUser() user: User): Promise<MyMembershipRequestsResponse> {
    return this.membershipsService.findMyRequests(user.id);
  }

  /**
   * Multipart như lưu thông tin (nhóm không yêu cầu gì thì không cần gửi phần chữ).
   * @returns vào luôn / chờ duyệt · 404 nhóm riêng tư không được mời · 409 đã ở nhóm, đã xin vào · 422 thông tin sai, tệp sai, thiếu trường bắt buộc
   */
  @Post(MEMBERSHIP_ENDPOINTS.join)
  @HttpCode(200)
  @UseInterceptors(memberInfoFilesInterceptor)
  @ApiOkResponse({ schema: openApiSchemaOf(JoinTeamResponseSchema) })
  join(
    @CurrentUser() user: User,
    @Param('teamId') teamId: string,
    @Body() body: Record<string, unknown> | undefined,
    @UploadedFiles() files: MulterFile[] | undefined,
  ): Promise<JoinTeamResponse> {
    const { input, uploads } = readMemberInfoForm(body, files, JoinTeamRequestSchema, MEMBERSHIP_MESSAGES[422]);
    return this.membershipsService.join(teamId, user.id, input, uploads);
  }

  /** Từ chối lời mời, hủy yêu cầu vào / rời của mình · 404 không có việc chờ */
  @Delete(MEMBERSHIP_ENDPOINTS.myRequest)
  @HttpCode(204)
  @ApiNoContentResponse()
  async withdrawMyRequest(@CurrentUser() user: User, @Param('teamId') teamId: string): Promise<void> {
    await this.membershipsService.withdrawMyRequest(teamId, user.id);
  }

  /** @returns đã rời / chờ duyệt · 404 · 409 đã gửi yêu cầu rời · 422 chủ nhóm, người quản lí cuối cùng */
  @Post(MEMBERSHIP_ENDPOINTS.leave)
  @RequireTeam()
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(LeaveTeamResponseSchema) })
  leave(@CurrentUser() user: User, @CurrentTeam() { team, access }: TeamContext): Promise<LeaveTeamResponse> {
    return this.membershipsService.leave(team.id, user.id, access);
  }

  /** @returns một trang của khung Chờ xử lí · 422 tham số trang sai · 403 không xem thẻ Thành viên được · 404 */
  @Get(MEMBERSHIP_ENDPOINTS.requests)
  @RequireTeam(canMembersTab, TEAM_PERMISSION_MESSAGES.membersTab)
  @ApiOkResponse({ schema: openApiSchemaOf(TeamMembershipRequestsResponseSchema) })
  teamRequests(
    @CurrentUser() user: User,
    @CurrentTeam() { team, access }: TeamContext,
    @Query() queryParams: Record<string, string | undefined>,
  ): Promise<TeamMembershipRequestsResponse> {
    // Khung Chờ xử lí không tìm, lọc, sắp xếp: không có cột nào
    return this.membershipsService.findTeamRequests(team.id, user.id, access, readListQuery(queryParams, []));
  }

  /** @returns lời mời vừa tạo · 403 · 404 · 409 đã ở nhóm, đã được mời, đang xin vào · 422 email sai, chưa có tài khoản, vai trò không có */
  @Post(MEMBERSHIP_ENDPOINTS.invites)
  @RequireTeam(canInvite, TEAM_PERMISSION_MESSAGES.invite)
  @ApiCreatedResponse({ schema: openApiSchemaOf(MembershipRequestSchema) })
  invite(
    @CurrentUser() user: User,
    @CurrentTeam() { team, access }: TeamContext,
    @Body(new ZodValidationPipe(InviteRequestSchema, MEMBERSHIP_MESSAGES[422])) inviteInput: InviteRequest,
  ): Promise<MembershipRequest> {
    return this.membershipsService.invite(team.id, user.id, access, inviteInput);
  }

  /** Duyệt yêu cầu vào / rời · 403 · 404 không còn · 422 người xin rời là chủ nhóm / người quản lí cuối cùng */
  @Post(MEMBERSHIP_ENDPOINTS.approve)
  @RequireTeam(canApproveMembers, TEAM_PERMISSION_MESSAGES.approveMembers)
  @HttpCode(204)
  @ApiNoContentResponse()
  async approve(@CurrentUser() user: User, @CurrentTeam() { team }: TeamContext, @Param('requestId') requestId: string): Promise<void> {
    await this.membershipsService.approve(team.id, requestId, user.id);
  }

  /** Từ chối yêu cầu, hủy lời mời · 403 không phải lời mời của mình · 404 */
  @Delete(MEMBERSHIP_ENDPOINTS.request)
  @RequireTeam()
  @HttpCode(204)
  @ApiNoContentResponse()
  async dismiss(@CurrentUser() user: User, @CurrentTeam() { team, access }: TeamContext, @Param('requestId') requestId: string): Promise<void> {
    await this.membershipsService.dismiss(team.id, requestId, user.id, access);
  }

  /** Bỏ một người khỏi nhóm · 403 thiếu quyền Quản lí nhóm · 404 · 422 chủ nhóm, người quản lí cuối cùng */
  @Delete(MEMBERSHIP_ENDPOINTS.member)
  @RequireTeam(canManageTeam, TEAM_PERMISSION_MESSAGES.manage)
  @HttpCode(204)
  @ApiNoContentResponse()
  async removeMember(@CurrentUser() user: User, @CurrentTeam() { team }: TeamContext, @Param('userId') userId: string): Promise<void> {
    await this.membershipsService.removeMember(team.id, userId, user.id);
  }
}
