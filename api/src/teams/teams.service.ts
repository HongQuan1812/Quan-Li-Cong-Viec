/* Nhóm (docs 08): nhóm của tôi, tìm nhóm công khai, tạo, sửa, xóa, chuyển chủ nhóm.
   Xóa nhóm (docs 06, mục Xóa): xóa mọi việc; nguồn, tổ hợp của nhóm chuyển về nhóm cá nhân của người tạo, hoặc xóa cùng nhóm
   (nguồn, tổ hợp đang được việc ở nhóm khác dùng thì vẫn chuyển về cá nhân); nhóm bị xóa ra khỏi danh sách chia sẻ (cascade).
   Chỉ làm việc với database và luật của shared/; quyền đã kiểm ở TeamAccessGuard (route có :teamId). */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  DEFAULT_TEAM_ROLES,
  TEAM_FIELD_MESSAGES,
  TEAM_MESSAGES,
  canApproveMembers,
  publicTeamSearchKey,
  teamNameTagKey,
  type ListQuery,
  type PublicTeam,
  type PublicTeamsResponse,
  type Team,
  type TeamAccess,
  effectivePermissions,
  type TeamDeleteInfo,
  type TeamDeleteSources,
  type TeamRequest,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { findListPage, sortByIds, textMatches, type ListSource } from '../common/list-page';
import { isUniqueViolation } from '../common/prisma-errors';
import { PrismaService } from '../common/prisma.service';
import { FilesService } from '../files/files.service';
import { deleteGroups, deleteSources } from '../sources/source-removal';
import { personalTeamId } from './personal-team';
import { usableAnswers } from './member-info-rows';
import { TEAM_INFO_FIELD_SELECT, toTeamInfoField } from './team-settings.service';
import { toVietnamTime } from '../common/vietnam-time';
import { Prisma } from '../generated/prisma/client';

/** Đọc phần chung của nhóm: người tạo, chủ nhóm, số thành viên. */
export const PUBLIC_TEAM_INCLUDE = {
  createdBy: { select: { id: true, name: true } },
  owner: { select: { id: true, name: true } },
  _count: { select: { members: true } },
} satisfies Prisma.TeamInclude;

/**
 * Đọc dòng thành viên của một người kèm vai trò và nhóm (nhóm mình đang ở): các vai trò (kèm số người giữ, để đếm người quản lí),
 * trường thông tin, câu trả lời của chính người đó (trường nào đã điền), yêu cầu vào / rời đang chờ.
 * @param userId  người đang đăng nhập
 * @returns       include của Prisma
 */
const membershipInclude = (userId: string) =>
  ({
    role: true,
    team: {
      include: {
        ...PUBLIC_TEAM_INCLUDE,
        roles: { orderBy: { position: 'asc' }, select: { id: true, name: true, permissions: true, _count: { select: { members: true } } } },
        infoFields: { orderBy: { position: 'asc' }, select: TEAM_INFO_FIELD_SELECT },
        memberInfos: { where: { userId }, select: { fieldId: true, ownValue: true, profileValue: { select: { value: true } } } },
        requests: { where: { kind: { in: ['join', 'leave'] } }, select: { userId: true, kind: true, createdAt: true } },
        ownerVotes: { select: { voterId: true } },
        // Đang bầu chủ nhóm: các thành viên (ứng viên); không bầu thì không đọc
        members: {
          where: { team: { ownerVoteEndsAt: { not: null } } },
          orderBy: { joinedAt: 'asc' },
          select: { user: { select: { id: true, name: true } }, role: { select: { name: true } } },
        },
      },
    },
  }) satisfies Prisma.MemberInclude;

export type PublicTeamRow = Prisma.TeamGetPayload<{ include: typeof PUBLIC_TEAM_INCLUDE }>;
type MembershipRow = Prisma.MemberGetPayload<{ include: ReturnType<typeof membershipInclude> }>;

/**
 * Phần chung của nhóm mọi người thấy được (kết quả tìm, lời mời, yêu cầu đang chờ).
 * @param team  dòng nhóm kèm người tạo, số thành viên
 * @returns     theo PublicTeamSchema
 */
export function toPublicTeam(team: PublicTeamRow): PublicTeam {
  return {
    id: team.id,
    name: team.name,
    tag: team.tag ?? '',
    visibility: team.visibility,
    approveIn: team.approveIn,
    approveOut: team.approveOut,
    createdBy: team.createdBy,
    createdAt: toVietnamTime(team.createdAt),
    // Nhóm riêng tư: người chưa ở nhóm không biết số thành viên (nhóm mình đang ở: toTeam ghi lại số thật)
    memberCount: team.visibility === 'private' ? null : team._count.members,
  };
}

