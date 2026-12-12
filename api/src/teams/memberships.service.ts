/* Vào, ra nhóm (docs 08): lời mời, xin vào, xin rời, duyệt, rời nhóm, bỏ khỏi nhóm.
   Route trong nhóm đã qua TeamAccessGuard (là thành viên, có quyền); route của người chưa ở nhóm (tham gia, hủy việc chờ của mình) tự kiểm ở đây.
   Thông tin thành viên: tham gia thì ghi kèm (đủ trường bắt buộc); rời nhóm, bị bỏ, yêu cầu vào bị từ chối / hủy thì xóa.
   Rời nhóm, bị bỏ: việc đã giao chưa xong của người đó về Chờ duyệt (sendBackToPending của workflow.service.ts), báo người duyệt, người còn lại của việc (TaskNotices);
   tệp Drive của người đó ở nguồn, tổ hợp, việc, tin của nhóm thành Mất tệp (stopDriveOfLeaver, sau khi đã bỏ khỏi nhóm: rời bị chặn thì không đổi).
   Mời, xin vào / xin rời phải chờ duyệt, duyệt / từ chối yêu cầu vào: báo người liên quan (TeamNotices).
   Luật lấy từ shared (memberBlock, defaultJoinRoleId), không viết lại. */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  MEMBERSHIP_MESSAGES,
  MEMBER_BLOCK_MESSAGES,
  canApproveMembers,
  canManageTeam,
  defaultJoinRoleId,
  memberBlock,
  type InviteRequest,
  type JoinTeamResponse,
  type LeaveTeamResponse,
  type ListQuery,
  type MemberBlock,
  type MembershipRequest,
  type MyMembershipRequestsResponse,
  type SaveMemberInfoRequest,
  type TeamAccess,
  type TeamMembershipRequestsResponse,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { findListPage, sortByIds, type ListSource } from '../common/list-page';
import { PrismaService } from '../common/prisma.service';
import { FilesService, type UploadedFile } from '../files/files.service';
import { toVietnamTime } from '../common/vietnam-time';
import { Prisma } from '../generated/prisma/client';
import { TaskNotices } from '../notify/task-notices';
import { TeamNotices } from '../notify/team-notices';
import { sendBackToPending } from '../tasks/workflow.service';
import { MemberInfoService } from './member-info.service';
import { OwnerVoteService } from './owner-vote.service';
import { PUBLIC_TEAM_INCLUDE, toPublicTeam } from './teams.service';

/** Một kết nối database: PrismaService, hoặc transaction đang chạy. */
type Database = Prisma.TransactionClient;

/** Đọc việc chờ kèm người, người mời. */
const REQUEST_INCLUDE = {
  user: { select: { id: true, name: true, email: true } },
  invitedBy: { select: { id: true, name: true } },
} satisfies Prisma.MembershipRequestInclude;

type RequestRow = Prisma.MembershipRequestGetPayload<{ include: typeof REQUEST_INCLUDE }>;

/** Vai trò có quyền Quản lí nhóm, để đếm người quản lí. */
const MANAGER_ROLE_WHERE = { permissions: { has: 'manage' } } satisfies Prisma.RoleWhereInput;

@Injectable()
export class MembershipsService {
  /**
   * @param prisma             kết nối database
   * @param memberInfoService  ghi, xóa thông tin thành viên
   * @param filesService       xóa tệp không còn dùng, đánh dấu Mất tệp cho tệp Drive của người rời
   * @param taskNotices        báo việc về Chờ duyệt khi có người rời nhóm
   * @param teamNotices        báo lời mời, yêu cầu vào ra nhóm, kết quả duyệt, người rời làm tệp Drive thành Mất tệp
   * @param ownerVotes         người rời khi đang bầu chủ nhóm
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly memberInfoService: MemberInfoService,
    private readonly filesService: FilesService,
    private readonly taskNotices: TaskNotices,
    private readonly teamNotices: TeamNotices,
    private readonly ownerVotes: OwnerVoteService,
  ) {}

  /* ---------- Phía người dùng: Nhóm của tôi ---------- */

