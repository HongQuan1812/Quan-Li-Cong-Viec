/* Đọc công việc (docs 04): việc của nhóm (thẻ Phân công), Việc của tôi (một trang, số việc từng nhóm của danh sách, số việc từng nhóm công việc,
   thống kê Theo trạng thái / Theo nhóm), Công việc gắn nguồn này (trang nguồn, docs 06), trang việc.
   Chỉ trả, chỉ đếm việc người đang xem thấy được (canSeeTask / isMyTask của shared; danh sách lọc ở database: task-list-source.ts); việc không thấy được thì như không có (404). */
import { Injectable } from '@nestjs/common';
import {
  SOURCE_GROUP_MESSAGES,
  SOURCE_MESSAGES,
  TASK_LIST_GROUPS,
  TASK_LOAD_STATUSES,
  TASK_MESSAGES,
  TASK_STATUSES,
  canApproveTask,
  canSeeAllTasks,
  canSeeTask,
  type ListQuery,
  type TaskAssigneesResponse,
  type TaskCalendarRange,
  type TaskCalendarResponse,
  type TaskDetail,
  type TaskGroupCountsResponse,
  type TaskLink,
  type TaskListGroup,
  type TaskPageResponse,
  type TaskStatsResponse,
  type TaskTeamLoad,
  type TeamAccess,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { countListByField, filterOptionsOf, findListIds, findListPage, sortByIds, type ListCriteria, type ListSource } from '../common/list-page';
import { PrismaService } from '../common/prisma.service';
import { accessByTeamOf, groupViewById, sourceViewById } from '../sources/source-access';
import { countTeamLoads, linkedTaskListSource, myTaskListSource, teamTaskListSource, withCalendarRange, withListGroup } from './task-list-source';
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
   * @param listQuery  trang, số dòng, tìm, sắp xếp, lọc
   * @param group      nhóm của danh sách (Cần thực hiện, Quá hạn…); cả danh sách: undefined
   * @returns          theo TaskPageResponseSchema, chưa sắp xếp thì mới tạo lên trên
   */
  listTeamTasks(teamId: string, access: TeamAccess, userId: string, listQuery: ListQuery, group: TaskListGroup | undefined): Promise<TaskPageResponse> {
    return this.taskPage(this.teamSource(teamId, access, userId), { ...listQuery, filters: withListGroup(listQuery.filters, group) }, () => access, userId);
  }

  /**
   * Số việc mình thấy được, khớp lọc, ở từng nhóm của danh sách việc của một nhóm.
   * @param teamId    id nhóm
   * @param access    quyền của mình ở nhóm
   * @param userId    id người đang xem
   * @param criteria  tìm, lọc
   * @returns         theo TaskGroupCountsResponseSchema
   */
  countTeamTasks(teamId: string, access: TeamAccess, userId: string, criteria: ListCriteria): Promise<TaskGroupCountsResponse> {
    return this.groupCounts(this.teamSource(teamId, access, userId), criteria);
  }

  /**
   * Cách xem Lịch của thẻ Phân công: việc mình thấy được ở nhóm, khớp tìm, lọc, chạm khoảng ngày.
   * @param teamId     id nhóm
   * @param access     quyền của mình ở nhóm
   * @param userId     id người đang xem
   * @param listQuery  tìm, lọc (trang bỏ qua)
   * @param range      khoảng ngày
   * @returns          theo TaskCalendarResponseSchema
   */
  teamTaskCalendar(teamId: string, access: TeamAccess, userId: string, listQuery: ListQuery, range: TaskCalendarRange): Promise<TaskCalendarResponse> {
    return this.calendarTasks(withCalendarRange(this.teamSource(teamId, access, userId), range), listQuery, () => access, userId);
  }

  /**
   * Khung Theo trạng thái của thẻ Phân công: mọi việc mình thấy ở nhóm, không theo lọc.
   * @param teamId  id nhóm
   * @param access  quyền của mình ở nhóm
   * @param userId  id người đang xem
   * @returns       theo TaskStatsResponseSchema (không có khung Theo nhóm)
   */
  async teamTaskStats(teamId: string, access: TeamAccess, userId: string): Promise<TaskStatsResponse> {
    const statuses = await this.statusCounts(this.teamSource(teamId, access, userId));
    return { statuses, showsProposed: canApproveTask(access) || canSeeAllTasks(access), teams: [] };
  }

  /**
   * Số việc mình thấy được ở từng nhóm công việc của một nhóm (khung Theo nhóm công việc của thẻ Phân công).
   * @param teamId  id nhóm
   * @param access  quyền của mình ở nhóm
   * @param userId  id người đang xem
   * @returns       số việc theo id nhóm công việc; chưa có nhóm công việc: khóa ''
   */
  countTeamTasksByWorkGroup(teamId: string, access: TeamAccess, userId: string): Promise<Record<string, number>> {
    return countListByField(this.prisma, this.teamSource(teamId, access, userId), 'workGroup');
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
   * @param userId     id người đang xem
   * @returns          theo TaskPageResponseSchema
   */
  private async taskPage(source: ListSource, listQuery: ListQuery, accessOf: (teamId: string) => TeamAccess, userId: string): Promise<TaskPageResponse> {
    const { ids, ...pageMeta } = await findListPage<number>(this.prisma, source, listQuery);
    const rows = await this.prisma.task.findMany({ where: { id: { in: ids } }, include: TASK_INCLUDE });
    return { tasks: sortByIds(ids, rows, (row) => row.id).map((row) => toTaskSummary(row, accessOf(row.teamId), userId)), ...pageMeta };
  }

  /**
   * Mọi việc của nguồn khớp tìm, lọc (cách xem Lịch, không phân trang).
   * @param source     nguồn danh sách việc, đã giới hạn khoảng ngày
   * @param listQuery  tìm, lọc
   * @param accessOf   quyền của người xem ở nhóm của việc
   * @param userId     id người đang xem
   * @returns          theo TaskCalendarResponseSchema
   */
  private async calendarTasks(source: ListSource, listQuery: ListQuery, accessOf: (teamId: string) => TeamAccess, userId: string): Promise<TaskCalendarResponse> {
    const ids = await findListIds<number>(this.prisma, source, listQuery);
    const rows = await this.prisma.task.findMany({ where: { id: { in: ids } }, include: TASK_INCLUDE });
    return { tasks: sortByIds(ids, rows, (row) => row.id).map((row) => toTaskSummary(row, accessOf(row.teamId), userId)) };
  }

  /**
   * Số việc khớp lọc ở từng nhóm của danh sách; nhóm không có việc nào là 0.
   * @param source    nguồn danh sách việc
   * @param criteria  tìm, lọc
   * @returns         theo TaskGroupCountsResponseSchema
   */
  private async groupCounts(source: ListSource, criteria: ListCriteria): Promise<TaskGroupCountsResponse> {
    const [counted, filterOptions] = await Promise.all([countListByField(this.prisma, source, 'group', criteria), filterOptionsOf(this.prisma, source)]);
    return { counts: Object.fromEntries(TASK_LIST_GROUPS.map((group) => [group, counted[group] ?? 0])) as TaskGroupCountsResponse['counts'], filterOptions };
  }

  /**
   * Số việc mình thấy được theo trạng thái hiện (khung Theo trạng thái); trạng thái không có việc nào là 0.
   * @param source  nguồn danh sách việc
   * @returns       số việc theo trạng thái
   */
  private async statusCounts(source: ListSource): Promise<TaskStatsResponse['statuses']> {
    const counted = await countListByField(this.prisma, source, 'status');
    return Object.fromEntries(TASK_STATUSES.map((status) => [status, counted[status] ?? 0])) as TaskStatsResponse['statuses'];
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
   * @param listQuery  trang, số dòng, tìm, sắp xếp, lọc
   * @param group      nhóm của danh sách; cả danh sách: undefined
   * @returns          theo TaskPageResponseSchema, chưa sắp xếp thì mới tạo lên trên
   */
  async listMyTasks(userId: string, listQuery: ListQuery, group: TaskListGroup | undefined): Promise<TaskPageResponse> {
    const { source, accessByTeam } = await this.mySource(userId);
    return this.taskPage(source, { ...listQuery, filters: withListGroup(listQuery.filters, group) }, (teamId) => accessByTeam.get(teamId)!, userId);
  }

  /**
   * Cách xem Lịch của Việc của tôi: việc của tôi khớp tìm, lọc, chạm khoảng ngày.
   * @param userId     id người đang xem
   * @param listQuery  tìm, lọc (trang bỏ qua)
   * @param range      khoảng ngày
   * @returns          theo TaskCalendarResponseSchema
   */
  async myTaskCalendar(userId: string, listQuery: ListQuery, range: TaskCalendarRange): Promise<TaskCalendarResponse> {
    const { source, accessByTeam } = await this.mySource(userId);
    return this.calendarTasks(withCalendarRange(source, range), listQuery, (teamId) => accessByTeam.get(teamId)!, userId);
  }

  /**
   * Khung Theo trạng thái, Theo nhóm của Việc của tôi: mọi việc của tôi, không theo lọc.
   * Theo nhóm: mỗi nhóm mình ở (kể cả Cá nhân) một thẻ; nhiều việc trước, bằng nhau thì nhiều Quá hạn trước, rồi theo tên.
   * @param userId  id người đang xem
   * @returns       theo TaskStatsResponseSchema
   */
  async myTaskStats(userId: string): Promise<TaskStatsResponse> {
    const { source, accessByTeam, members } = await this.mySource(userId);
    const [statuses, loadRows] = await Promise.all([this.statusCounts(source), countTeamLoads(this.prisma, source, userId)]);

    // Mỗi nhóm một thẻ, đủ các trạng thái
    const teams: TaskTeamLoad[] = members.map(({ team }) => ({
      team: { id: team.id, name: team.personal ? 'Cá nhân' : team.name, personal: team.personal },
      counts: Object.fromEntries(TASK_LOAD_STATUSES.map((status) => [status, 0])) as TaskTeamLoad['counts'],
    }));
    for (const row of loadRows) {
      const load = teams.find((candidate) => candidate.team.id === row.teamId);
      if (load) load.counts[row.status] = row.count;
    }
    const totalOf = (load: TaskTeamLoad) => TASK_LOAD_STATUSES.reduce((sum, status) => sum + load.counts[status], 0);
    teams.sort((a, b) => totalOf(b) - totalOf(a) || b.counts.late - a.counts.late || a.team.name.localeCompare(b.team.name, 'vi'));

    // Chờ duyệt: có quyền Duyệt và giao việc hoặc Xem mọi việc ở một nhóm thật (nhóm cá nhân không có việc Chờ duyệt)
    const showsProposed = [...accessByTeam.values()].some((access) => !access.personal && (canApproveTask(access) || canSeeAllTasks(access)));
    return { statuses, showsProposed, teams };
  }

  /**
   * Số việc khớp lọc ở từng nhóm của danh sách Việc của tôi.
   * @param userId    id người đang xem
   * @param criteria  tìm, lọc (vd theo nhóm công việc của tôi)
   * @returns         theo TaskGroupCountsResponseSchema
   */
  async countMyTasks(userId: string, criteria: ListCriteria): Promise<TaskGroupCountsResponse> {
    return this.groupCounts((await this.mySource(userId)).source, criteria);
  }

  /**
   * Số việc ở Việc của tôi theo từng nhóm công việc của tôi (khung Theo nhóm công việc của Việc của tôi).
   * @param userId  id người đang xem
   * @returns       số việc theo id nhóm công việc; chưa có nhóm công việc: khóa ''
   */
  async countMyTasksByWorkGroup(userId: string): Promise<Record<string, number>> {
    return countListByField(this.prisma, (await this.mySource(userId)).source, 'workGroup');
  }

  /**
   * Nguồn danh sách Việc của tôi, kèm quyền của mình ở từng nhóm (kể cả nhóm cá nhân).
   * @param userId  id người đang xem
   * @returns       nguồn, quyền theo id nhóm
   */
  private async mySource(userId: string) {
    const members = await this.prisma.member.findMany({ where: { userId }, include: { team: true, role: true } });
    const accessByTeam = new Map(members.map((member) => [member.teamId, teamAccessOfMember(member, userId)]));
    const approveTeamIds = [...accessByTeam].filter(([, access]) => canApproveTask(access)).map(([teamId]) => teamId);
    return { source: myTaskListSource(userId, [...accessByTeam.keys()], approveTeamIds), accessByTeam, members };
  }

  /**
   * Nguồn danh sách Công việc gắn nguồn này / Công việc của tổ hợp, kèm quyền của mình ở từng nhóm.
   * @param link    nguồn hoặc tổ hợp
   * @param userId  id người đang xem
   * @returns       nguồn danh sách, quyền theo id nhóm
   * @throws        ApiException 404 không có nguồn / tổ hợp, hoặc mình không xem được
   */
  private async linkedSource(link: TaskLink, userId: string) {
    const accessByTeam = await accessByTeamOf(this.prisma, userId);
    if ('groupId' in link) {
      if (!(await groupViewById(this.prisma, link.groupId, userId))) throw new ApiException(404, SOURCE_GROUP_MESSAGES[404]);
    } else if (!(await sourceViewById(this.prisma, link.sourceId, userId))) throw new ApiException(404, SOURCE_MESSAGES[404]);
    return { source: linkedTaskListSource(link, userId, accessByTeam), accessByTeam };
  }

  /**
   * Một trang Công việc gắn nguồn này (trang nguồn) / Công việc của tổ hợp: việc mình thấy được, ở mọi nhóm của mình.
   * @param link       nguồn hoặc tổ hợp
   * @param userId     id người đang xem
   * @param listQuery  trang, số dòng, tìm, sắp xếp, lọc
   * @param group      nhóm của danh sách; cả danh sách: undefined
   * @returns          theo TaskPageResponseSchema
   */
  async listLinkedTasks(link: TaskLink, userId: string, listQuery: ListQuery, group: TaskListGroup | undefined): Promise<TaskPageResponse> {
    const { source, accessByTeam } = await this.linkedSource(link, userId);
    return this.taskPage(source, { ...listQuery, filters: withListGroup(listQuery.filters, group) }, (teamId) => accessByTeam.get(teamId)!, userId);
  }

  /**
   * Số việc khớp lọc ở từng nhóm của Công việc gắn nguồn này / Công việc của tổ hợp.
   * @param link      nguồn hoặc tổ hợp
   * @param userId    id người đang xem
   * @param criteria  tìm, lọc
   * @returns         theo TaskGroupCountsResponseSchema
   */
  async countLinkedTasks(link: TaskLink, userId: string, criteria: ListCriteria): Promise<TaskGroupCountsResponse> {
    return this.groupCounts((await this.linkedSource(link, userId)).source, criteria);
  }

  /**
   * Cách xem Lịch của Công việc gắn nguồn này / Công việc của tổ hợp.
   * @param link       nguồn hoặc tổ hợp
   * @param userId     id người đang xem
   * @param listQuery  tìm, lọc
   * @param range      khoảng ngày
   * @returns          theo TaskCalendarResponseSchema
   */
  async linkedTaskCalendar(link: TaskLink, userId: string, listQuery: ListQuery, range: TaskCalendarRange): Promise<TaskCalendarResponse> {
    const { source, accessByTeam } = await this.linkedSource(link, userId);
    return this.calendarTasks(withCalendarRange(source, range), listQuery, (teamId) => accessByTeam.get(teamId)!, userId);
  }

  /**
   * Theo trạng thái của Công việc gắn nguồn này / Công việc của tổ hợp (lựa chọn cột Trạng thái của bộ lọc); không có khung Theo nhóm.
   * @param link      nguồn hoặc tổ hợp
   * @param userId    id người đang xem
   * @returns         theo TaskStatsResponseSchema (teams rỗng)
   */
  async linkedTaskStats(link: TaskLink, userId: string): Promise<TaskStatsResponse> {
    const { source, accessByTeam } = await this.linkedSource(link, userId);
    const showsProposed = [...accessByTeam.values()].some((access) => !access.personal && (canApproveTask(access) || canSeeAllTasks(access)));
    return { statuses: await this.statusCounts(source), showsProposed, teams: [] };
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
    if (!canSeeTask(access, toTaskSummary(row, access, userId), userId)) throw new ApiException(404, TASK_MESSAGES[404]);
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
    return toTaskDetail(row, access, userId);
  }
}