@Injectable()
export class TeamsService {
  /** @param prisma  kết nối database */
  /**
   * @param prisma        đọc, ghi nhóm
   * @param filesService  xóa tệp của nguồn, tổ hợp xóa cùng nhóm
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly filesService: FilesService,
  ) {}

  /**
   * Nhóm mình đang ở, kèm vai trò, quyền của mình, việc chờ liên quan tới mình.
   * @param membership  dòng thành viên của mình, kèm vai trò và nhóm
   * @returns           theo TeamSchema
   */
  private toTeam(membership: MembershipRow): Team {
    const { team, role } = membership;
    const managerCount = team.roles.filter((teamRole) => teamRole.permissions.includes('manage')).reduce((sum, teamRole) => sum + teamRole._count.members, 0);
    const isOwner = team.ownerId === membership.userId;
    const access: TeamAccess = { isOwner, personal: false, permissions: effectivePermissions(role.permissions, isOwner, managerCount) };
    const myLeaveRequest = team.requests.find((request) => request.kind === 'leave' && request.userId === membership.userId);
    return {
      ...toPublicTeam(team),
      memberCount: team._count.members,
      owner: team.owner,
      ownerVote: team.ownerVoteEndsAt
        ? {
            endsAt: toVietnamTime(team.ownerVoteEndsAt),
            votedCount: team.ownerVotes.length,
            myVoted: team.ownerVotes.some((vote) => vote.voterId === membership.userId),
            candidates: team.members.map((member) => ({ ...member.user, roleName: member.role.name })),
          }
        : null,
      roles: team.roles.map(({ id, name, permissions, _count }) => ({ id, name, permissions, memberCount: _count.members })),
      infoFields: team.infoFields.map(toTeamInfoField),
      myAnsweredFieldIds: [...usableAnswers(team.infoFields, team.memberInfos).keys()],
      myRole: { id: role.id, name: role.name },
      myPermissions: [...access.permissions],
      managerCount,
      myLeaveRequestAt: myLeaveRequest ? toVietnamTime(myLeaveRequest.createdAt) : null,
      reviewCount: canApproveMembers(access) ? team.requests.length : 0,
    };
  }

  /**
   * Các nhóm một người đang ở (trừ nhóm cá nhân), cũ trước.
   * @param userId  id người dùng
   * @returns       các nhóm
   */
  async findMyTeams(userId: string): Promise<Team[]> {
    const memberships = await this.prisma.member.findMany({
      where: { userId, team: { personal: false } },
      include: membershipInclude(userId),
      orderBy: { team: { createdAt: 'asc' } },
    });
    return memberships.map((membership) => this.toTeam(membership));
  }

  /**
   * Một nhóm mình đang ở (guard đã kiểm là thành viên).
   * @param teamId  id nhóm
   * @param userId  id người dùng
   * @returns       nhóm
   */
  async findTeam(teamId: string, userId: string): Promise<Team> {
    const membership = await this.prisma.member.findUniqueOrThrow({ where: { teamId_userId: { teamId, userId } }, include: membershipInclude(userId) });
    return this.toTeam(membership);
  }

  /**
   * Một trang nhóm công khai mình chưa ở, chưa được mời, chưa xin vào (hai loại sau hiện ở mục Lời mời, Đang chờ duyệt), cũ trước.
   * Phải gõ đủ tên và mã "Tên #mã" (publicTeamSearchKey): tên, mã bằng đúng, không phân biệt hoa thường, dấu. Nhóm riêng tư không bao giờ có ở đây.
   * @param userId     id người dùng
   * @param listQuery  trang, số dòng; search là chữ gõ "Tên #mã"; thiếu tên hoặc mã thì không tìm
   * @returns          theo PublicTeamsResponseSchema
   */
  async searchPublicTeams(userId: string, listQuery: ListQuery): Promise<PublicTeamsResponse> {
    const key = publicTeamSearchKey(listQuery.search);
    if (!key) return { teams: [], total: 0, page: 1, filterOptions: {} };
    const source: ListSource = {
      from: Prisma.sql`"Team" t`,
      where: Prisma.sql`NOT t.personal AND t.visibility = 'public'
        AND NOT EXISTS (SELECT 1 FROM "Member" m WHERE m."teamId" = t.id AND m."userId" = ${userId})
        AND NOT EXISTS (SELECT 1 FROM "MembershipRequest" q WHERE q."teamId" = t.id AND q."userId" = ${userId})`,
      id: Prisma.sql`t.id`,
      fields: [],
      searchWhere: () => Prisma.sql`${textMatches(Prisma.sql`t.name`, key.name, 'equals')} AND ${textMatches(Prisma.sql`t.tag`, key.tag, 'equals')}`,
      tieBreak: Prisma.sql`t."createdAt", t.id`,
    };
    const { ids, ...pageMeta } = await findListPage<string>(this.prisma, source, listQuery);
    const teams = await this.prisma.team.findMany({ where: { id: { in: ids } }, include: PUBLIC_TEAM_INCLUDE });
    return { teams: sortByIds(ids, teams, (team) => team.id).map(toPublicTeam), ...pageMeta };
  }


