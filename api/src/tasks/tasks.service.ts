/* Đọc công việc (docs 04): việc của nhóm (thẻ Phân công), Việc của tôi (một trang, số việc từng nhóm của danh sách), trang việc.
   Chỉ trả, chỉ đếm việc người đang xem thấy được (canSeeTask / isMyTask của shared; danh sách lọc ở database: task-list-source.ts); việc không thấy được thì như không có (404). */
import { Injectable } from '@nestjs/common';
import {
  TASK_LIST_GROUPS,
  TASK_MESSAGES,
  canApproveTask,
  canSeeAllTasks,
  canSeeTask,
  type ListQuery,
  type TaskAssigneesResponse,
  type TaskDetail,
  type TaskGroupCountsResponse,
  type TaskPageResponse,
  type TeamAccess,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { countListByField, findListPage, sortByIds, type ListSource } from '../common/list-page';
import { PrismaService } from '../common/prisma.service';
import { myTaskListSource, teamTaskListSource } from './task-list-source';
import { TASK_DETAIL_INCLUDE, TASK_INCLUDE, teamAccessOfMember, toTaskDetail, toTaskSummary, type TaskDetailRow } from './task-rows';

@Injectable()
export class TasksService {
  /** @param prisma  đọc việc, thành viên */
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Một trang việc của một nhóm mà mình thấy được (thẻ Phân công).
   * @param teamId     id nhóm (TeamAccessGuard đã kiểm mình ở nhóm)
   * @param access     quyền của mình ở nhóm
   * @param userId     id người đang xem
   * @param listQuery  trang, số dòng, lọc theo nhóm của danh sách
   * @returns          theo TaskPageResponseSchema, mới tạo lên trên
   */
  listTeamTasks(teamId: string, access: TeamAccess, userId: string, listQuery: ListQuery): Promise<TaskPageResponse> {
    return this.taskPage(this.teamSource(teamId, access, userId), listQuery, () => access);
  }

  /**
   * Số việc mình thấy được ở từng nhóm của danh sách việc của một nhóm.
   * @param teamId  id nhóm
   * @param access  quyền của mình ở nhóm
   * @param userId  id người đang xem
   * @returns       theo TaskGroupCountsResponseSchema
   */
  countTeamTasks(teamId: string, access: TeamAccess, userId: string): Promise<TaskGroupCountsResponse> {
    return this.groupCounts(this.teamSource(teamId, access, userId));
  }

  /**
   * Nguồn danh sách việc của một nhóm.
   * @param teamId  id nhóm
   * @param access  quyền của mình ở nhóm
   * @param userId  id người đang xem
   * @returns       nguồn
   */
  private teamSource(teamId: string, access: TeamAccess, userId: string): ListSource {
    return teamTaskListSource(teamId, userId, canSeeAllTasks(access), canApproveTask(access));
  }

  /**
   * Một trang việc: id các việc ở database, rồi đọc đủ dòng.
   * @param source     nguồn danh sách việc
   * @param listQuery  trang, số dòng, lọc
   * @param accessOf   quyền của người xem ở nhóm của việc
   * @returns          theo TaskPageResponseSchema
   */
  private async taskPage(source: ListSource, listQuery: ListQuery, accessOf: (teamId: string) => TeamAccess): Promise<TaskPageResponse> {
    const { ids, ...pageMeta } = await findListPage<number>(this.prisma, source, listQuery);
    const rows = await this.prisma.task.findMany({ where: { id: { in: ids } }, include: TASK_INCLUDE });
    return { tasks: sortByIds(ids, rows, (row) => row.id).map((row) => toTaskSummary(row, accessOf(row.teamId))), ...pageMeta };
  }

  /**
   * Số việc ở từng nhóm của danh sách; nhóm không có việc nào là 0.
   * @param source  nguồn danh sách việc
   * @returns       theo TaskGroupCountsResponseSchema
   */
  private async groupCounts(source: ListSource): Promise<TaskGroupCountsResponse> {
    const counted = await countListByField(this.prisma, source, 'group');
    return { counts: Object.fromEntries(TASK_LIST_GROUPS.map((group) => [group, counted[group] ?? 0])) as TaskGroupCountsResponse['counts'] };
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
   * Một trang Việc của tôi: việc mình thực hiện, theo dõi hoặc chờ mình duyệt, ở mọi nhóm của mình, kèm việc cá nhân.
   * @param userId     id người đang xem
   * @param listQuery  trang, số dòng, lọc theo nhóm của danh sách
   * @returns          theo TaskPageResponseSchema, mới tạo lên trên
   */
  async listMyTasks(userId: string, listQuery: ListQuery): Promise<TaskPageResponse> {
    const { source, accessByTeam } = await this.mySource(userId);
    return this.taskPage(source, listQuery, (teamId) => accessByTeam.get(teamId)!);
  }

  /**
   * Số việc ở từng nhóm của danh sách Việc của tôi.
   * @param userId  id người đang xem
   * @returns       theo TaskGroupCountsResponseSchema
   */
  async countMyTasks(userId: string): Promise<TaskGroupCountsResponse> {
    return this.groupCounts((await this.mySource(userId)).source);
  }

  /**
   * Nguồn danh sách Việc của tôi, kèm quyền của mình ở từng nhóm (kể cả nhóm cá nhân).
   * @param userId  id người đang xem
   * @returns       nguồn, quyền theo id nhóm
   */
  private async mySource(userId: string): Promise<{ source: ListSource; accessByTeam: Map<string, TeamAccess> }> {
    const members = await this.prisma.member.findMany({ where: { userId }, include: { team: true, role: true } });
    const accessByTeam = new Map(members.map((member) => [member.teamId, teamAccessOfMember(member, userId)]));
    const approveTeamIds = [...accessByTeam].filter(([, access]) => canApproveTask(access)).map(([teamId]) => teamId);
    return { source: myTaskListSource(userId, [...accessByTeam.keys()], approveTeamIds), accessByTeam };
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
