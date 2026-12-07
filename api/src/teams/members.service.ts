/* Thẻ Thành viên (docs 08): bảng thành viên, Xuất Excel, đổi vai trò. Quyền đã kiểm ở TeamAccessGuard.
   Bảng: đọc hết thành viên của nhóm rồi tìm, lọc, sắp xếp, chia trang bằng applyListQuery của shared (như bảng tài khoản). */
import { Injectable } from '@nestjs/common';
import {
  MEMBER_LIST_DEFAULT_SORTING,
  MEMBER_LIST_FIELDS,
  MEMBER_MESSAGES,
  MEMBERSHIP_MESSAGES,
  activeFilterRules,
  applyListQuery,
  memberBlock,
  roleChangeLeavesNoManager,
  type ListQuery,
  type TeamMember,
  type TeamMembersResponse,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import type { Team } from '../generated/prisma/client';
import { buildMembersWorkbook, membersExportFileName } from './members-export';

/** File Excel đã dựng: tên file và nội dung. */
export interface MembersExportFile {
  fileName: string;
  content: Buffer;
}

@Injectable()
export class MembersService {
  /** @param prisma  kết nối database */
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Mọi thành viên của nhóm, dựng thành dòng bảng (chưa tìm, lọc, sắp xếp).
   * @param team  nhóm
   * @returns     các dòng
   */
  private async allMembers(team: Team): Promise<TeamMember[]> {
    const members = await this.prisma.member.findMany({
      where: { teamId: team.id },
      include: { user: { select: { id: true, name: true, email: true } }, role: true },
    });
    const managerCount = members.filter((member) => member.role.permissions.includes('manage')).length;
    return members.map(({ user, role }) => {
      const isOwner = team.ownerId === user.id;
      const isManager = role.permissions.includes('manage');
      return {
        ...user,
        role: { id: role.id, name: role.name, position: role.position },
        isOwner,
        isManager,
        // Việc chưa xong: có ở bước 4 (Công việc)
        openTasks: null,
        removeBlock: memberBlock({ isOwner, isManager }, managerCount),
      };
    });
  }

  /**
   * Một trang thành viên.
   * @param team       nhóm
   * @param listQuery  trang, số dòng, chữ tìm, sắp xếp, lọc
   * @returns          theo TeamMembersResponseSchema
   */
  async findPage(team: Team, listQuery: ListQuery): Promise<TeamMembersResponse> {
    const { rows, ...pageMeta } = applyListQuery(await this.allMembers(team), MEMBER_LIST_FIELDS, listQuery, MEMBER_LIST_DEFAULT_SORTING);
    return { members: rows, ...pageMeta };
  }

  /**
   * File Excel các dòng đang khớp tìm kiếm, bộ lọc, theo thứ tự đang sắp (mọi trang).
   * @param team        nhóm
   * @param listQuery   tìm kiếm, sắp xếp, lọc (bỏ qua trang)
   * @param exportedBy  họ tên người xuất
   * @returns           tên file, nội dung
   * @throws            422 không có dòng nào khớp
   */
  async exportMembers(team: Team, listQuery: ListQuery, exportedBy: string): Promise<MembersExportFile> {
    const allMembers = await this.allMembers(team);
    const { rows } = applyListQuery(allMembers, MEMBER_LIST_FIELDS, { ...listQuery, page: 1, pageSize: Math.max(1, allMembers.length) }, MEMBER_LIST_DEFAULT_SORTING);
    if (!rows.length) throw new ApiException(422, MEMBER_MESSAGES.exportEmpty);
    const content = await buildMembersWorkbook({
      teamName: team.name,
      search: listQuery.search.trim(),
      filterCount: activeFilterRules(listQuery.filters).length,
      members: rows,
      memberCount: allMembers.length,
      exportedBy,
      exportedAt: toVietnamTime(new Date()),
    });
    return { fileName: membersExportFileName(team.name), content };
  }

  /**
   * Đổi vai trò một thành viên. Nhóm phải còn ít nhất một người có quyền Quản lí nhóm.
   * @param teamId  id nhóm
   * @param userId  thành viên
   * @param roleId  vai trò mới
   * @throws        404 người đó không ở nhóm · 422 vai trò không có trong nhóm, đổi làm nhóm hết người quản lí
   */
  async changeRole(teamId: string, userId: string, roleId: string): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const member = await transaction.member.findUnique({ where: { teamId_userId: { teamId, userId } }, include: { role: true } });
      if (!member) throw new ApiException(404, MEMBERSHIP_MESSAGES.notMember);
      const newRole = await transaction.role.findFirst({ where: { id: roleId, teamId } });
      if (!newRole) throw new ApiException(422, MEMBERSHIP_MESSAGES.roleNotFound);
      const managerCount = await transaction.member.count({ where: { teamId, role: { permissions: { has: 'manage' } } } });
      if (roleChangeLeavesNoManager({ isManager: member.role.permissions.includes('manage') }, newRole.permissions.includes('manage'), managerCount)) {
        throw new ApiException(422, MEMBER_MESSAGES.lastManager);
      }
      await transaction.member.update({ where: { teamId_userId: { teamId, userId } }, data: { roleId } });
    });
  }
}