  /**
   * Lời mời gửi tới mình, nhóm mình đã xin vào đang chờ duyệt. Cũ trước.
   * @param userId  id của mình
   * @returns       hai danh sách
   */
  async findMyRequests(userId: string): Promise<MyMembershipRequestsResponse> {
    const requests = await this.prisma.membershipRequest.findMany({
      where: { userId, kind: { in: ['invite', 'join'] } },
      include: { team: { include: PUBLIC_TEAM_INCLUDE }, invitedBy: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const invites = await Promise.all(
      requests
        .filter((request) => request.kind === 'invite')
        .map(async (request) => ({
          team: toPublicTeam(request.team),
          invitedBy: request.invitedBy ?? { id: '', name: 'Người đã xóa tài khoản' },
          at: toVietnamTime(request.createdAt),
          needsReview: request.team.approveIn,
        })),
    );
    const joinRequests = requests
      .filter((request) => request.kind === 'join')
      .map((request) => ({ team: toPublicTeam(request.team), at: toVietnamTime(request.createdAt) }));
    return { invites, joinRequests };
  }

  /**
   * Nhận lời mời, hoặc tham gia nhóm công khai, kèm thông tin nhóm yêu cầu. Nhóm duyệt lúc vào thì gửi yêu cầu (kể cả có lời mời), không thì vào luôn.
   * @param teamId     nhóm muốn vào
   * @param userId     id của mình
   * @param infoInput  thông tin nhóm yêu cầu (gửi kèm yêu cầu chờ duyệt, hoặc lưu luôn khi vào)
   * @param uploads    tệp gửi kèm theo tên trường multipart (tệp tự điền mới)
   * @returns          joined / pending
   * @throws           404 nhóm không có, nhóm cá nhân, nhóm riêng tư mà không được mời · 409 đã ở nhóm, đã xin vào · 422 thông tin sai, tệp sai, thiếu trường bắt buộc
   */
  async join(teamId: string, userId: string, infoInput: SaveMemberInfoRequest, uploads: ReadonlyMap<string, UploadedFile>): Promise<JoinTeamResponse> {
    // Ghi cùng tệp tự điền mới trong một giao dịch, xong thì xóa tệp không còn dùng (như writeThenCleanFiles)
    const response = await this.memberInfoService.withAnswerFiles(infoInput, uploads, async (transaction, newFiles): Promise<{ status: 'joined' } | { status: 'pending'; requestId: string }> => {
      // Nhóm, việc chờ của mình ở nhóm đó
      const team = await transaction.team.findUnique({ where: { id: teamId }, include: { roles: { orderBy: { position: 'asc' } } } });
      if (!team || team.personal) throw new ApiException(404, MEMBERSHIP_MESSAGES.cannotJoin);
      if (await transaction.member.findUnique({ where: { teamId_userId: { teamId, userId } } })) throw new ApiException(409, MEMBERSHIP_MESSAGES.alreadyInTeam);
      const myRequest = await transaction.membershipRequest.findUnique({ where: { teamId_userId: { teamId, userId } } });
      if (myRequest?.kind === 'join') throw new ApiException(409, MEMBERSHIP_MESSAGES.joinPending);
      const invite = myRequest?.kind === 'invite' ? myRequest : null;
      if (!invite && team.visibility !== 'public') throw new ApiException(404, MEMBERSHIP_MESSAGES.cannotJoin);

      // Thông tin nhóm yêu cầu: kiểm, ghi (đi kèm yêu cầu chờ duyệt, hoặc của thành viên mới)
      await this.memberInfoService.writeAnswers(transaction, teamId, userId, infoInput, newFiles);

      // Phải chờ duyệt: lời mời đổi thành yêu cầu vào (giữ người mời, vai trò), hoặc tạo yêu cầu mới
      if (team.approveIn) {
        const requestId = invite?.id ?? `q-${randomUUID()}`;
        if (invite) await transaction.membershipRequest.update({ where: { id: invite.id }, data: { kind: 'join', createdAt: new Date() } });
        else await transaction.membershipRequest.create({ data: { id: requestId, teamId, userId, kind: 'join' } });
        return { status: 'pending', requestId };
      }

      // Vào luôn, vai trò người mời chọn (còn thì dùng), không thì vai trò mặc định
      if (invite) await transaction.membershipRequest.delete({ where: { id: invite.id } });
      await transaction.member.create({ data: { teamId, userId, roleId: invite?.roleId ?? defaultJoinRoleId(team.roles) } });
      return { status: 'joined' };
    });
    await this.filesService.removeUnused();
    if (response.status === 'pending') this.teamNotices.requested(response.requestId);
    return { status: response.status };
  }

  /**
   * Bỏ việc chờ của mình ở một nhóm: từ chối lời mời, hủy yêu cầu vào, hủy yêu cầu rời.
   * @param teamId  id nhóm
   * @param userId  id của mình
   * @throws        404 không có việc chờ nào
   */
  async withdrawMyRequest(teamId: string, userId: string): Promise<void> {
    await this.writeThenCleanFiles(async (transaction) => {
      const request = await transaction.membershipRequest.findUnique({ where: { teamId_userId: { teamId, userId } } });
      if (!request) throw new ApiException(404, MEMBERSHIP_MESSAGES.requestGone);
      await transaction.membershipRequest.delete({ where: { id: request.id } });
      // Hủy yêu cầu vào: bỏ thông tin đã gửi kèm
      if (request.kind === 'join') await this.memberInfoService.deleteAnswers(transaction, teamId, userId);
    });
  }

  /**
   * Rời nhóm (guard đã kiểm là thành viên). Nhóm duyệt lúc ra thì gửi yêu cầu; không thì rời luôn, việc đã giao chưa xong của mình về Chờ duyệt.
   * @param teamId  id nhóm
   * @param userId  id của mình
   * @param access  quyền của mình ở nhóm
   * @returns       left / pending
   * @throws        422 chủ nhóm, người quản lí cuối cùng · 409 đã gửi yêu cầu rời
   */
  async leave(teamId: string, userId: string, access: TeamAccess): Promise<LeaveTeamResponse> {
    const response = await this.writeThenCleanFiles(async (transaction): Promise<{ status: 'pending'; requestId: string } | { status: 'left'; sentBackIds: number[] }> => {
      const block = memberBlock({ isOwner: access.isOwner, isManager: canManageTeam(access) }, await this.managerCount(transaction, teamId));
      if (block) throw new ApiException(422, MEMBER_BLOCK_MESSAGES.leave[block]);
      const team = await transaction.team.findUniqueOrThrow({ where: { id: teamId } });
      if (team.approveOut) {
        if (await transaction.membershipRequest.findUnique({ where: { teamId_userId: { teamId, userId } } })) throw new ApiException(409, MEMBERSHIP_MESSAGES.leavePending);
        const requestId = `q-${randomUUID()}`;
        await transaction.membershipRequest.create({ data: { id: requestId, teamId, userId, kind: 'leave' } });
        return { status: 'pending', requestId };
      }
      await transaction.member.delete({ where: { teamId_userId: { teamId, userId } } });
      await this.memberInfoService.deleteAnswers(transaction, teamId, userId);
      return { status: 'left', sentBackIds: await sendBackToPending(transaction, teamId, userId) };
    });
    if (response.status === 'left') {
      this.taskNotices.sentBack(teamId, response.sentBackIds, userId, userId);
      await this.afterLeft(teamId, userId, []);
    } else this.teamNotices.requested(response.requestId);
    return { status: response.status };
  }

  /* ---------- Phía nhóm: khung Chờ xử lí, mời, duyệt, bỏ khỏi nhóm ---------- */

  /**
   * Một trang của khung Chờ xử lí: người duyệt thấy hết; người khác thấy lời mời mình gửi. Cũ trước.
   * @param teamId     id nhóm
   * @param userId     id của mình
   * @param access     quyền của mình ở nhóm
   * @param listQuery  trang, số dòng (không tìm, lọc, sắp xếp)
   * @returns          theo TeamMembershipRequestsResponseSchema
   */
  async findTeamRequests(teamId: string, userId: string, access: TeamAccess, listQuery: ListQuery): Promise<TeamMembershipRequestsResponse> {
    const where = canApproveMembers(access) ? Prisma.sql`q."teamId" = ${teamId}` : Prisma.sql`q."teamId" = ${teamId} AND q.kind = 'invite' AND q."invitedById" = ${userId}`;
    const source: ListSource = { from: Prisma.sql`"MembershipRequest" q`, where, id: Prisma.sql`q.id`, fields: [], tieBreak: Prisma.sql`q."createdAt", q.id` };
    const { ids, ...pageMeta } = await findListPage<string>(this.prisma, source, listQuery);
    const [rows, managerCount] = await Promise.all([
      this.prisma.membershipRequest.findMany({ where: { id: { in: ids } }, include: REQUEST_INCLUDE }),
      this.managerCount(this.prisma, teamId),
    ]);
    const requests = sortByIds(ids, rows, (request) => request.id);
    return {
      requests: await Promise.all(
        requests.map(async (request) => this.toMembershipRequest(request, request.kind === 'leave' ? await this.blockOf(this.prisma, teamId, request.userId, managerCount) : null)),
      ),
      ...pageMeta,
    };
  }

  /**
   * Mời một người bằng email tài khoản (guard đã kiểm quyền mời). Vai trò chỉ người có quyền Quản lí nhóm chọn được.
   * @param teamId       id nhóm
   * @param userId       người mời
   * @param access       quyền của người mời
   * @param inviteInput  email (đã kiểm dạng), vai trò
   * @returns            lời mời vừa tạo
   * @throws             422 chưa có tài khoản, vai trò không có · 409 đã ở nhóm, đã được mời, đang xin vào
   */
  async invite(teamId: string, userId: string, access: TeamAccess, inviteInput: InviteRequest): Promise<MembershipRequest> {
    // Người được mời: có tài khoản, chưa ở nhóm, chưa có việc chờ ở nhóm
    const invitee = await this.prisma.user.findUnique({ where: { email: inviteInput.email.trim().toLowerCase() } });
    if (!invitee) throw new ApiException(422, MEMBERSHIP_MESSAGES.noAccount);
    if (await this.prisma.member.findUnique({ where: { teamId_userId: { teamId, userId: invitee.id } } })) throw new ApiException(409, MEMBERSHIP_MESSAGES.alreadyMember(invitee.name));
    const pending = await this.prisma.membershipRequest.findUnique({ where: { teamId_userId: { teamId, userId: invitee.id } } });
    if (pending) throw new ApiException(409, pending.kind === 'invite' ? MEMBERSHIP_MESSAGES.alreadyInvited(invitee.name) : MEMBERSHIP_MESSAGES.alreadyRequested(invitee.name));

    // Vai trò người mời chọn: chỉ khi có quyền Quản lí nhóm, phải là vai trò của nhóm
    const roleId = canManageTeam(access) ? inviteInput.roleId : undefined;
    if (roleId && !(await this.prisma.role.findFirst({ where: { id: roleId, teamId } }))) throw new ApiException(422, MEMBERSHIP_MESSAGES.roleNotFound);

    const created = await this.prisma.membershipRequest.create({
      data: { id: `q-${randomUUID()}`, teamId, userId: invitee.id, kind: 'invite', invitedById: userId, roleId: roleId ?? null },
      include: REQUEST_INCLUDE,
    });
    this.teamNotices.invited(created.id);
    return this.toMembershipRequest(created, null);
  }

  /**
   * Duyệt yêu cầu vào / rời (guard đã kiểm quyền duyệt). Vào: thêm vào nhóm với vai trò đã chọn hoặc mặc định. Rời: bỏ khỏi nhóm, việc đã giao chưa xong của người đó về Chờ duyệt.
   * @param teamId     id nhóm
   * @param requestId  id yêu cầu
   * @param userId     người duyệt
   * @throws           404 yêu cầu không còn (hoặc là lời mời) · 422 người xin rời là chủ nhóm / người quản lí cuối cùng
   */
  async approve(teamId: string, requestId: string, userId: string): Promise<void> {
    const decided = await this.writeThenCleanFiles(async (transaction): Promise<{ joinerId: string } | { leaverId: string; sentBackIds: number[] }> => {
      const request = await transaction.membershipRequest.findFirst({ where: { id: requestId, teamId, kind: { in: ['join', 'leave'] } }, include: REQUEST_INCLUDE });
      if (!request) throw new ApiException(404, MEMBERSHIP_MESSAGES.requestGone);
      await transaction.membershipRequest.delete({ where: { id: request.id } });

      if (request.kind === 'join') {
        const roles = await transaction.role.findMany({ where: { teamId }, orderBy: { position: 'asc' } });
        await transaction.member.create({ data: { teamId, userId: request.userId, roleId: request.roleId ?? defaultJoinRoleId(roles) } });
        return { joinerId: request.userId };
      }
      const block = await this.blockOf(transaction, teamId, request.userId, await this.managerCount(transaction, teamId));
      if (block) throw new ApiException(422, MEMBER_BLOCK_MESSAGES.approveLeave[block](request.user.name));
      await transaction.member.delete({ where: { teamId_userId: { teamId, userId: request.userId } } });
      await this.memberInfoService.deleteAnswers(transaction, teamId, request.userId);
      return { leaverId: request.userId, sentBackIds: await sendBackToPending(transaction, teamId, request.userId) };
    });
    if ('joinerId' in decided) {
      this.teamNotices.decided(teamId, decided.joinerId, userId, 'approved');
      return;
    }
    this.taskNotices.sentBack(teamId, decided.sentBackIds, decided.leaverId, userId);
    await this.afterLeft(teamId, decided.leaverId, [userId]);
  }

  /**
   * Từ chối yêu cầu vào / rời, hủy lời mời. Người duyệt làm được mọi việc chờ; người khác chỉ hủy được lời mời mình gửi.
   * @param teamId     id nhóm
   * @param requestId  id việc chờ
   * @param userId     người bấm
   * @param access     quyền của người bấm
   * @throws           404 không còn · 403 không phải lời mời của mình
   */
  async dismiss(teamId: string, requestId: string, userId: string, access: TeamAccess): Promise<void> {
    const request = await this.prisma.membershipRequest.findFirst({ where: { id: requestId, teamId } });
    if (!request) throw new ApiException(404, MEMBERSHIP_MESSAGES.requestGone);
    if (!canApproveMembers(access) && !(request.kind === 'invite' && request.invitedById === userId)) throw new ApiException(403, MEMBERSHIP_MESSAGES.onlyOwnInvites);
    await this.writeThenCleanFiles(async (transaction) => {
      await transaction.membershipRequest.delete({ where: { id: request.id } });
      // Từ chối yêu cầu vào: bỏ thông tin người đó đã gửi kèm
      if (request.kind === 'join') await this.memberInfoService.deleteAnswers(transaction, teamId, request.userId);
    });
    if (request.kind === 'join') this.teamNotices.decided(teamId, request.userId, userId, 'rejected');
  }

  /**
   * Bỏ một người khỏi nhóm (guard đã kiểm quyền Quản lí nhóm); bỏ luôn yêu cầu rời của người đó nếu có; việc đã giao chưa xong của người đó về Chờ duyệt.
   * @param teamId  id nhóm
   * @param userId   người bị bỏ
   * @param actorId  người bỏ
   * @throws         404 người đó không ở nhóm · 422 chủ nhóm, người quản lí cuối cùng
   */
  async removeMember(teamId: string, userId: string, actorId: string): Promise<void> {
    const sentBackIds = await this.writeThenCleanFiles(async (transaction) => {
      if (!(await transaction.member.findUnique({ where: { teamId_userId: { teamId, userId } } }))) throw new ApiException(404, MEMBERSHIP_MESSAGES.notMember);
      const block = await this.blockOf(transaction, teamId, userId, await this.managerCount(transaction, teamId));
      if (block) throw new ApiException(422, MEMBER_BLOCK_MESSAGES.remove[block]);
      await transaction.membershipRequest.deleteMany({ where: { teamId, userId } });
      await transaction.member.delete({ where: { teamId_userId: { teamId, userId } } });
      await this.memberInfoService.deleteAnswers(transaction, teamId, userId);
      return sendBackToPending(transaction, teamId, userId);
    });
    this.taskNotices.sentBack(teamId, sentBackIds, userId, actorId);
    await this.afterLeft(teamId, userId, [actorId]);
  }

  /* ---------- Phần dùng chung ---------- */

  /**
   * Sau khi một người đã ra khỏi nhóm (tự rời, được duyệt rời, bị bỏ): tệp Drive của người đó thành Mất tệp, có tệp thì báo thành viên còn lại;
   * đang bầu chủ nhóm thì bỏ phiếu của / cho người đó, mọi người còn lại đã bầu thì chốt.
   * @param teamId     nhóm
   * @param userId     người ra
   * @param exceptIds  không báo (người bỏ, người duyệt)
   */
  private async afterLeft(teamId: string, userId: string, exceptIds: readonly string[]): Promise<void> {
    const lostFileCount = await this.filesService.stopDriveOfLeaver(teamId, userId);
    if (lostFileCount) {
      const leaver = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true } });
      this.teamNotices.changed(teamId, { kind: 'left', name: leaver.name, lostFileCount }, exceptIds);
    }
    await this.ownerVotes.memberLeft(teamId, userId);
  }

