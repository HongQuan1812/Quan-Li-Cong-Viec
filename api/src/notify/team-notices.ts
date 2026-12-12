/* Tin "Lời mời và yêu cầu nhóm" (docs 12, mục Gửi tin): mời vào nhóm → người được mời · xin vào, xin rời phải chờ duyệt → người duyệt được của nhóm ·
   yêu cầu vào được duyệt / bị từ chối → người xin. Không báo cho chính người làm thao tác.
   Tin "Thay đổi trong nhóm": tài khoản bị xóa, người rời làm tệp Drive thành Mất tệp, chốt bầu chủ nhóm → mọi thành viên của nhóm.
   Tin gắn với lời mời / yêu cầu (requestId): lúc gửi còn chờ mới gửi, xử lí xong thì xóa theo; tin đã vào nhóm gắn với nhóm (còn ở nhóm). */
import { Injectable } from '@nestjs/common';
import type { TeamChange, TeamNoticeKind } from '@qlcv/shared';
import { PrismaService } from '../common/prisma.service';
import { MEMBER_APPROVER_ROLE_WHERE, NotificationsService, type Notice } from './notifications.service';

/** Tên khi người gây ra sự việc đã xóa tài khoản. */
const UNKNOWN_NAME = 'Một người';

@Injectable()
export class TeamNotices {
  /**
   * @param prisma         đọc lời mời / yêu cầu, tên nhóm, người duyệt của nhóm
   * @param notifications  ghi, gửi tin
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Mời vào nhóm: báo người được mời.
   * @param requestId  lời mời vừa tạo
   */
  invited(requestId: string): void {
    this.notifications.notify('mời vào nhóm', async () => {
      const request = await this.prisma.membershipRequest.findUnique({ where: { id: requestId }, include: { team: true, invitedBy: { select: { name: true } } } });
      if (!request || request.kind !== 'invite') return [];
      return [this.noticeOf(request.userId, 'invited', request.team, request.invitedBy?.name, { requestId })];
    });
  }

  /**
   * Xin vào / xin rời phải chờ duyệt: báo mọi người duyệt được của nhóm, trừ người xin.
   * @param requestId  yêu cầu vừa tạo (hoặc lời mời vừa đổi thành yêu cầu vào)
   */
  requested(requestId: string): void {
    this.notifications.notify('xin vào ra nhóm', async () => {
      const request = await this.prisma.membershipRequest.findUnique({ where: { id: requestId }, include: { team: true, user: { select: { name: true } } } });
      if (!request || request.kind === 'invite') return [];
      const approvers = await this.prisma.member.findMany({ where: { teamId: request.teamId, userId: { not: request.userId }, role: MEMBER_APPROVER_ROLE_WHERE }, select: { userId: true } });
      const kind: TeamNoticeKind = request.kind === 'join' ? 'joinRequest' : 'leaveRequest';
      return approvers.map((approver) => this.noticeOf(approver.userId, kind, request.team, request.user.name, { requestId }));
    });
  }

  /**
   * Yêu cầu vào được duyệt / bị từ chối: báo người xin (đã vào: tin gắn với nhóm; bị từ chối: không gắn gì, nhóm vẫn hiện tên).
   * @param teamId   nhóm
   * @param userId   người xin
   * @param actorId  người duyệt / từ chối
   * @param kind     approved / rejected
   */
  decided(teamId: string, userId: string, actorId: string, kind: Extract<TeamNoticeKind, 'approved' | 'rejected'>): void {
    if (userId === actorId) return;
    this.notifications.notify('duyệt vào nhóm', async () => {
      const [team, actor] = await Promise.all([
        this.prisma.team.findUnique({ where: { id: teamId } }),
        this.prisma.user.findUnique({ where: { id: actorId }, select: { name: true } }),
      ]);
      if (!team) return [];
      return [this.noticeOf(userId, kind, team, actor?.name, kind === 'approved' ? { teamId } : undefined)];
    });
  }

  /**
   * Thay đổi trong nhóm: báo mọi thành viên của nhóm (tin gắn với nhóm: lúc gửi còn ở nhóm).
   * @param teamId      nhóm
   * @param change      thay đổi
   * @param exceptIds   không báo (người làm thao tác)
   */
  changed(teamId: string, change: TeamChange, exceptIds: readonly string[] = []): void {
    this.notifications.notify('thay đổi trong nhóm', async () => {
      const team = await this.prisma.team.findUnique({ where: { id: teamId }, include: { members: { where: { userId: { notIn: [...exceptIds] } }, select: { userId: true } } } });
      if (!team) return [];
      return team.members.map((member): Notice => ({ userId: member.userId, event: { type: 'teamChange', teamId, teamName: team.name, change }, about: { teamId } }));
    });
  }

  /**
   * Một tin về nhóm.
   * @param userId  người nhận
   * @param kind    sự việc
   * @param team    nhóm
   * @param byName  tên người gây ra sự việc; đã xóa tài khoản: undefined
   * @param about   gắn với gì để lúc gửi kiểm lại
   * @returns       tin
   */
  private noticeOf(userId: string, kind: TeamNoticeKind, team: { id: string; name: string }, byName: string | undefined, about: Notice['about']): Notice {
    return { userId, event: { type: 'team', kind, teamId: team.id, teamName: team.name, byName: byName ?? UNKNOWN_NAME }, about };
  }
}
