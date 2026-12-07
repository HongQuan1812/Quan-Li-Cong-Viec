/* Đọc công việc (docs 04): việc của nhóm (thẻ Phân công), Việc của tôi, trang việc.
   Chỉ trả việc người đang xem thấy được (canSeeTask / isMyTask của shared); việc không thấy được thì như không có (404). */
import { Injectable } from '@nestjs/common';
import { TASK_MESSAGES, canSeeTask, isMyTask, type TaskAssigneesResponse, type TaskDetail, type TaskSummary, type TeamAccess } from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { TASK_DETAIL_INCLUDE, TASK_INCLUDE, TASK_ORDER_BY, teamAccessOfMember, toTaskDetail, toTaskSummary, type TaskDetailRow } from './task-rows';

@Injectable()
export class TasksService {
  /** @param prisma  đọc việc, thành viên */
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Việc của một nhóm mà mình thấy được (thẻ Phân công).
   * @param teamId  id nhóm (TeamAccessGuard đã kiểm mình ở nhóm)
   * @param access  quyền của mình ở nhóm
   * @param userId  id người đang xem
   * @returns       các việc, mới tạo lên trên
   */
  async listTeamTasks(teamId: string, access: TeamAccess, userId: string): Promise<TaskSummary[]> {
    const rows = await this.prisma.task.findMany({ where: { teamId }, include: TASK_INCLUDE, orderBy: TASK_ORDER_BY });
    return rows.map((row) => toTaskSummary(row, access)).filter((task) => canSeeTask(access, task, userId));
  }

  /**
   * Người chọn được làm người theo dõi, người thực hiện: mọi thành viên, theo thứ tự vào nhóm (như danh sách người của bản mẫu).
   * @param teamId  id nhóm
   * @returns       các thành viên
   */
  async listAssignees(teamId: string): Promise<TaskAssigneesResponse> {
    const members = await this.prisma.member.findMany({
      where: { teamId },
      select: { user: { select: { id: true, name: true } } },
      orderBy: [{ joinedAt: 'asc' }, { user: { createdAt: 'asc' } }],
    });
    return { people: members.map((member) => member.user) };
  }

  /**
   * Việc của tôi: việc mình thực hiện, theo dõi hoặc chờ mình duyệt, ở mọi nhóm của mình, kèm việc cá nhân.
   * @param userId  id người đang xem
   * @returns       các việc, mới tạo lên trên
   */
  async listMyTasks(userId: string): Promise<TaskSummary[]> {
    // Quyền của mình ở từng nhóm (kể cả nhóm cá nhân)
    const members = await this.prisma.member.findMany({ where: { userId }, include: { team: true, role: true } });
    const accessByTeam = new Map(members.map((member) => [member.teamId, teamAccessOfMember(member, userId)]));

    // Việc ở các nhóm đó, giữ việc thuộc Việc của tôi
    const rows = await this.prisma.task.findMany({ where: { teamId: { in: [...accessByTeam.keys()] } }, include: TASK_INCLUDE, orderBy: TASK_ORDER_BY });
    return rows.flatMap((row) => {
      const access = accessByTeam.get(row.teamId)!;
      const task = toTaskSummary(row, access);
      return isMyTask(access, task, userId) ? [task] : [];
    });
  }

  /**
   * Đọc một việc mình thấy được (kèm lịch sử), kèm quyền của mình ở nhóm của việc (trang việc, lưu phân công, Duyệt và giao).
   * @param taskId  id việc
   * @param userId  id người đang xem
   * @returns       dòng việc, quyền ở nhóm
   * @throws        ApiException 404 việc không có, mình không ở nhóm của việc, hoặc không thấy được
   */
  async findVisibleTask(taskId: number, userId: string): Promise<{ row: TaskDetailRow; access: TeamAccess }> {
    const row = await this.prisma.task.findUnique({ where: { id: taskId }, include: TASK_DETAIL_INCLUDE });
    const member = row && (await this.prisma.member.findUnique({ where: { teamId_userId: { teamId: row.teamId, userId } }, include: { team: true, role: true } }));
    if (!row || !member) throw new ApiException(404, TASK_MESSAGES[404]);
    const access = teamAccessOfMember(member, userId);
    if (!canSeeTask(access, toTaskSummary(row, access), userId)) throw new ApiException(404, TASK_MESSAGES[404]);
    return { row, access };
  }

  /**
   * Trang việc.
   * @param taskId  id việc
   * @param userId  id người đang xem
   * @returns       việc kèm nội dung
   * @throws        ApiException 404 (findVisibleTask)
   */
  async getTask(taskId: number, userId: string): Promise<TaskDetail> {
    const { row, access } = await this.findVisibleTask(taskId, userId);
    return toTaskDetail(row, access);
  }
}