  /**
   * Ghi trong một transaction rồi xóa tệp không còn dùng (tệp tự điền của thông tin vừa bị xóa / thay: rời nhóm, bị bỏ, yêu cầu vào bị từ chối…).
   * @param write  phần ghi
   * @returns      giá trị write trả về
   */
  private async writeThenCleanFiles<Result>(write: (transaction: Database) => Promise<Result>): Promise<Result> {
    const result = await this.prisma.$transaction(write);
    await this.filesService.removeUnused();
    return result;
  }

  /**
   * Việc chờ theo hợp đồng.
   * @param request     dòng việc chờ kèm người, người mời
   * @param leaveBlock  lí do không duyệt rời được (yêu cầu rời); còn lại null
   * @returns           theo MembershipRequestSchema
   */
  private toMembershipRequest(request: RequestRow, leaveBlock: MemberBlock | null): MembershipRequest {
    return { id: request.id, kind: request.kind, user: request.user, invitedBy: request.invitedBy, at: toVietnamTime(request.createdAt), leaveBlock };
  }

  /**
   * Số thành viên có quyền Quản lí nhóm.
   * @param database  kết nối (hoặc transaction)
   * @param teamId    id nhóm
   * @returns         số người
   */
  private managerCount(database: Database, teamId: string): Promise<number> {
    return database.member.count({ where: { teamId, role: MANAGER_ROLE_WHERE } });
  }

  /**
   * Một thành viên có rời / bị bỏ được không.
   * @param database      kết nối (hoặc transaction)
   * @param teamId        id nhóm
   * @param userId        thành viên
   * @param managerCount  số người quản lí của nhóm
   * @returns             lí do chặn, null = được
   */
  private async blockOf(database: Database, teamId: string, userId: string, managerCount: number): Promise<MemberBlock | null> {
    const member = await database.member.findUniqueOrThrow({ where: { teamId_userId: { teamId, userId } }, include: { team: true, role: true } });
    return memberBlock({ isOwner: member.team.ownerId === userId, isManager: member.role.permissions.includes('manage') }, managerCount);
  }
}
