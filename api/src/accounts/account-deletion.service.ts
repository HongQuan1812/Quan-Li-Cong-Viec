/* Xóa tài khoản (docs 08, mục Xóa tài khoản). Chỉ Admin (controller kiểm), không xóa được tài khoản của mình.
   - Ở mỗi nhóm: như bị bỏ khỏi nhóm (việc về Chờ duyệt, tệp Drive thành Mất tệp, bỏ thông tin đã cung cấp); không bị luật chủ nhóm / người quản lí cuối cùng chặn:
     chủ nhóm thì nhóm còn từ 2 người mở bầu chủ nhóm, còn 1 người thì người đó làm chủ nhóm, không còn ai thì xóa nhóm (xóa cùng nhóm);
     người quản lí cuối cùng thì chủ nhóm tạm giữ quyền quản lí (effectivePermissions của shared, tính ra không lưu).
   - Nhóm cá nhân: tổ hợp, nguồn đang được nhóm khác dùng (gắn vào việc, nằm trong tổ hợp của nhóm đó) chuyển sang thuộc nhóm dùng trước; còn lại xóa cùng nhóm cá nhân.
   - Tài khoản: giữ dòng (dữ liệu nhóm còn trỏ tới), tên thêm " (đã xóa)", email đổi để email cũ tạo lại được; xóa dữ liệu cá nhân, ngắt Drive, Google Calendar.
   - Báo mỗi nhóm bị ảnh hưởng một tin gộp (Thay đổi trong nhóm); việc về Chờ duyệt báo như rời nhóm. */
import { Injectable } from '@nestjs/common';
import { ACCOUNT_MESSAGES } from '@qlcv/shared';
import { CalendarAccountsService } from '../calendar/calendar-accounts.service';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import { DriveAccountsService } from '../drive/drive-accounts.service';
import { FilesService } from '../files/files.service';
import { TaskNotices } from '../notify/task-notices';
import { TeamNotices } from '../notify/team-notices';
import { sendBackToPending } from '../tasks/workflow.service';
import { MemberInfoService } from '../teams/member-info.service';
import { OwnerVoteService } from '../teams/owner-vote.service';
import { personalTeamId } from '../teams/personal-team';
import { TeamsService } from '../teams/teams.service';

/** Tên người bị xóa thêm chữ này. */
const DELETED_NAME_SUFFIX = ' (đã xóa)';

/** Tên miền của email thay cho email cũ (không gửi thư được). */
const DELETED_EMAIL_DOMAIN = 'deleted.invalid';

/** Một nhóm (không phải nhóm cá nhân) người bị xóa đang ở. */
interface TeamPlan {
  id: string;
  name: string;
  /** không còn ai khác: xóa nhóm */
  deleted: boolean;
  /** là chủ nhóm: vote = mở bầu · solo = người còn lại làm chủ nhóm */
  owner: { kind: 'vote' } | { kind: 'solo'; userId: string; name: string } | null;
  /** chủ nhóm hiện tại (người khác), để ghi ai tạm giữ quyền quản lí */
  ownerName: string | null;
  /** là người quản lí cuối cùng */
  lastManager: boolean;
}

/** Nhóm cá nhân: tổ hợp, nguồn chuyển sang nhóm nào; tổ hợp, nguồn, tin đã chia sẻ cho những nhóm nào. */
interface PersonalPlan {
  movedGroups: Map<string, string>;
  movedSources: Map<string, string>;
  /** mỗi thứ được chia sẻ (khóa 'source:id' / 'group:id' / 'post:id') → các nhóm được chia sẻ */
  shares: Map<string, string[]>;
}

/** Một lần dùng nguồn / tổ hợp ở nhóm khác: nhóm, lúc dùng. */
interface Use {
  teamId: string;
  at: Date;
}

/**
 * Nhóm dùng trước trong các lần dùng (bỏ nhóm không tính).
 * @param uses       các lần dùng
 * @param skipTeamId  nhóm không tính (nhóm cá nhân)
 * @returns           id nhóm; không có: null
 */
function firstUser(uses: readonly Use[], skipTeamId: string): string | null {
  const counted = uses.filter((use) => use.teamId !== skipTeamId).sort((a, b) => a.at.getTime() - b.at.getTime());
  return counted[0]?.teamId ?? null;
}

/**
 * Đếm số lần mỗi nhóm xuất hiện.
 * @param teamIds  id nhóm (lặp được)
 * @returns        số lần theo id nhóm
 */
function countByTeam(teamIds: Iterable<string>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const teamId of teamIds) counts.set(teamId, (counts.get(teamId) ?? 0) + 1);
  return counts;
}