  /**
   * Tạo nhóm: người tạo là chủ nhóm, vai trò đầu tiên (Trưởng nhóm, đủ mọi quyền).
   * @param userId     người tạo
   * @param teamInput  tên, mã, hiển thị, duyệt vào / ra (đã kiểm tra)
   * @returns          nhóm vừa tạo
   * @throws           409 trùng tên + mã
   */
  async createTeam(userId: string, teamInput: TeamRequest): Promise<Team> {
    const teamId = `t-${randomUUID()}`;
    const roleIds = DEFAULT_TEAM_ROLES.map(() => `r-${randomUUID()}`);
    await this.saveWithUniqueCheck(teamInput, () =>
      this.prisma.$transaction(async (transaction) => {
        await transaction.team.create({
          data: {
            id: teamId,
            ...this.teamColumns(teamInput),
            createdById: userId,
            ownerId: userId,
            roles: {
              create: DEFAULT_TEAM_ROLES.map((role, position) => ({ id: roleIds[position]!, name: role.name, permissions: [...role.permissions], position })),
            },
          },
        });
        await transaction.member.create({ data: { teamId, userId, roleId: roleIds[0]! } });
      }),
    );
    return this.findTeam(teamId, userId);
  }

  /**
   * Sửa tên, mã, hiển thị, duyệt vào / ra (guard đã kiểm quyền Quản lí nhóm).
   * @param teamId     id nhóm
   * @param userId     người sửa
   * @param teamInput  dữ liệu đã kiểm tra
   * @returns          nhóm sau khi sửa
   * @throws           409 trùng tên + mã nhóm khác
   */
  async updateTeam(teamId: string, userId: string, teamInput: TeamRequest): Promise<Team> {
    await this.saveWithUniqueCheck(teamInput, () => this.prisma.team.update({ where: { id: teamId }, data: this.teamColumns(teamInput) }));
    return this.findTeam(teamId, userId);
  }

  /**
   * Xóa nhóm cùng mọi việc, vai trò, thành viên (guard đã kiểm là chủ nhóm); xử lí nguồn, tổ hợp của nhóm. Tin: bước 8.
   * @param teamId       id nhóm
   * @param sourcesMode  personal: nguồn, tổ hợp về nhóm cá nhân của người tạo · delete: xóa (trừ cái đang được việc ở nhóm khác dùng)
   */
  async deleteTeam(teamId: string, sourcesMode: TeamDeleteSources): Promise<void> {
    const files = await this.prisma.$transaction(async (transaction) => {
      // Mọi việc của nhóm trước, để nguồn, tổ hợp chỉ còn việc ở nhóm khác dùng
      const team = await transaction.team.findUniqueOrThrow({ where: { id: teamId }, select: { ownerId: true } });
      await transaction.task.deleteMany({ where: { teamId } });

      // Xóa cùng nhóm: nguồn, tổ hợp không còn việc nào dùng
      const usage = { id: true, createdById: true, createdBy: { select: { deletedAt: true } }, _count: { select: { tasks: true } } } as const;
      const sources = await transaction.source.findMany({ where: { teamId }, select: usage });
      const groups = await transaction.sourceGroup.findMany({ where: { teamId }, select: usage });
      const removable = (row: { _count: { tasks: number } }) => sourcesMode === 'delete' && !row._count.tasks;
      const removedFiles = [
        ...(await deleteGroups(transaction, groups.filter(removable).map((group) => group.id))),
        ...(await deleteSources(transaction, sources.filter(removable).map((source) => source.id))),
      ];

      // Còn lại: về nhóm cá nhân của người tạo (tài khoản không còn, đã xóa: của chủ nhóm); nhóm cá nhân đó không cần nằm trong danh sách chia sẻ.
      // Xóa nhóm luôn có chủ nhóm (đang bầu thì khóa; xóa tài khoản thì người bị xóa là chủ nhóm)
      const personalOf = (row: { createdById: string | null; createdBy: { deletedAt: Date | null } | null }) =>
        personalTeamId(row.createdById && !row.createdBy?.deletedAt ? row.createdById : (team.ownerId ?? ''));
      for (const source of sources.filter((row) => !removable(row))) {
        const personal = personalOf(source);
        await transaction.source.update({ where: { id: source.id }, data: { teamId: personal } });
        await transaction.sourceShare.deleteMany({ where: { sourceId: source.id, teamId: personal } });
      }
      for (const group of groups.filter((row) => !removable(row))) {
        const personal = personalOf(group);
        await transaction.sourceGroup.update({ where: { id: group.id }, data: { teamId: personal } });
        await transaction.sourceGroupShare.deleteMany({ where: { groupId: group.id, teamId: personal } });
      }

      // Nhóm: vai trò, thành viên, danh sách chia sẻ của nguồn, tổ hợp nhóm khác (cascade)
      await transaction.team.delete({ where: { id: teamId } });
      return removedFiles;
    });
    await Promise.all(files.map((file) => this.filesService.removeStored(file)));
    // Tệp tự điền của thông tin thành viên (xóa theo nhóm)
    await this.filesService.removeUnused();
  }

