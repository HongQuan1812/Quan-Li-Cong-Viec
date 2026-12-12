/* Bầu chủ nhóm (docs 08): chủ nhóm bị xóa tài khoản thì nhóm còn từ 2 người mở bầu 1 ngày (Team.ownerId trống, ownerVoteEndsAt).
   Mỗi thành viên một phiếu, không đổi; chốt khi mọi thành viên đã bầu hoặc hết hạn (kiểm mỗi 10 phút): nhiều phiếu nhất làm chủ nhóm,
   hòa thì bốc ngẫu nhiên (ownerVoteWinner của shared). Chốt xong báo mọi thành viên (TeamNotices). */
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { OWNER_VOTE_HOURS, TEAM_MESSAGES, ownerVoteWinner } from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import { TeamNotices } from '../notify/team-notices';

/** Kiểm nhóm hết hạn bầu mỗi 10 phút (cùng nhịp nhắc hạn, docs 12). */
const EXPIRY_CHECK_MS = 10 * 60_000;

@Injectable()
export class OwnerVoteService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OwnerVoteService.name);
  /** Bộ hẹn giờ kiểm hết hạn. */
  private checkTimer: NodeJS.Timeout | null = null;

  /**
   * @param prisma       đọc, ghi phiếu, chủ nhóm
   * @param teamNotices  báo chủ nhóm mới
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly teamNotices: TeamNotices,
  ) {}

  /** Bật backend: kiểm hết hạn ngay (bầu hết hạn lúc máy chủ tắt) rồi mỗi 10 phút. */
  onModuleInit(): void {
    void this.settleExpired();
    this.checkTimer = setInterval(() => void this.settleExpired(), EXPIRY_CHECK_MS);
  }

  /** Tắt backend: dừng kiểm. */
  onModuleDestroy(): void {
    if (this.checkTimer) clearInterval(this.checkTimer);
  }

  /**
   * Mở bầu chủ nhóm (gọi trong transaction xóa tài khoản của chủ nhóm).
   * @param transaction  transaction
   * @param teamId       nhóm
   * @param now          lúc mở
   * @returns            giờ hết hạn
   */
  async open(transaction: Prisma.TransactionClient, teamId: string, now: Date): Promise<Date> {
    const endsAt = new Date(now.getTime() + OWNER_VOTE_HOURS * 60 * 60_000);
    await transaction.teamOwnerVote.deleteMany({ where: { teamId } });
    await transaction.team.update({ where: { id: teamId }, data: { ownerId: null, ownerVoteEndsAt: endsAt } });
    return endsAt;
  }

  /**
   * Bầu một người (route trong nhóm: người bầu là thành viên). Mọi thành viên đã bầu thì chốt luôn.
   * @param teamId       nhóm
   * @param voterId      người bầu
   * @param candidateId  người được bầu
   * @returns            tên người được bầu
   * @throws             404 nhóm không đang bầu · 409 đã bầu · 422 người được bầu không ở nhóm
   */
  async vote(teamId: string, voterId: string, candidateId: string): Promise<string> {
    const candidateName = await this.prisma.$transaction(async (transaction) => {
      const team = await transaction.team.findUniqueOrThrow({ where: { id: teamId }, select: { ownerVoteEndsAt: true } });
      if (!team.ownerVoteEndsAt) throw new ApiException(404, TEAM_MESSAGES.voteClosed);
      const candidate = await transaction.member.findUnique({ where: { teamId_userId: { teamId, userId: candidateId } }, select: { user: { select: { name: true } } } });
      if (!candidate) throw new ApiException(422, TEAM_MESSAGES.voteNotMember);
      if (await transaction.teamOwnerVote.findUnique({ where: { teamId_voterId: { teamId, voterId } } })) throw new ApiException(409, TEAM_MESSAGES.alreadyVoted);
      await transaction.teamOwnerVote.create({ data: { teamId, voterId, candidateId } });
      return candidate.user.name;
    });
    await this.settleIfAllVoted(teamId);
    return candidateName;
  }

  /**
   * Một người ra khỏi nhóm (rời, bị bỏ, xóa tài khoản): bỏ phiếu của người đó và phiếu bầu cho người đó; mọi người còn lại đã bầu thì chốt.
   * @param teamId  nhóm
   * @param userId  người ra
   */
  async memberLeft(teamId: string, userId: string): Promise<void> {
    const { count } = await this.prisma.teamOwnerVote.deleteMany({ where: { teamId, OR: [{ voterId: userId }, { candidateId: userId }] } });
    const team = await this.prisma.team.findUnique({ where: { id: teamId }, select: { ownerVoteEndsAt: true } });
    if (count || team?.ownerVoteEndsAt) await this.settleIfAllVoted(teamId);
  }

  /**
   * Chốt các nhóm đã hết hạn bầu.
   * @param now  lúc kiểm (test truyền giờ)
   */
  async settleExpired(now: Date = new Date()): Promise<void> {
    try {
      const teams = await this.prisma.team.findMany({ where: { ownerVoteEndsAt: { lte: now } }, select: { id: true } });
      for (const team of teams) await this.settle(team.id);
    } catch (error) {
      this.logger.error(`kiểm hết hạn bầu chủ nhóm lỗi: ${(error as Error).message}`);
    }
  }

  /**
   * Mọi thành viên đã bầu thì chốt.
   * @param teamId  nhóm
   */
  private async settleIfAllVoted(teamId: string): Promise<void> {
    const [memberCount, voteCount] = await Promise.all([this.prisma.member.count({ where: { teamId } }), this.prisma.teamOwnerVote.count({ where: { teamId } })]);
    if (voteCount >= memberCount) await this.settle(teamId);
  }

  /**
   * Chốt bầu: nhiều phiếu nhất làm chủ nhóm, hòa thì bốc ngẫu nhiên; xóa phiếu; báo mọi thành viên. Nhóm không còn ai thì thôi (không có ai để làm chủ).
   * @param teamId  nhóm
   */
  private async settle(teamId: string): Promise<void> {
    const winner = await this.prisma.$transaction(async (transaction) => {
      const team = await transaction.team.findUnique({ where: { id: teamId }, select: { ownerVoteEndsAt: true, members: { select: { userId: true }, orderBy: { joinedAt: 'asc' } }, ownerVotes: { select: { candidateId: true } } } });
      if (!team?.ownerVoteEndsAt || !team.members.length) return null;
      const ownerId = ownerVoteWinner(team.members.map((member) => member.userId), team.ownerVotes.map((vote) => vote.candidateId), Math.random());
      await transaction.teamOwnerVote.deleteMany({ where: { teamId } });
      await transaction.team.update({ where: { id: teamId }, data: { ownerId, ownerVoteEndsAt: null } });
      return transaction.user.findUniqueOrThrow({ where: { id: ownerId }, select: { name: true } });
    });
    if (winner) this.teamNotices.changed(teamId, { kind: 'newOwner', name: winner.name });
  }
}