@Injectable()
export class AccountDeletionService {
  /**
   * @param prisma             đọc, ghi database
   * @param teamsService       xóa nhóm (nhóm không còn ai, nhóm cá nhân)
   * @param memberInfoService  xóa thông tin đã cung cấp cho nhóm
   * @param filesService       tệp Drive thành Mất tệp, xóa tệp không còn dùng
   * @param ownerVotes         mở bầu chủ nhóm, bỏ phiếu của người bị xóa
   * @param taskNotices        báo việc về Chờ duyệt
   * @param teamNotices        báo thay đổi trong nhóm
   * @param driveAccounts      ngắt các tài khoản Drive (thu hồi token)
   * @param calendarAccounts   ngắt Google Calendar (xóa lịch Công việc, thu hồi token)
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly teamsService: TeamsService,
    private readonly memberInfoService: MemberInfoService,
    private readonly filesService: FilesService,
    private readonly ownerVotes: OwnerVoteService,
    private readonly taskNotices: TaskNotices,
    private readonly teamNotices: TeamNotices,
    private readonly driveAccounts: DriveAccountsService,
    private readonly calendarAccounts: CalendarAccountsService,
  ) {}

  /**
   * Xóa tài khoản.
   * @param userId    tài khoản bị xóa
   * @param editorId  Admin đang xóa (không báo cho người này)
   * @throws          404 không có tài khoản · 422 tài khoản của mình
   */
  async deleteAccount(userId: string, editorId: string): Promise<void> {
    const user = await this.deletableUser(userId, editorId);
    const teams = await this.teamPlans(userId);
    const now = new Date();

    // Nhóm không còn ai khác: xóa (nguồn, tổ hợp đang được nhóm khác dùng về nhóm cá nhân, xử lí cùng nhóm cá nhân dưới)
    for (const team of teams.filter((plan) => plan.deleted)) await this.teamsService.deleteTeam(team.id, 'delete');
    const keptTeams = teams.filter((plan) => !plan.deleted);

    // Ra khỏi các nhóm còn lại; chủ nhóm: mở bầu / người còn lại làm chủ nhóm. Bỏ mọi lời mời, yêu cầu của người này
    const left = await this.prisma.$transaction(async (transaction) => {
      const results = new Map<string, { sentBackIds: number[]; voteEndsAt: Date | null }>();
      for (const team of keptTeams) {
        await transaction.teamOwnerVote.deleteMany({ where: { teamId: team.id, OR: [{ voterId: userId }, { candidateId: userId }] } });
        await transaction.member.delete({ where: { teamId_userId: { teamId: team.id, userId } } });
        await this.memberInfoService.deleteAnswers(transaction, team.id, userId);
        const sentBackIds = await sendBackToPending(transaction, team.id, userId);
        let voteEndsAt: Date | null = null;
        if (team.owner?.kind === 'vote') voteEndsAt = await this.ownerVotes.open(transaction, team.id, now);
        if (team.owner?.kind === 'solo') await transaction.team.update({ where: { id: team.id }, data: { ownerId: team.owner.userId } });
        results.set(team.id, { sentBackIds, voteEndsAt });
      }
      await transaction.membershipRequest.deleteMany({ where: { userId } });
      return results;
    });
    for (const [teamId, { sentBackIds }] of left) this.taskNotices.sentBack(teamId, sentBackIds, userId, editorId);

    // Nhóm cá nhân: chuyển tổ hợp, nguồn đang được nhóm khác dùng rồi xóa nhóm cá nhân (việc, nguồn, tổ hợp, tin còn lại)
    const personal = await this.personalPlan(userId);
    await this.prisma.$transaction(async (transaction) => {
      for (const [groupId, teamId] of personal.movedGroups) {
        await transaction.sourceGroup.update({ where: { id: groupId }, data: { teamId } });
        await transaction.sourceGroupShare.deleteMany({ where: { groupId, teamId } });
      }
      for (const [sourceId, teamId] of personal.movedSources) {
        await transaction.source.update({ where: { id: sourceId }, data: { teamId } });
        await transaction.sourceShare.deleteMany({ where: { sourceId, teamId } });
      }
    });
    await this.teamsService.deleteTeam(personalTeamId(userId), 'delete');

    // Tệp Drive của người này ở mọi nhóm bị ảnh hưởng thành Mất tệp (kể cả nguồn vừa chuyển sang)
    const moved = countByTeam([...personal.movedGroups.values(), ...personal.movedSources.values()]);
    const unshared = this.unsharedCounts(personal);
    const affectedIds = [...new Set([...left.keys(), ...moved.keys(), ...unshared.keys()])];
    const lostFiles = new Map<string, number>();
    for (const teamId of affectedIds) lostFiles.set(teamId, await this.filesService.stopDriveOfLeaver(teamId, userId));

    // Tài khoản: ngắt Drive, Google Calendar; xóa dữ liệu cá nhân; giữ dòng, đổi tên, email
    await this.disconnectGoogle(userId);
    await this.prisma.$transaction([
      this.prisma.authSession.deleteMany({ where: { userId } }),
      this.prisma.profileField.deleteMany({ where: { userId } }),
      this.prisma.notifySetting.deleteMany({ where: { userId } }),
      this.prisma.pushSubscription.deleteMany({ where: { userId } }),
      this.prisma.notification.deleteMany({ where: { userId } }),
      this.prisma.calendarFeed.deleteMany({ where: { userId } }),
      this.prisma.calendarEvent.deleteMany({ where: { userId } }),
      this.prisma.taskRead.deleteMany({ where: { userId } }),
      this.prisma.postRead.deleteMany({ where: { userId } }),
      this.prisma.postUserPin.deleteMany({ where: { userId } }),
      this.prisma.user.update({
        where: { id: userId },
        data: { name: `${user.name}${DELETED_NAME_SUFFIX}`, email: `${userId}@${DELETED_EMAIL_DOMAIN}`, role: 'user', deletedAt: now },
      }),
    ]);
    await this.filesService.removeUnused();

    // Bầu đang mở ở nhóm khác (người này đã bầu / được bầu): mọi người còn lại đã bầu thì chốt
    for (const team of keptTeams) if (team.owner?.kind !== 'vote') await this.ownerVotes.memberLeft(team.id, userId);

    // Báo mỗi nhóm bị ảnh hưởng một tin gộp
    for (const teamId of affectedIds) {
      const plan = keptTeams.find((team) => team.id === teamId);
      const voteEndsAt = left.get(teamId)?.voteEndsAt ?? null;
      const lines = plan ? this.ownerLines(plan) : { newOwner: null, tempManager: null };
      this.teamNotices.changed(
        teamId,
        {
          kind: 'accountDeleted',
          name: user.name,
          voteEndsAt: voteEndsAt ? toVietnamTime(voteEndsAt) : null,
          newOwner: lines.newOwner,
          tempManager: lines.tempManager,
          sentBackCount: left.get(teamId)?.sentBackIds.length ?? 0,
          lostFileCount: lostFiles.get(teamId) ?? 0,
          movedCount: moved.get(teamId) ?? 0,
          unsharedCount: unshared.get(teamId) ?? 0,
        },
        [editorId],
      );
    }
  }

