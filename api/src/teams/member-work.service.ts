/* Khung Công việc theo thành viên (docs 08): đọc việc, thành viên của nhóm rồi đếm bằng memberWorkTable của shared; Xuất Excel dùng cùng số liệu.
   Chỉ là số liệu, đếm mọi việc của nhóm (quyền Xem thành viên đã kiểm ở TeamAccessGuard). */
import { Injectable } from '@nestjs/common';
import { MEMBER_WORK_MESSAGES, TaskRepeatSchema, memberWorkTable, type MemberWorkQuery, type MemberWorkResponse, type MemberWorkTask } from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import type { Team } from '../generated/prisma/client';
import { buildMemberWorkWorkbook, memberWorkExportFileName } from './member-work-export';
import type { MembersExportFile } from './members.service';

@Injectable()
export class MemberWorkService {
  /** @param prisma  kết nối database */
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Việc và thành viên của nhóm, dạng memberWorkTable cần: việc đã giao (Đã giao, Đang làm, Hoàn thành) và việc đang mở đăng kí, kèm người đã đăng kí (cột Lượt đăng kí).
   * @param teamId  id nhóm
   * @returns       các việc, các thành viên
   */
  private async teamWork(teamId: string): Promise<{ tasks: MemberWorkTask[]; members: { id: string; name: string }[] }> {
    const [rows, members] = await Promise.all([
      this.prisma.task.findMany({
        where: { teamId, status: { in: ['assigned', 'doing', 'done', 'signup'] } },
        select: { title: true, status: true, followerId: true, due: true, start: true, end: true, repeat: true, doers: { select: { userId: true } }, registrations: { select: { userId: true } } },
      }),
      this.prisma.member.findMany({ where: { teamId }, select: { user: { select: { id: true, name: true } } } }),
    ]);
    const tasks = rows.map((row) => ({
      title: row.title,
      status: row.status,
      followerId: row.followerId,
      doerIds: row.doers.map((doer) => doer.userId),
      registrantIds: row.registrations.map((registration) => registration.userId),
      due: row.due ? toVietnamTime(row.due) : null,
      span: row.start && row.end ? { start: toVietnamTime(row.start), end: toVietnamTime(row.end), repeat: TaskRepeatSchema.nullable().parse(row.repeat) } : null,
    }));
    return { tasks, members: members.map((member) => member.user) };
  }

  /**
   * Số liệu của khung.
   * @param teamId  id nhóm
   * @param query   các lựa chọn
   * @returns       theo MemberWorkResponseSchema
   */
  async table(teamId: string, query: MemberWorkQuery): Promise<MemberWorkResponse> {
    const { tasks, members } = await this.teamWork(teamId);
    return memberWorkTable(tasks, members, query);
  }

  /**
   * File Excel: sheet Tổng rồi mỗi việc đang chọn một sheet.
   * @param team        nhóm
   * @param query       các lựa chọn
   * @param exportedBy  họ tên người xuất
   * @returns           tên file, nội dung
   * @throws            422 chưa chọn việc nào
   */
  async export(team: Team, query: MemberWorkQuery, exportedBy: string): Promise<MembersExportFile> {
    const { tasks, members } = await this.teamWork(team.id);
    const total = memberWorkTable(tasks, members, query);
    if (!total.picks.length) throw new ApiException(422, MEMBER_WORK_MESSAGES.exportNoPick);
    const content = await buildMemberWorkWorkbook({
      teamName: team.name,
      query,
      total,
      perTask: total.picks.map((name) => ({ name, table: memberWorkTable(tasks, members, query, name) })),
      exportedBy,
      exportedAt: toVietnamTime(new Date()),
    });
    return { fileName: memberWorkExportFileName(team.name, query, total.cols[0]?.from ?? query.date), content };
  }
}