  /**
   * Số liệu cho hộp Xóa nhóm: số việc (chưa xong), nguồn, tổ hợp, số nguồn / tổ hợp đang được việc ở nhóm khác dùng.
   * @param teamId  id nhóm (guard đã kiểm là chủ nhóm)
   * @returns       theo TeamDeleteInfoSchema
   */
  async deleteInfo(teamId: string): Promise<TeamDeleteInfo> {
    const usedElsewhere = { tasks: { some: { teamId: { not: teamId } } } };
    const [taskCount, openTaskCount, sourceCount, groupCount, keptSources, keptGroups] = await Promise.all([
      this.prisma.task.count({ where: { teamId } }),
      this.prisma.task.count({ where: { teamId, status: { not: 'done' } } }),
      this.prisma.source.count({ where: { teamId } }),
      this.prisma.sourceGroup.count({ where: { teamId } }),
      this.prisma.source.count({ where: { teamId, tasks: { some: { task: { teamId: { not: teamId } } } } } }),
      this.prisma.sourceGroup.count({ where: { teamId, ...usedElsewhere } }),
    ]);
    return { taskCount, openTaskCount, sourceCount, groupCount, keptCount: keptSources + keptGroups };
  }

  /**
   * Chuyển chủ nhóm cho thành viên khác (guard đã kiểm là chủ nhóm). Vai trò của hai người giữ nguyên.
   * @param teamId       id nhóm
   * @param userId       chủ nhóm hiện tại
   * @param newOwnerId   thành viên nhận
   * @returns            nhóm sau khi chuyển
   * @throws             422 người nhận không ở nhóm, hoặc là chính mình
   */
  async transferOwner(teamId: string, userId: string, newOwnerId: string): Promise<Team> {
    const newOwner = await this.prisma.member.findUnique({ where: { teamId_userId: { teamId, userId: newOwnerId } } });
    if (!newOwner || newOwnerId === userId) throw new ApiException(422, TEAM_MESSAGES.ownerNotMember);
    await this.prisma.team.update({ where: { id: teamId }, data: { ownerId: newOwnerId } });
    return this.findTeam(teamId, userId);
  }

  /**
   * Các cột của nhóm lấy từ form.
   * @param teamInput  dữ liệu đã kiểm tra
   * @returns          cột để ghi
   */
  private teamColumns(teamInput: TeamRequest) {
    return {
      name: teamInput.name,
      tag: teamInput.tag,
      nameTagKey: teamNameTagKey(teamInput.name, teamInput.tag),
      visibility: teamInput.visibility,
      approveIn: teamInput.approveIn,
      approveOut: teamInput.approveOut,
    };
  }

  /**
   * Ghi nhóm; trùng tên + mã nhóm khác (ràng buộc duy nhất của database) thì báo 409.
   * @param teamInput  dữ liệu đã kiểm tra (để ghi câu báo)
   * @param save       lệnh ghi
   * @throws           409 trùng tên + mã
   */
  private async saveWithUniqueCheck(teamInput: TeamRequest, save: () => Promise<unknown>): Promise<void> {
    try {
      await save();
    } catch (error) {
      if (isUniqueViolation(error)) throw new ApiException(409, TEAM_FIELD_MESSAGES.tagTaken(teamInput.name, teamInput.tag));
      throw error;
    }
  }
}
