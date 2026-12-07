/* Nhóm (docs 08): nhóm của tôi, tìm nhóm công khai, tạo, sửa, xóa, chuyển chủ nhóm.
   Chỉ làm việc với database và luật của shared/; quyền đã kiểm ở TeamAccessGuard (route có :teamId). */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  DEFAULT_TEAM_ROLES,
  TEAM_FIELD_MESSAGES,
  TEAM_MESSAGES,
  TEAM_SEARCH_MIN_LENGTH,
  canApproveMembers,
  teamSearchParts,
  teamNameTagKey,
  type ListQuery,
  type PublicTeam,
  type PublicTeamsResponse,
  type Team,
  type TeamAccess,
  type TeamRequest,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { findListPage, sortByIds, textMatches, type ListSource } from '../common/list-page';
import { isUniqueViolation } from '../common/prisma-errors';
import { PrismaService } from '../common/prisma.service';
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
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Nhóm mình đang ở, kèm vai trò, quyền của mình, việc chờ liên quan tới mình.
   * @param membership  dòng thành viên của mình, kèm vai trò và nhóm
   * @returns           theo TeamSchema
   */
  private toTeam(membership: MembershipRow): Team {
    const { team, role } = membership;
    const access: TeamAccess = { isOwner: team.ownerId === membership.userId, personal: false, permissions: role.permissions };
    const myLeaveRequest = team.requests.find((request) => request.kind === 'leave' && request.userId === membership.userId);
    return {
      ...toPublicTeam(team),
      memberCount: team._count.members,
      owner: team.owner,
      roles: team.roles.map(({ id, name, permissions, _count }) => ({ id, name, permissions, memberCount: _count.members })),
      infoFields: team.infoFields.map(toTeamInfoField),
      myAnsweredFieldIds: [...usableAnswers(team.infoFields, team.memberInfos).keys()],
      myRole: { id: role.id, name: role.name },
      myPermissions: role.permissions,
      managerCount: team.roles.filter((teamRole) => teamRole.permissions.includes('manage')).reduce((sum, teamRole) => sum + teamRole._count.members, 0),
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
   * Một trang nhóm công khai mình chưa ở, chưa được mời, chưa xin vào (hai loại sau hiện ở mục Lời mời, Đang chờ duyệt), khớp chữ gõ, cũ trước.
   * Nhóm riêng tư không bao giờ có ở đây.
   * @param userId     id người dùng
   * @param listQuery  trang, số dòng; search là chữ gõ: tên, "tên#mã" hoặc "#mã" (teamSearchParts), dưới 2 kí tự thì không tìm
   * @returns          theo PublicTeamsResponseSchema
   */
  async searchPublicTeams(userId: string, listQuery: ListQuery): Promise<PublicTeamsResponse> {
    if (listQuery.search.trim().length < TEAM_SEARCH_MIN_LENGTH) return { teams: [], total: 0, page: 1, filterOptions: {} };
    const source: ListSource = {
      from: Prisma.sql`"Team" t`,
      where: Prisma.sql`NOT t.personal AND t.visibility = 'public'
        AND NOT EXISTS (SELECT 1 FROM "Member" m WHERE m."teamId" = t.id AND m."userId" = ${userId})
        AND NOT EXISTS (SELECT 1 FROM "MembershipRequest" q WHERE q."teamId" = t.id AND q."userId" = ${userId})`,
      id: Prisma.sql`t.id`,
      fields: [],
      searchWhere: (typed) => {
        const parts = teamSearchParts(typed);
        const tag = parts.tag === null ? Prisma.sql`TRUE` : textMatches(Prisma.sql`t.tag`, parts.tag, 'startsWith');
        return Prisma.sql`${textMatches(Prisma.sql`t.name`, parts.name, 'contains')} AND ${tag}`;
      },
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
   * Xóa nhóm cùng vai trò, thành viên (guard đã kiểm là chủ nhóm). Các bước sau xóa thêm việc, tin, xử lí nguồn của nhóm.
   * @param teamId  id nhóm
   */
  async deleteTeam(teamId: string): Promise<void> {
    await this.prisma.team.delete({ where: { id: teamId } });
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
