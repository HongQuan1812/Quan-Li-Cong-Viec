/* Thẻ Thành viên (docs 08): bảng thành viên, Xuất Excel, đổi vai trò. Quyền đã kiểm ở TeamAccessGuard.
   Bảng: đọc hết thành viên của nhóm rồi tìm, lọc, sắp xếp, chia trang bằng applyListQuery của shared (như bảng tài khoản).
   Có quyền Xem thông tin thành viên: thêm cột Thông tin (Đủ / Thiếu N); Xuất Excel thêm cột Thông tin và mỗi trường một cột. */
import { Injectable } from '@nestjs/common';
import {
  MEMBER_LIST_DEFAULT_SORTING,
  MEMBER_LIST_FIELDS,
  MEMBER_MESSAGES,
  MEMBERSHIP_MESSAGES,
  activeFilterRules,
  applyListQuery,
  canViewInfo,
  formatDate,
  memberBlock,
  roleChangeLeavesNoManager,
  type ListQuery,
  type TeamAccess,
  type TeamMember,
  type TeamMembersResponse,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import type { Team, TeamInfoField } from '../generated/prisma/client';
import { MEMBER_INFO_INCLUDE, answerTextOf, groupAnswersByUser, missingRequiredCount, usableAnswers, type MemberInfoRow } from './member-info-rows';
import { buildMembersWorkbook, membersExportFileName, type MembersExportInfo } from './members-export';

/** Thông tin thành viên của cả nhóm: các trường, câu trả lời theo người. */
interface TeamInfo {
  fields: TeamInfoField[];
  answersByUser: Map<string, MemberInfoRow[]>;
}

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
   * Thông tin thành viên của cả nhóm (chỉ đọc khi người xem có quyền Xem thông tin thành viên).
   * @param teamId  id nhóm
   * @param access  quyền của người xem
   * @returns       các trường, câu trả lời theo người; không có quyền: null
   */
  private async teamInfo(teamId: string, access: TeamAccess): Promise<TeamInfo | null> {
    if (!canViewInfo(access)) return null;
    const [fields, answers] = await Promise.all([
      this.prisma.teamInfoField.findMany({ where: { teamId }, orderBy: { position: 'asc' } }),
      this.prisma.memberInfo.findMany({ where: { teamId }, include: MEMBER_INFO_INCLUDE }),
    ]);
    return { fields, answersByUser: groupAnswersByUser(answers) };
  }

  /**
   * Mọi thành viên của nhóm, dựng thành dòng bảng (chưa tìm, lọc, sắp xếp).
   * @param team  nhóm
   * @param info  thông tin thành viên của cả nhóm; không có quyền xem: null (cột Thông tin trống)
   * @returns     các dòng
   */
  private async allMembers(team: Team, info: TeamInfo | null): Promise<TeamMember[]> {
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
        missingInfo: info?.fields.length ? missingRequiredCount(info.fields, info.answersByUser.get(user.id) ?? []) : null,
      };
    });
  }

  /**
   * Một trang thành viên.
   * @param team       nhóm
   * @param access     quyền của người xem (cột Thông tin)
   * @param listQuery  trang, số dòng, chữ tìm, sắp xếp, lọc
   * @returns          theo TeamMembersResponseSchema
   */
  async findPage(team: Team, access: TeamAccess, listQuery: ListQuery): Promise<TeamMembersResponse> {
    const allMembers = await this.allMembers(team, await this.teamInfo(team.id, access));
    const { rows, ...pageMeta } = applyListQuery(allMembers, MEMBER_LIST_FIELDS, listQuery, MEMBER_LIST_DEFAULT_SORTING);
    return { members: rows, ...pageMeta };
  }

  /**
   * File Excel các dòng đang khớp tìm kiếm, bộ lọc, theo thứ tự đang sắp (mọi trang).
   * Có quyền Xem thông tin thành viên: thêm cột Thông tin và mỗi trường một cột (ngày dd/mm/yyyy, nhãn trong ngoặc).
   * @param team        nhóm
   * @param access      quyền của người xuất
   * @param listQuery   tìm kiếm, sắp xếp, lọc (bỏ qua trang)
   * @param exportedBy  họ tên người xuất
   * @returns           tên file, nội dung
   * @throws            422 không có dòng nào khớp
   */
  async exportMembers(team: Team, access: TeamAccess, listQuery: ListQuery, exportedBy: string): Promise<MembersExportFile> {
    const info = await this.teamInfo(team.id, access);
    const allMembers = await this.allMembers(team, info);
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
      info: info && this.exportInfo(info),
    });
    return { fileName: membersExportFileName(team.name), content };
  }

  /**
   * Cột thông tin của file Excel: tên các trường, chữ trong ô theo người (ngày dd/mm/yyyy, nhãn trong ngoặc).
   * @param info  thông tin thành viên của cả nhóm
   * @returns     tên cột, ô theo id người dùng
   */
  private exportInfo(info: TeamInfo): MembersExportInfo {
    const cellsByUser = new Map<string, string[]>();
    for (const [userId, rows] of info.answersByUser) {
      const usable = usableAnswers(info.fields, rows);
      cellsByUser.set(
        userId,
        info.fields.map((field) => {
          const row = usable.get(field.id);
          if (!row) return '';
          const text = answerTextOf(row);
          const note = row.profileValue?.note;
          return `${field.kind === 'date' ? formatDate(text) : text}${note ? ` (${note})` : ''}`;
        }),
      );
    }
    return { fieldLabels: info.fields.map((field) => field.label), cellsByUser };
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
