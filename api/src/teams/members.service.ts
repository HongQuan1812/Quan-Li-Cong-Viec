/* Thẻ Thành viên (docs 08): bảng thành viên, Xuất Excel, đổi vai trò. Quyền đã kiểm ở TeamAccessGuard.
   Bảng: tìm, lọc, sắp xếp, chia trang ở database (list-page.ts, như bảng tài khoản), rồi dựng đủ dòng của trang.
   Có quyền Xem thông tin thành viên: thêm cột Thông tin (Đủ / Thiếu N); Xuất Excel thêm cột Thông tin và mỗi trường một cột. */
import { Injectable } from '@nestjs/common';
import {
  MEMBER_LIST_DEFAULT_SORTING,
  MEMBER_MESSAGES,
  MEMBERSHIP_MESSAGES,
  activeFilterRules,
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
import { findListIds, findListPage, sortByIds, sqlCase, type ListSource } from '../common/list-page';
import { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import { Prisma, type Team, type TeamInfoField } from '../generated/prisma/client';
import { openTaskCountSql } from '../tasks/task-list-source';
import { MEMBER_INFO_INCLUDE, answerTextOf, groupAnswersByUser, missingRequiredCount, missingRequiredCountSql, usableAnswers, type MemberInfoRow } from './member-info-rows';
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
   * Thông tin thành viên của một số người (chỉ đọc khi người xem có quyền Xem thông tin thành viên).
   * @param teamId   id nhóm
   * @param access   quyền của người xem
   * @param userIds  những người cần (các dòng của trang, các dòng xuất Excel)
   * @returns        các trường, câu trả lời theo người; không có quyền: null
   */
  private async teamInfo(teamId: string, access: TeamAccess, userIds: readonly string[]): Promise<TeamInfo | null> {
    if (!canViewInfo(access)) return null;
    const [fields, answers] = await Promise.all([
      this.prisma.teamInfoField.findMany({ where: { teamId }, orderBy: { position: 'asc' } }),
      this.prisma.memberInfo.findMany({ where: { teamId, userId: { in: [...userIds] } }, include: MEMBER_INFO_INCLUDE }),
    ]);
    return { fields, answersByUser: groupAnswersByUser(answers) };
  }

  /**
   * Bảng thành viên của nhóm (cột theo MEMBER_LIST_FIELDS của shared). Cột Thông tin chỉ có giá trị khi người xem có quyền Xem thông tin thành viên
   * và nhóm có trường thông tin.
   * @param team    nhóm
   * @param access  quyền của người xem
   * @returns       nguồn của danh sách
   */
  private async listSource(team: Team, access: TeamAccess): Promise<ListSource> {
    const showInfo = canViewInfo(access) && (await this.prisma.teamInfoField.count({ where: { teamId: team.id } })) > 0;
    const missing = missingRequiredCountSql(Prisma.sql`m."teamId"`, Prisma.sql`m."userId"`);
    const info = showInfo ? Prisma.sql`(CASE WHEN ${missing} > 0 THEN 'miss' ELSE 'ok' END)` : Prisma.sql`NULL::text`;
    return {
      from: Prisma.sql`"Member" m JOIN "User" u ON u.id = m."userId" JOIN "Role" r ON r.id = m."roleId"`,
      where: Prisma.sql`m."teamId" = ${team.id}`,
      id: Prisma.sql`u.id`,
      fields: [
        { key: 'name', type: 'text', value: Prisma.sql`u.name` },
        { key: 'role', type: 'select', value: Prisma.sql`r.id`, label: Prisma.sql`r.name`, order: Prisma.sql`r.position`, optionsFromData: true },
        { key: 'openTasks', type: 'number', value: openTaskCountSql(Prisma.sql`m."teamId"`, Prisma.sql`m."userId"`) },
        { key: 'info', type: 'select', value: info, label: sqlCase(info, { miss: 'Thiếu thông tin', ok: 'Đủ thông tin' }), order: showInfo ? missing : Prisma.sql`0` },
      ],
      defaultSorting: MEMBER_LIST_DEFAULT_SORTING,
      tieBreak: Prisma.sql`u.id`,
    };
  }

  /**
   * Dựng dòng bảng của một số thành viên, theo thứ tự cho sẵn.
   * @param team     nhóm
   * @param access   quyền của người xem (cột Thông tin)
   * @param userIds  id các thành viên, theo thứ tự
   * @returns        các dòng
   */
  private async membersOf(team: Team, access: TeamAccess, userIds: readonly string[]): Promise<{ members: TeamMember[]; info: TeamInfo | null }> {
    const [rows, managerCount, info, openCounts] = await Promise.all([
      this.prisma.member.findMany({ where: { teamId: team.id, userId: { in: [...userIds] } }, include: { user: { select: { id: true, name: true, email: true } }, role: true } }),
      this.prisma.member.count({ where: { teamId: team.id, role: { permissions: { has: 'manage' } } } }),
      this.teamInfo(team.id, access, userIds),
      this.prisma.$queryRaw<{ userId: string; count: number }[]>`
        SELECT m."userId" AS "userId", ${openTaskCountSql(Prisma.sql`m."teamId"`, Prisma.sql`m."userId"`)} AS count FROM "Member" m
        WHERE m."teamId" = ${team.id} AND m."userId" IN (${userIds.length ? Prisma.join(userIds) : Prisma.sql`NULL`})`,
    ]);
    const openByUser = new Map(openCounts.map((row) => [row.userId, row.count]));
    const members = sortByIds(userIds, rows, (row) => row.userId).map(({ user, role }) => {
      const isOwner = team.ownerId === user.id;
      const isManager = role.permissions.includes('manage');
      return {
        ...user,
        role: { id: role.id, name: role.name, position: role.position },
        isOwner,
        isManager,
        openTasks: openByUser.get(user.id) ?? 0,
        removeBlock: memberBlock({ isOwner, isManager }, managerCount),
        missingInfo: info?.fields.length ? missingRequiredCount(info.fields, info.answersByUser.get(user.id) ?? []) : null,
      };
    });
    return { members, info };
  }

  /**
   * Một trang thành viên.
   * @param team       nhóm
   * @param access     quyền của người xem (cột Thông tin)
   * @param listQuery  trang, số dòng, chữ tìm, sắp xếp, lọc
   * @returns          theo TeamMembersResponseSchema
   */
  async findPage(team: Team, access: TeamAccess, listQuery: ListQuery): Promise<TeamMembersResponse> {
    const { ids, ...pageMeta } = await findListPage<string>(this.prisma, await this.listSource(team, access), listQuery);
    const { members } = await this.membersOf(team, access, ids);
    return { members, ...pageMeta };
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
    const userIds = await findListIds<string>(this.prisma, await this.listSource(team, access), listQuery);
    if (!userIds.length) throw new ApiException(422, MEMBER_MESSAGES.exportEmpty);
    const [{ members: rows, info }, memberCount] = await Promise.all([this.membersOf(team, access, userIds), this.prisma.member.count({ where: { teamId: team.id } })]);
    const content = await buildMembersWorkbook({
      teamName: team.name,
      search: listQuery.search.trim(),
      filterCount: activeFilterRules(listQuery.filters).length,
      members: rows,
      memberCount,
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