  /* ---------- Phần dùng chung ---------- */

  /**
   * Tài khoản xóa được: có, chưa xóa, không phải của mình.
   * @param userId    tài khoản bị xóa
   * @param editorId  Admin đang xóa
   * @returns         tài khoản
   * @throws          404 · 422
   */
  private async deletableUser(userId: string, editorId: string) {
    if (userId === editorId) throw new ApiException(422, ACCOUNT_MESSAGES.deleteSelf);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) throw new ApiException(404, ACCOUNT_MESSAGES[404]);
    return user;
  }

  /**
   * Các nhóm (không phải nhóm cá nhân) người này đang ở, cũ trước: xóa nhóm / mở bầu / người còn lại làm chủ, có phải người quản lí cuối cùng.
   * @param userId  tài khoản bị xóa
   * @returns       kế hoạch từng nhóm
   */
  private async teamPlans(userId: string): Promise<TeamPlan[]> {
    const memberships = await this.prisma.member.findMany({
      where: { userId, team: { personal: false } },
      orderBy: { joinedAt: 'asc' },
      include: {
        role: true,
        team: {
          select: {
            id: true,
            name: true,
            ownerId: true,
            owner: { select: { name: true } },
            members: { where: { userId: { not: userId } }, orderBy: { joinedAt: 'asc' }, select: { userId: true, user: { select: { name: true } }, role: { select: { permissions: true } } } },
          },
        },
      },
    });
    return memberships.map(({ team, role }) => {
      const others = team.members;
      const [onlyOther] = others;
      const isOwner = team.ownerId === userId;
      const owner = !isOwner || !others.length ? null : others.length === 1 && onlyOther ? { kind: 'solo' as const, userId: onlyOther.userId, name: onlyOther.user.name } : { kind: 'vote' as const };
      const lastManager = role.permissions.includes('manage') && !others.some((other) => other.role.permissions.includes('manage'));
      return { id: team.id, name: team.name, deleted: !others.length, owner, ownerName: isOwner ? null : (team.owner?.name ?? null), lastManager };
    });
  }

  /**
   * Người làm chủ nhóm, ai tạm giữ quyền quản lí của một nhóm (tin báo).
   * @param team  kế hoạch của nhóm
   * @returns     newOwner: còn đúng một người thì tên người đó · tempManager: là người quản lí cuối cùng thì ai tạm giữ
   */
  private ownerLines(team: TeamPlan): { newOwner: string | null; tempManager: string | null } {
    const newOwner = team.owner?.kind === 'solo' ? team.owner.name : null;
    const ownerAfter = team.owner?.kind === 'vote' ? 'Chủ nhóm mới' : `Chủ nhóm ${newOwner ?? team.ownerName ?? ''}`;
    return { newOwner, tempManager: team.lastManager ? ownerAfter : null };
  }

  /**
   * Nhóm cá nhân: tổ hợp, nguồn chuyển sang nhóm dùng trước (tổ hợp trước: nguồn nằm trong tổ hợp vừa chuyển tính là được nhóm đó dùng), thứ đã chia sẻ, số bị xóa.
   * @param userId  tài khoản bị xóa
   * @returns       kế hoạch
   */
  private async personalPlan(userId: string): Promise<PersonalPlan> {
    const teamId = personalTeamId(userId);
    const [groups, sources, posts] = await Promise.all([
      this.prisma.sourceGroup.findMany({ where: { teamId }, select: { id: true, shares: { select: { teamId: true } }, tasks: { select: { teamId: true, createdAt: true } } } }),
      this.prisma.source.findMany({
        where: { teamId },
        select: { id: true, shares: { select: { teamId: true } }, tasks: { select: { task: { select: { teamId: true, createdAt: true } } } }, groupItems: { select: { addedAt: true, group: { select: { id: true, teamId: true } } } } },
      }),
      this.prisma.post.findMany({ where: { teamId }, select: { id: true, shares: { select: { teamId: true } } } }),
    ]);

    // Tổ hợp: dùng = có việc ở nhóm khác
    const movedGroups = new Map<string, string>();
    for (const group of groups) {
      const target = firstUser(group.tasks.map((task) => ({ teamId: task.teamId, at: task.createdAt })), teamId);
      if (target) movedGroups.set(group.id, target);
    }

    // Nguồn: dùng = gắn vào việc ở nhóm khác, hoặc nằm trong tổ hợp của nhóm khác (kể cả tổ hợp vừa chuyển)
    const movedSources = new Map<string, string>();
    for (const source of sources) {
      const uses = [
        ...source.tasks.map(({ task }) => ({ teamId: task.teamId, at: task.createdAt })),
        ...source.groupItems.map((item) => ({ teamId: movedGroups.get(item.group.id) ?? item.group.teamId, at: item.addedAt })),
      ];
      const target = firstUser(uses, teamId);
      if (target) movedSources.set(source.id, target);
    }

    const shares = new Map<string, string[]>([
      ...groups.map((group) => [`group:${group.id}`, group.shares.map((share) => share.teamId)] as const),
      ...sources.map((source) => [`source:${source.id}`, source.shares.map((share) => share.teamId)] as const),
      ...posts.map((post) => [`post:${post.id}`, post.shares.map((share) => share.teamId)] as const),
    ]);
    return { movedGroups, movedSources, shares };
  }

  /**
   * Số thứ cá nhân đã chia sẻ cho từng nhóm mà không chuyển sang nhóm đó (bị xóa, hoặc chuyển sang nhóm khác: nhóm này vẫn được chia sẻ nên không tính).
   * @param personal  kế hoạch nhóm cá nhân
   * @returns         số theo id nhóm
   */
  private unsharedCounts(personal: PersonalPlan): Map<string, number> {
    const lost: string[] = [];
    for (const [key, teamIds] of personal.shares) {
      const [kind = '', id = ''] = key.split(':');
      const movedTo = kind === 'group' ? personal.movedGroups.get(id) : kind === 'source' ? personal.movedSources.get(id) : undefined;
      if (!movedTo) lost.push(...teamIds);
    }
    return countByTeam(lost);
  }

  /**
   * Ngắt mọi tài khoản Drive, Google Calendar của người này (thu hồi token ở Google; Google lỗi vẫn xóa).
   * @param userId  tài khoản bị xóa
   */
  private async disconnectGoogle(userId: string): Promise<void> {
    const driveAccounts = await this.prisma.driveAccount.findMany({ where: { userId }, select: { id: true } });
    for (const account of driveAccounts) await this.driveAccounts.disconnect(userId, account.id);
    if (await this.prisma.calendarAccount.findUnique({ where: { userId } })) await this.calendarAccounts.disconnect(userId);
  }
}
