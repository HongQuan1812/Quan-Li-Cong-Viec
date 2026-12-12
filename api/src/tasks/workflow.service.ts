/* Vòng đời công việc (docs 04): mọi lần đổi trạng thái việc đi qua đây (như forms/workflow.service.ts của Cổng).
   Mỗi thao tác ghi một sự kiện vào Lịch sử (TaskEvent) cùng lúc đổi việc.
   Thêm việc (lặp lại thì một việc cho cả đợt hoặc mỗi buổi một việc; ô Tag: resolveTagInputs của tags/tag-lists) · khung Phân công của việc Chờ duyệt: lưu, Duyệt và giao · tiếp nhận ·
   báo xong, xác nhận hoàn thành · sửa, đổi người, xóa (sửa, đổi người không ghi Lịch sử, như bản mẫu) · báo cáo tiến độ (mục riêng, không vào Lịch sử) ·
   người rời nhóm: việc về Chờ duyệt (sendBackToPending, MembershipsService gọi), giao lại ở khung Phân công ·
   Chốt người (docs 05): đề xuất người cho các việc đã hết hạn đăng kí của nhóm, giao các việc đã chốt.
   Thao tác xong thì báo tin cho người liên quan (TaskNotices, docs 12 mục Gửi tin): thêm việc, duyệt và giao, đổi người, báo xong, Chốt người. */
import { Injectable } from '@nestjs/common';
import {
  TASK_ACCEPT_EVENT,
  TAG_MESSAGES,
  TASK_MESSAGES,
  canEditTaskTags,
  allTaskDoersFinished,
  arrangeReason,
  planArrangement,
  type ArrangePlan,
  type ArrangeTasksRequest,
  type ArrangeTasksResponse,
  type TaskArrangeResponse,
  allTaskPeopleAccepted,
  canAcceptTask,
  canApproveTask,
  canCompleteTask,
  canDeleteTask,
  canEditTask,
  canFinishAndCompleteTask,
  canEditTaskPlan,
  canFinishTask,
  canMarkTaskRead,
  canReassignTask,
  canRegisterTask,
  canUnregisterTask,
  canReportTask,
  reassignTaskPeople,
  taskCreateErrors,
  taskCreateMode,
  taskDueOf,
  taskEditErrors,
  taskOccurrences,
  taskPeopleErrors,
  taskPlanErrors,
  taskReportErrors,
  taskSpanDue,
  type CreateTaskRequest,
  type AddTaskReportRequest,
  type CreateTaskResponse,
  type EditTaskRequest,
  type TaskAcceptRole,
  type TaskDetail,
  type TaskEventKind,
  type TaskPeople,
  type TaskPlan,
  type TaskStoredStatus,
  type TaskTime,
  type TaskSummary,
  type TeamAccess,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { fromVietnamTime, toVietnamTime } from '../common/vietnam-time';
import { DriveFilesService } from '../drive/drive-files.service';
import { FilesService, type NewFile, type UploadedFile } from '../files/files.service';
import { TaskNotices } from '../notify/task-notices';
import { Prisma, type FileObject } from '../generated/prisma/client';
import { personalTeamId } from '../teams/personal-team';
import { MEMBER_ACCESS_INCLUDE, TASK_DETAIL_INCLUDE, TASK_INCLUDE, pendingRegiveOf, teamAccessOfMember, toTaskDetail, toTaskSummary, type TaskDetailRow, type TaskRow } from './task-rows';
import { checkTaskFile, checkTaskSourceChoice, removeStrayCites, taskSourceLinks } from './task-sources';
import { TasksService } from './tasks.service';
import { resolveTagInputs } from '../tags/tag-lists';

/** Một sự kiện sắp ghi vào Lịch sử. */
interface TaskEventInput {
  kind: TaskEventKind;
  byId: string;
  at: Date;
}

/** Cột của việc lấy từ phân công, thời gian (người thực hiện ghi riêng ở bảng TaskDoer). */
interface PlanColumns {
  followerId: string | null;
  doerIds: string[];
  due: Date | null;
  start: Date | null;
  end: Date | null;
  allDay: boolean;
  repeat: Prisma.InputJsonValue | typeof Prisma.DbNull;
  need: number | null;
  closeAt: Date | null;
}

/** Cột thời gian của việc. */
type TimeColumns = Pick<PlanColumns, 'due' | 'start' | 'end' | 'allDay' | 'repeat'>;

/**
 * Đổi ô Thời gian (đã kiểm) sang cột của việc: khung thời gian thì hạn chót là lúc kết thúc (lặp lại: lúc kết thúc của lần cuối);
 * hạn chót Cả ngày: hết ngày đó (23:59).
 * @param time  ô Thời gian
 * @returns     cột thời gian
 */
function timeColumns(time: TaskTime): TimeColumns {
  const span = time.timeKind === 'span';
  return {
    due: fromVietnamTime(span ? taskSpanDue(time) : taskDueOf(time.due, time.allDay)),
    start: span ? fromVietnamTime(time.start) : null,
    end: span ? fromVietnamTime(time.end) : null,
    allDay: time.allDay,
    repeat: span && time.repeat ? time.repeat : Prisma.DbNull,
  };
}

/**
 * Đổi phân công, thời gian (đã kiểm) sang cột của việc: ô của cách không chọn bỏ đi.
 * Cho tự đăng kí: không có người thực hiện (thành viên đăng kí sau khi duyệt).
 * @param plan  phân công, thời gian
 * @returns     cột của việc
 */
function planColumns(plan: TaskPlan): PlanColumns {
  const signup = plan.assignMode === 'signup';
  return {
    followerId: plan.followerId || null,
    doerIds: signup ? [] : plan.doerIds,
    ...timeColumns(plan),
    need: signup ? plan.need : null,
    closeAt: signup ? fromVietnamTime(plan.closeAt) : null,
  };
}

/**
 * Trạng thái sau khi đổi người (reassignTaskPeople): người mới chưa có mốc.
 * @param task    việc trước khi đổi
 * @param people  người theo dõi, người thực hiện mới
 * @returns       Đang làm nếu đủ người tiếp nhận, không thì Đã giao
 */
const reassignedStatus = (task: TaskSummary, people: TaskPeople) =>
  reassignTaskPeople(
    task,
    people.followerId,
    people.doerIds.map((doerId) => ({ user: { id: doerId }, acceptedAt: null, finishedAt: null })),
  ).status;

/**
 * Ghi người thực hiện mà giữ mốc của người còn giữ (đổi người; lưu khung Phân công của việc đang chờ giao lại): người còn giữ giữ nguyên dòng (mốc tiếp nhận, báo xong), chỉ đổi thứ tự;
 * người bị bỏ xóa; người mới thêm, chưa tiếp nhận.
 * @param taskId   id việc
 * @param doerIds  người thực hiện mới, theo thứ tự chọn
 * @returns        phần doers của cột đổi
 */
const keepDoersData = (taskId: number, doerIds: readonly string[]) => ({
  deleteMany: { userId: { notIn: [...doerIds] } },
  upsert: doerIds.map((userId, position) => ({ where: { taskId_userId: { taskId, userId } }, update: { position }, create: { userId, position } })),
});

/**
 * Cột đổi khi đổi người của việc đã giao (reassignTaskPeople): người theo dõi vẫn là người cũ thì giữ mốc tiếp nhận, người mới thì bỏ; người thực hiện như keepDoersData.
 * @param task    việc vừa đọc lại (trong khóa)
 * @param people  người mới (đã kiểm đủ người, đều ở nhóm)
 * @returns       cột đổi, kèm trạng thái mới
 */
function reassignData(task: TaskSummary, people: TaskPeople): Prisma.TaskUpdateInput {
  return {
    follower: { connect: { id: people.followerId } },
    ...(task.follower?.id === people.followerId ? {} : { followerAcceptedAt: null }),
    status: reassignedStatus(task, people),
    doers: keepDoersData(task.id, people.doerIds),
  };
}

/**
 * Người rời nhóm (tự rời, được duyệt rời, bị bỏ; docs 04, mục Người rời nhóm; sendBackToPending của bản mẫu), gọi trong transaction rời nhóm:
 * việc đã giao chưa xong có người đó (theo dõi / thực hiện) về Chờ duyệt, ghi lần giao lại và dòng Về Chờ duyệt ở Lịch sử; việc đang chờ giao lại thì gộp vào lần đang chờ.
 * Người còn lại giữ nguyên mốc. Việc Chờ duyệt thường có người đó ở khung Dự kiến giao việc: chỉ bỏ người đó khỏi khung.
 * @param transaction  transaction rời nhóm
 * @param teamId       nhóm
 * @param userId       người rời
 * @returns            các việc vừa về Chờ duyệt (không tính việc đang chờ giao lại, việc Chờ duyệt thường), để báo tin
 */
export async function sendBackToPending(transaction: Prisma.TransactionClient, teamId: string, userId: string): Promise<number[]> {
  const now = new Date();
  const tasks = await transaction.task.findMany({
    where: { teamId, status: { in: ['proposed', 'assigned', 'doing'] }, OR: [{ followerId: userId }, { doers: { some: { userId } } }] },
    select: {
      id: true,
      status: true,
      followerId: true,
      doers: { where: { userId }, select: { userId: true } },
      regives: { where: { doneAt: null }, select: { id: true, _count: { select: { gone: true } } } },
    },
  });

  const sentBackIds: number[] = [];
  for (const task of tasks) {
    // Bỏ người đó khỏi việc (việc Chờ duyệt thường: khỏi khung Dự kiến giao việc)
    const wasFollower = task.followerId === userId;
    const leaveTask: Prisma.TaskUncheckedUpdateInput = {
      ...(wasFollower ? { followerId: null, followerAcceptedAt: null } : {}),
      doers: { deleteMany: { userId } },
    };
    const pending = task.regives[0];
    if (task.status === 'proposed' && !pending) {
      await transaction.task.update({ where: { id: task.id }, data: leaveTask });
      continue;
    }

    // Người đã rời: phần thực hiện trước, phần theo dõi sau; gộp vào lần giao lại đang chờ, hoặc mở lần mới kèm dòng Lịch sử
    const roles = [...(task.doers.length ? (['do'] as const) : []), ...(wasFollower ? (['follow'] as const) : [])];
    const firstPosition = pending?._count.gone ?? 0;
    const gone = roles.map((role, index) => ({ userId, role, position: firstPosition + index }));
    await transaction.task.update({
      where: { id: task.id },
      data: {
        ...leaveTask,
        status: 'proposed',
        regives: pending
          ? { update: { where: { id: pending.id }, data: { gone: { create: gone } } } }
          : { create: { at: now, gone: { create: gone }, event: { create: { taskId: task.id, kind: 'sendBack', at: now } } } },
      },
    });
    if (!pending) sentBackIds.push(task.id);
  }
  return sentBackIds;
}

/**
 * Các việc chờ chốt người của nhóm (closedSignups của bản mẫu: đang mở đăng kí, đã hết hạn đăng kí) và đề xuất người (planArrangement).
 * Số buổi đã được xếp từ trước: việc đã giao (Đã giao, Đang làm, Hoàn thành) cùng đầu việc, cùng tháng (tháng của lúc bắt đầu; việc hạn chót: của hạn chót) có người đó thực hiện.
 * @param prisma  database (hoặc transaction Chốt người)
 * @param teamId  nhóm
 * @param now     giờ xét hết hạn đăng kí
 * @returns       các việc, đề xuất từng việc (ca sớm nhất trước)
 */
async function arrangementOf(prisma: Prisma.TransactionClient, teamId: string, now: Date): Promise<{ rows: Map<number, TaskRow>; plans: ArrangePlan[] }> {
  const rows = await prisma.task.findMany({ where: { teamId, status: 'signup', closeAt: { lte: now } }, include: TASK_INCLUDE });
  const monthOf = (task: { start: Date | null; due: Date | null; createdAt: Date }) => toVietnamTime(task.start ?? task.due ?? task.createdAt).slice(0, 7);

  // Số buổi đã được xếp của từng người, theo đầu việc, tháng
  const seriesNames = [...new Set(rows.flatMap((row) => (row.series ? [row.series] : [])))];
  const assigned = seriesNames.length
    ? await prisma.task.findMany({
        where: { teamId, series: { in: seriesNames }, status: { in: ['assigned', 'doing', 'done'] } },
        select: { series: true, start: true, due: true, createdAt: true, doers: { select: { userId: true } } },
      })
    : [];
  const shiftCounts = new Map<string, number>();
  assigned.forEach((task) =>
    task.doers.forEach(({ userId }) => {
      const key = `${userId}|${task.series}|${monthOf(task)}`;
      shiftCounts.set(key, (shiftCounts.get(key) ?? 0) + 1);
    }),
  );

  const slots = rows.map((row) => ({
    id: row.id,
    series: row.series,
    when: toVietnamTime(row.start ?? row.due ?? row.createdAt),
    need: row.need ?? 1,
    registrations: row.registrations.map((registration) => ({ userId: registration.user.id, at: toVietnamTime(registration.at) })),
  }));
  const plans = planArrangement(slots, (userId, slot) => (slot.series ? (shiftCounts.get(`${userId}|${slot.series}|${slot.when.slice(0, 7)}`) ?? 0) : 0));
  return { rows: new Map(rows.map((row) => [row.id, row])), plans };
}

@Injectable()
export class WorkflowService {
  /**
   * @param prisma             ghi việc, đọc thành viên
   * @param tasksService       đọc việc mình thấy được
   * @param filesService       lưu tệp đính kèm báo cáo, tệp riêng của việc, dọn tệp khi xóa việc
   * @param driveFiles         kiểm tệp riêng chọn trên Google Drive
   * @param taskNotices        báo tin cho người liên quan
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasksService: TasksService,
    private readonly filesService: FilesService,
    private readonly driveFiles: DriveFilesService,
    private readonly taskNotices: TaskNotices,
  ) {}

  /**
   * Thêm việc vào một nhóm (docs 04, mục Thêm việc). Việc vào đâu theo quyền (taskCreateMode):
   * chỉ Thêm việc → Chờ duyệt, phân công đã chọn (không bắt buộc) chờ duyệt mới có hiệu lực ·
   * có Duyệt và giao → giao ngay cho người đã chọn, hoặc mở đăng kí ngay · nhóm cá nhân → mình làm, mình theo dõi.
   * Việc giao ngay: người thêm tự nhận phần của mình (là người thực hiện thì đã tiếp nhận, là người theo dõi thì đã tiếp nhận theo dõi); ai cũng đã tiếp nhận thì vào thẳng Đang làm.
   * Lặp lại, Tạo thành mỗi buổi một việc: mỗi lần lặp một việc riêng (không lặp), cùng đầu việc là tên công việc; việc cho tự đăng kí cũng có đầu việc.
   * Tệp riêng lưu cùng giao dịch với việc; mỗi buổi một việc thì các việc dùng chung tệp.
   * @param teamId     nhóm của việc
   * @param access     quyền của người thêm ở nhóm (đã có quyền Thêm việc)
   * @param userId     người thêm
   * @param taskInput  dữ liệu form
   * @param upload     tệp riêng tải lên; không có: null
   * @returns          các việc vừa thêm, theo thứ tự buổi
   * @throws           ApiException 422 ô sai, người được chọn không ở nhóm, nhóm công việc không thuộc nhóm, nguồn nhóm không dùng được, tệp riêng sai ·
   *                   403 tạo nhóm công việc mới, gắn nguồn / tệp riêng mà thiếu quyền
   */
  async createTask(teamId: string, access: TeamAccess, userId: string, taskInput: CreateTaskRequest, upload: UploadedFile | null = null): Promise<CreateTaskResponse> {
    // Nhóm cá nhân: luôn giao cho mình, bỏ qua phân công gửi lên
    const mode = taskCreateMode(access);
    const plan: TaskPlan = mode === 'personal' ? { ...taskInput, assignMode: 'assign', followerId: userId, doerIds: [userId] } : taskInput;

    // Kiểm các ô như form, người được chọn phải ở nhóm
    const firstError = Object.values(taskCreateErrors({ ...taskInput, ...plan }, mode === 'assign', toVietnamTime(new Date())))[0];
    if (firstError) throw new ApiException(422, firstError);
    const columns = planColumns(plan);
    await this.assertMembers(teamId, columns);
    const { sourceIds, groupId } = await checkTaskSourceChoice(this.prisma, teamId, access, userId, taskInput);
    const taskFile = await checkTaskFile(this.driveFiles, access, userId, taskInput, upload, false);
    const newFile = taskFile.keep ? null : taskFile.newFile;
    const tagIds = await resolveTagInputs(this.prisma, teamId, 'task', taskInput.tags, canEditTaskTags(access), TAG_MESSAGES.editForbidden.task);

    // Mốc tiếp nhận của người thêm (chỉ việc giao ngay), trạng thái lúc thêm
    const now = new Date();
    const nowText = toVietnamTime(now);
    const selfAccepts = (personId: string | null) => mode !== 'propose' && plan.assignMode === 'assign' && personId === userId;
    const accepted = allTaskPeopleAccepted({
      followerAcceptedAt: selfAccepts(columns.followerId) ? nowText : null,
      doers: columns.doerIds.map((doerId) => ({ user: { id: doerId }, acceptedAt: selfAccepts(doerId) ? nowText : null, finishedAt: null })),
    });
    const status: TaskStoredStatus = mode === 'propose' ? 'proposed' : plan.assignMode === 'signup' ? 'signup' : accepted ? 'doing' : 'assigned';

    // Lịch sử: thêm việc (chờ duyệt / tạo và giao / mở đăng kí), rồi người thêm tự tiếp nhận phần của mình
    const event = (kind: TaskEventKind): TaskEventInput => ({ kind, byId: userId, at: now });
    const events = [
      event(mode === 'propose' ? 'propose' : plan.assignMode === 'signup' ? 'createSignup' : 'createAssign'),
      ...(selfAccepts(columns.followerId) ? [event('acceptFollow')] : []),
      ...(columns.doerIds.some(selfAccepts) ? [event('acceptDo')] : []),
    ];

    // Các việc tạo thành: mỗi buổi một việc (khung thời gian của buổi, hạn chót là lúc kết thúc buổi), hoặc một việc
    const { doerIds, ...taskColumns } = columns;
    const title = taskInput.title.trim();
    const eachSession = plan.timeKind === 'span' && !!plan.repeat && taskInput.split === 'each';
    const parts = eachSession
      ? taskOccurrences(plan).map((session) => ({ start: fromVietnamTime(session.start), end: fromVietnamTime(session.end), due: fromVietnamTime(session.end), repeat: Prisma.DbNull }))
      : [{}];
    const series = eachSession || plan.assignMode === 'signup' ? title : null;

    // Ghi trong một transaction (kèm tệp riêng): id tăng dần theo thứ tự buổi
    const writeTasks = async (transaction: Prisma.TransactionClient, file: FileObject | null) => {
      const created: TaskRow[] = [];
      for (const part of parts) {
        const row = await transaction.task.create({
          data: {
            teamId,
            title,
            content: taskInput.content as unknown as Prisma.InputJsonValue,
            status,
            ...taskColumns,
            ...part,
            series,
            tags: { createMany: { data: tagIds.map((tagId) => ({ tagId })) } },
            createdById: userId,
            createdAt: now,
            assignedAt: status === 'assigned' || status === 'doing' ? now : null,
            followerAcceptedAt: selfAccepts(columns.followerId) ? now : null,
            doers: { create: doerIds.map((doerId, position) => ({ userId: doerId, acceptedAt: selfAccepts(doerId) ? now : null, position })) },
            events: { create: events },
            sources: { createMany: { data: taskSourceLinks(sourceIds, userId, now) } },
            ...(groupId ? { groupId, groupLinkedAt: now, groupLinkedById: userId } : {}),
            ...(file ? { fileId: file.id, fileAddedAt: now, fileAddedById: userId } : {}),
          },
          include: TASK_INCLUDE,
        });
        created.push(row);
      }
      return created;
    };
    const rows = newFile
      ? await this.filesService.withNewFile(newFile, writeTasks)
      : await this.prisma.$transaction((transaction) => writeTasks(transaction, null));
    const tasks = rows.map((row) => toTaskSummary(row, access, userId));
    this.taskNotices.created(tasks, userId);
    return { tasks };
  }

  /**
   * Thêm việc cá nhân (Việc của tôi): việc vào nhóm cá nhân của mình.
   * @param userId     người thêm
   * @param taskInput  dữ liệu form
   * @param upload     tệp riêng tải lên; không có: null
   * @returns          các việc vừa thêm
   */
  async createPersonalTask(userId: string, taskInput: CreateTaskRequest, upload: UploadedFile | null = null): Promise<CreateTaskResponse> {
    const teamId = personalTeamId(userId);
    const member = await this.prisma.member.findUniqueOrThrow({ where: { teamId_userId: { teamId, userId } }, include: MEMBER_ACCESS_INCLUDE });
    return this.createTask(teamId, teamAccessOfMember(member, userId), userId, taskInput, upload);
  }

  /**
   * Lưu khung Phân công của việc Chờ duyệt: chưa chốt nên đổi người, cách chọn người làm, thời gian thoải mái; chưa ai phải tiếp nhận.
   * @param taskId  id việc
   * @param userId  người lưu (người thêm việc, hoặc có quyền Duyệt và giao việc)
   * @param plan    phân công, thời gian
   * @returns       việc sau khi lưu
   * @throws        ApiException 404 không thấy việc · 409 việc không còn Chờ duyệt · 403 không đổi được · 422 ô sai, người không ở nhóm
   */
  async saveTaskPlan(taskId: number, userId: string, plan: TaskPlan): Promise<TaskDetail> {
    const { row, access } = await this.tasksService.findVisibleTask(taskId, userId);
    if (row.status !== 'proposed') throw new ApiException(409, TASK_MESSAGES.notProposed);
    if (!canEditTaskPlan(canApproveTask(access), toTaskSummary(row, access, userId), userId)) throw new ApiException(403, TASK_MESSAGES.planForbidden);
    return this.writePlan(row, access, plan, false, {}, { kind: 'savePlan', byId: userId, at: new Date() });
  }

  /**
   * Duyệt và giao (docs 04): lưu phân công rồi chốt. Giao cho người → Đã giao, người được chọn phải tiếp nhận · cho tự đăng kí → Đang mở đăng kí.
   * Việc đang chờ giao lại (có người rời nhóm): như duyệt lần đầu, mọi người (kể cả người cũ được giữ lại) phải tiếp nhận lại; đóng lần giao lại, người phê duyệt lần đầu giữ nguyên.
   * @param taskId  id việc
   * @param userId  người duyệt
   * @param plan    phân công, thời gian
   * @returns       việc sau khi duyệt
   * @throws        ApiException 404 không thấy việc · 409 việc không còn Chờ duyệt · 403 thiếu quyền Duyệt và giao việc · 422 ô sai, người không ở nhóm
   */
  async approveTask(taskId: number, userId: string, plan: TaskPlan): Promise<TaskDetail> {
    const { row, access } = await this.tasksService.findVisibleTask(taskId, userId);
    if (row.status !== 'proposed') throw new ApiException(409, TASK_MESSAGES.notProposed);
    if (!canApproveTask(access)) throw new ApiException(403, TASK_MESSAGES.approveForbidden);
    const now = new Date();
    const signup = plan.assignMode === 'signup';
    const regive = pendingRegiveOf(row);
    const extra: Prisma.TaskUncheckedUpdateInput = regive
      ? { status: signup ? 'signup' : 'assigned', regives: { update: { where: { id: regive.id }, data: { doneAt: now } } } }
      : { status: signup ? 'signup' : 'assigned', approvedById: userId, approvedAt: now, assignedAt: signup ? null : now };
    const detail = await this.writePlan(row, access, plan, true, extra, { kind: signup ? 'approveSignup' : 'approveAssign', byId: userId, at: now });
    this.taskNotices.approved(detail, userId);
    return detail;
  }

  /**
   * Tiếp nhận phần của mình ở việc Đã giao (docs 04, mục Tiếp nhận): ghi mốc tiếp nhận, sự kiện vào Lịch sử; người theo dõi và mọi người thực hiện đã tiếp nhận thì Đang làm.
   * @param taskId  id việc
   * @param userId  người tiếp nhận
   * @param role    phần tiếp nhận: theo dõi / thực hiện
   * @returns       việc sau khi tiếp nhận
   * @throws        ApiException 404 không thấy việc · 409 không còn phần đó cần tiếp nhận (không phải người đó, đã tiếp nhận, việc không còn Đã giao)
   */
  acceptTask(taskId: number, userId: string, role: TaskAcceptRole): Promise<TaskDetail> {
    return this.changeLockedTask(taskId, userId, (task, now) => {
      if (!canAcceptTask(task, userId, role)) throw new ApiException(409, TASK_MESSAGES.cannotAccept);

      // Mốc tiếp nhận; đủ người thì Đang làm
      const nowText = toVietnamTime(now);
      const accepted = allTaskPeopleAccepted({
        followerAcceptedAt: role === 'follow' ? nowText : task.followerAcceptedAt,
        doers: task.doers.map((doer) => (role === 'do' && doer.user.id === userId ? { ...doer, acceptedAt: nowText } : doer)),
      });
      return {
        ...(role === 'follow' ? { followerAcceptedAt: now } : { doers: { update: { where: { taskId_userId: { taskId, userId } }, data: { acceptedAt: now } } } }),
        ...(accepted ? { status: 'doing' } : {}),
        events: { create: { kind: TASK_ACCEPT_EVENT[role], byId: userId, at: now } },
      };
    });
  }

  /**
   * Báo xong phần việc của mình ở việc Đang làm (docs 04, mục Làm và hoàn thành): ghi mốc xong phần việc, sự kiện vào Lịch sử. Việc vẫn Đang làm, chờ người theo dõi xác nhận.
   * @param taskId  id việc
   * @param userId  người thực hiện báo xong
   * @returns       việc sau khi báo xong
   * @throws        ApiException 404 không thấy việc · 409 không còn phần việc cần báo xong (không phải người thực hiện, đã báo xong, việc không Đang làm)
   */
  async finishTask(taskId: number, userId: string): Promise<TaskDetail> {
    const detail = await this.changeLockedTask(taskId, userId, (task, now) => {
      if (!canFinishTask(task, userId)) throw new ApiException(409, TASK_MESSAGES.cannotFinish);
      return {
        doers: { update: { where: { taskId_userId: { taskId, userId } }, data: { finishedAt: now } } },
        events: { create: { kind: 'finish', byId: userId, at: now } },
      };
    });
    this.taskNotices.finished(detail, userId);
    return detail;
  }

  /**
   * Xác nhận hoàn thành (docs 04, mục Làm và hoàn thành): người theo dõi, khi mọi người thực hiện đã báo xong → Hoàn thành, ghi doneAt, sự kiện vào Lịch sử.
   * Người theo dõi là người thực hiện cuối cùng chưa báo xong (ô tích "Đánh dấu hoàn thành" ở danh sách) thì báo xong phần mình luôn.
   * @param taskId  id việc
   * @param userId  người theo dõi
   * @returns       việc sau khi hoàn thành
   * @throws        ApiException 404 không thấy việc · 409 không phải người theo dõi, việc không Đang làm, còn người chưa báo xong
   */
  completeTask(taskId: number, userId: string): Promise<TaskDetail> {
    return this.changeLockedTask(taskId, userId, (task, now) => {
      const finishToo = canFinishAndCompleteTask(task, userId);
      if (!finishToo && !canCompleteTask(task, userId)) throw new ApiException(409, allTaskDoersFinished(task) ? TASK_MESSAGES.cannotComplete : TASK_MESSAGES.doersNotFinished);
      const complete = { kind: 'complete', byId: userId, at: now } as const;
      return {
        status: 'done',
        doneAt: now,
        ...(finishToo ? { doers: { update: { where: { taskId_userId: { taskId, userId } }, data: { finishedAt: now } } } } : {}),
        events: { create: finishToo ? [{ kind: 'finish', byId: userId, at: now }, complete] : complete },
      };
    });
  }

  /**
   * Sửa việc (hộp Sửa công việc; openForm 'full' của bản mẫu): tên, nội dung, nhóm công việc, thời gian; kèm người (việc đã giao, người sửa có quyền Duyệt và giao việc) thì đổi người như reassignTask.
   * @param taskId     id việc
   * @param userId     người sửa
   * @param taskInput  dữ liệu form
   * @param upload     tệp riêng tải lên; không có: null
   * @returns          việc sau khi sửa
   * @throws           ApiException 404 không thấy việc · 403 không sửa được (canEditTask), có người mà không đổi người được (canReassignTask),
   *                   tạo nhóm công việc mới, gắn nguồn / tệp riêng mới mà thiếu quyền · 422 ô sai, người không ở nhóm, nhóm công việc không thuộc nhóm,
   *                   nguồn nhóm không dùng được, tệp riêng sai
   */
  async editTask(taskId: number, userId: string, taskInput: EditTaskRequest, upload: UploadedFile | null = null): Promise<TaskDetail> {
    const { people } = taskInput;
    const firstError = Object.values(taskEditErrors(taskInput))[0];
    if (firstError) throw new ApiException(422, firstError);
    if (people) await this.assertTaskMembers(taskId, userId, people);

    // Tag của nhóm (tạo mới nếu gõ tên mới): chỉ khi sửa được, để không tạo dư tag; thay các tag của nhóm đang gắn, không đụng tag cá nhân của mọi người
    const { row, access } = await this.tasksService.findVisibleTask(taskId, userId);
    if (!canEditTask(canApproveTask(access), toTaskSummary(row, access, userId), userId)) throw new ApiException(403, TASK_MESSAGES.editForbidden);
    const tagIds = await resolveTagInputs(this.prisma, row.teamId, 'task', taskInput.tags, canEditTaskTags(access), TAG_MESSAGES.editForbidden.task);
    const teamTagIds = row.tags.filter((link) => link.tag.teamId === row.teamId).map((link) => link.tag.id);
    const tags: Prisma.TaskUpdateInput['tags'] = {
      deleteMany: { tagId: { in: teamTagIds.filter((tagId) => !tagIds.includes(tagId)) } },
      createMany: { data: tagIds.filter((tagId) => !teamTagIds.includes(tagId)).map((tagId) => ({ tagId })) },
    };

    // Nguồn: null là giữ nguyên; nguồn đã gắn giữ lúc gắn, nguồn mới ghi lúc gắn là bây giờ; vào tổ hợp khác thì ghi lúc, người gắn tổ hợp
    const kept = row.sources.map((link) => link.source.id);
    const now = new Date();
    const checked =
      taskInput.sourceIds &&
      (await checkTaskSourceChoice(this.prisma, row.teamId, access, userId, { sourceIds: taskInput.sourceIds, groupId: taskInput.groupId }, { sourceIds: kept, groupId: row.groupId }));
    const sources = checked && {
      deleteMany: { sourceId: { notIn: checked.sourceIds } },
      createMany: { data: taskSourceLinks(checked.sourceIds.filter((sourceId) => !kept.includes(sourceId)), userId, now) },
    };

    // Tệp riêng: giữ, thay bằng tệp mới (lưu cùng giao dịch), hoặc bỏ (tệp không việc nào dùng thì xóa sau khi lưu); form không có ô Nguồn thì giữ
    if (!taskInput.sourceIds && (taskInput.file || upload)) throw new ApiException(422, TASK_MESSAGES.fileChoiceInvalid);
    const taskFile = taskInput.sourceIds
      ? await checkTaskFile(this.driveFiles, access, userId, { sourceIds: taskInput.sourceIds, groupId: taskInput.groupId, file: taskInput.file }, upload, !!row.fileId)
      : ({ keep: true } as const);
    const newFiles: NewFile[] = !taskFile.keep && taskFile.newFile ? [taskFile.newFile] : [];
    const fileColumns = (files: readonly FileObject[]): Prisma.TaskUpdateInput =>
      taskFile.keep
        ? {}
        : files[0]
          ? { file: { connect: { id: files[0].id } }, fileAddedAt: now, fileAddedBy: { connect: { id: userId } } }
          : { file: { disconnect: true }, fileAddedAt: null, fileAddedBy: { disconnect: true } };
    const group: Prisma.TaskUpdateInput =
      !checked || checked.groupId === row.groupId
        ? {}
        : checked.groupId
          ? { group: { connect: { id: checked.groupId } }, groupLinkedAt: now, groupLinkedBy: { connect: { id: userId } } }
          : { group: { disconnect: true }, groupLinkedAt: null, groupLinkedBy: { disconnect: true } };

    let before: TaskSummary | undefined;
    const detail = await this.changeLockedTask(
      taskId,
      userId,
      (task, _now, files) => {
        if (!canEditTask(task.canApprove, task, userId)) throw new ApiException(403, TASK_MESSAGES.editForbidden);
        if (people && !canReassignTask(task.canApprove, task)) throw new ApiException(403, TASK_MESSAGES.reassignForbidden);
        before = task;
        return {
          title: taskInput.title.trim(),
          content: taskInput.content as unknown as Prisma.InputJsonValue,
          tags,
          ...timeColumns(taskInput),
          ...(people ? reassignData(task, people) : {}),
          ...(sources ? { sources } : {}),
          ...group,
          ...fileColumns(files),
        };
      },
      newFiles,
    );

    // Đổi nguồn: bỏ đoạn trích trên tệp của nguồn / tổ hợp / tệp riêng đã bỏ, xóa tệp riêng không việc nào dùng; đổi người: báo người mới, người bị bỏ
    if (checked) await removeStrayCites(this.prisma, [taskId]);
    if (!taskFile.keep) await this.filesService.removeUnused();
    if (people && before) this.taskNotices.peopleChanged(before, detail, userId);
    return detail;
  }

  /**
   * Đổi người của việc đã giao chưa xong (hộp Đổi người; docs 04): người còn giữ giữ mốc, người mới phải tiếp nhận; chưa đủ người tiếp nhận thì về Đã giao.
   * @param taskId  id việc
   * @param userId  người đổi (quyền Duyệt và giao việc)
   * @param people  người theo dõi, người thực hiện mới
   * @returns       việc sau khi đổi
   * @throws        ApiException 404 không thấy việc · 403 không đổi người được (canReassignTask) · 422 thiếu người, người không ở nhóm
   */
  async reassignTask(taskId: number, userId: string, people: TaskPeople): Promise<TaskDetail> {
    const firstError = Object.values(taskPeopleErrors(people))[0];
    if (firstError) throw new ApiException(422, firstError);
    await this.assertTaskMembers(taskId, userId, people);
    let before: TaskSummary | undefined;
    const detail = await this.changeLockedTask(taskId, userId, (task) => {
      if (!canReassignTask(task.canApprove, task)) throw new ApiException(403, TASK_MESSAGES.reassignForbidden);
      before = task;
      return reassignData(task, people);
    });
    if (before) this.taskNotices.peopleChanged(before, detail, userId);
    return detail;
  }

  /**
   * Xóa việc (nút Xóa ở trang việc; đã chờ 10 giây ở giao diện): xóa luôn người thực hiện, Lịch sử của việc.
   * @param taskId  id việc
   * @param userId  người xóa (người thêm việc, hoặc có quyền Duyệt và giao việc)
   * @throws        ApiException 404 không thấy việc · 403 không xóa được (canDeleteTask)
   */
  async deleteTask(taskId: number, userId: string): Promise<void> {
    const { row, access } = await this.tasksService.findVisibleTask(taskId, userId);
    if (!canDeleteTask(canApproveTask(access), toTaskSummary(row, access, userId), userId)) throw new ApiException(403, TASK_MESSAGES.deleteForbidden);
    await this.prisma.task.delete({ where: { id: taskId } });
    // Tệp đính kèm báo cáo của việc
    await this.filesService.removeUnused();
  }

  /**
   * Thêm báo cáo tiến độ (hộp Thêm báo cáo tiến độ; đã chờ 10 giây ở giao diện): người theo dõi, người thực hiện, khi việc Đã giao / Đang làm.
   * Tệp đính kèm lưu lên máy chủ cùng giao dịch; không gửi được thì xóa tệp vừa lưu.
   * @param taskId       id việc
   * @param userId       người gửi
   * @param reportInput  nội dung báo cáo
   * @param uploads      tệp đính kèm, theo thứ tự chọn
   * @returns            việc kèm báo cáo vừa thêm
   * @throws             ApiException 404 không thấy việc · 409 không gửi được (canReportTask) · 422 không có nội dung lẫn tệp, tệp sai định dạng, quá cỡ, quá số tệp
   */
  async addReport(taskId: number, userId: string, reportInput: AddTaskReportRequest, uploads: readonly UploadedFile[]): Promise<TaskDetail> {
    const error = Object.values(taskReportErrors(reportInput, uploads.map((upload) => ({ name: upload.name, size: upload.content.byteLength }))))[0];
    if (error) throw new ApiException(422, error);
    return this.changeLockedTask(
      taskId,
      userId,
      (task, now, files) => {
        if (!canReportTask(task, userId)) throw new ApiException(409, TASK_MESSAGES.cannotReport);
        const content = reportInput.content as unknown as Prisma.InputJsonValue;
        return { reports: { create: { byId: userId, at: now, content, files: { create: files.map((file, position) => ({ fileId: file.id, position })) } } } };
      },
      uploads.map((upload) => ({ upload })),
    );
  }

  /**
   * Đăng kí việc đang mở đăng kí (docs 05; đã chờ 10 giây ở giao diện): ghi lượt đăng kí, dòng Đăng kí ở Lịch sử. Đã đọc trước đó vẫn giữ.
   * @param taskId  id việc
   * @param userId  người đăng kí (thấy được việc là thành viên nhóm)
   * @returns       việc sau khi đăng kí
   * @throws        ApiException 404 không thấy việc · 409 hết hạn đăng kí, không còn mở đăng kí, đã đăng kí
   */
  registerTask(taskId: number, userId: string): Promise<TaskDetail> {
    return this.changeLockedTask(taskId, userId, (task, now) => {
      if (!canRegisterTask(task, toVietnamTime(now))) throw new ApiException(409, TASK_MESSAGES.cannotRegister);
      return { registrations: { create: { userId, at: now } }, events: { create: { kind: 'register', byId: userId, at: now } } };
    });
  }

  /**
   * Hủy đăng kí (docs 05): bỏ lượt đăng kí và dòng Đăng kí ở Lịch sử (như bản mẫu, Lịch sử chỉ ghi lượt còn giữ); vẫn tính là đã đọc (chưa đọc thì ghi Đã đọc lúc hủy).
   * @param taskId  id việc
   * @param userId  người hủy
   * @returns       việc sau khi hủy
   * @throws        ApiException 404 không thấy việc · 409 chưa đăng kí, hết hạn đăng kí, không còn mở đăng kí
   */
  async unregisterTask(taskId: number, userId: string): Promise<TaskDetail> {
    const hasRead = (await this.prisma.taskRead.count({ where: { taskId, userId } })) > 0;
    return this.changeLockedTask(taskId, userId, (task, now) => {
      if (!canUnregisterTask(task, toVietnamTime(now))) throw new ApiException(409, TASK_MESSAGES.cannotUnregister);
      return {
        registrations: { delete: { taskId_userId: { taskId, userId } } },
        ...(hasRead ? {} : { reads: { create: { userId, at: now } } }),
        events: { deleteMany: { kind: 'register', byId: userId }, ...(hasRead ? {} : { create: { kind: 'read', byId: userId, at: now } }) },
      };
    });
  }

  /**
   * Đã đọc (docs 05): giao diện tự gửi khi mở trang việc; còn hạn thì vẫn đăng kí được sau.
   * @param taskId  id việc
   * @param userId  người mở trang
   * @returns       việc sau khi ghi
   * @throws        ApiException 404 không thấy việc · 409 đã đọc / đã đăng kí, hết hạn đăng kí, không còn mở đăng kí
   */
  markTaskRead(taskId: number, userId: string): Promise<TaskDetail> {
    return this.changeLockedTask(taskId, userId, (task, now) => {
      if (!canMarkTaskRead(task, toVietnamTime(now))) throw new ApiException(409, TASK_MESSAGES.cannotMarkRead);
      return { reads: { create: { userId, at: now } }, events: { create: { kind: 'read', byId: userId, at: now } } };
    });
  }

  /**
   * Hộp Chốt người (openArrange của bản mẫu): các việc đang mở đăng kí của nhóm đã hết hạn đăng kí, người đề xuất (tích sẵn), người còn lại, kèm lí do.
   * @param teamId  nhóm
   * @param access  quyền của người xem (đã có quyền Duyệt và giao việc)
   * @param userId  người xem
   * @returns       các việc, ca sớm nhất trước
   */
  async arrangePlan(teamId: string, access: TeamAccess, userId: string): Promise<TaskArrangeResponse> {
    const { rows, plans } = await arrangementOf(this.prisma, teamId, new Date());
    return {
      tasks: plans.map((plan) => {
        const row = rows.get(plan.id)!;
        const personOf = (candidateId: string) => row.registrations.find((registration) => registration.user.id === candidateId)!.user;
        const toCandidate = (candidate: ArrangePlan['picked'][number]) => ({ user: personOf(candidate.userId), at: candidate.at, shifts: candidate.shifts, reason: arrangeReason(candidate) });
        return { task: toTaskSummary(row, access, userId), picked: plan.picked.map(toCandidate), left: plan.left.map(toCandidate) };
      }),
    };
  }

  /**
   * Duyệt và giao ở hộp Chốt người (docs 05): mỗi việc được tích giao cho những người được tích; người được xếp coi như đã tiếp nhận (họ đã tự đăng kí),
   * người theo dõi là người chốt thì cũng đã tiếp nhận theo dõi; ghi lí do của từng người (người không có trong đề xuất: "X chọn · …"), dòng Chốt người ở Lịch sử.
   * Đề xuất tính lại trong khóa, như lúc mở hộp.
   * @param teamId       nhóm
   * @param userId       người chốt (quyền Duyệt và giao việc)
   * @param arrangement  các việc được tích, người được tích
   * @returns            số việc đã giao
   * @throws             ApiException 409 có việc không còn chờ chốt · 422 người được tích chưa đăng kí, quá số người cần
   */
  async arrangeTasks(teamId: string, userId: string, arrangement: ArrangeTasksRequest): Promise<ArrangeTasksResponse> {
    const taskIds = arrangement.tasks.map((task) => task.taskId);
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Task" WHERE id IN (${Prisma.join(taskIds)}) FOR UPDATE`;
      const now = new Date();
      const { rows, plans } = await arrangementOf(tx, teamId, now);
      const chooser = (await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true } })).name;

      for (const pick of arrangement.tasks) {
        // Việc phải còn chờ chốt; người được tích đều đã đăng kí, không quá số người cần
        const row = rows.get(pick.taskId);
        const plan = plans.find((candidatePlan) => candidatePlan.id === pick.taskId);
        if (!row || !plan) throw new ApiException(409, TASK_MESSAGES.arrangeStale);
        const ranked = [...plan.picked, ...plan.left];
        const chosen = ranked.filter((candidate) => pick.userIds.includes(candidate.userId));
        if (chosen.length !== new Set(pick.userIds).size || chosen.length > (row.need ?? 1)) throw new ApiException(422, TASK_MESSAGES.arrangePickInvalid);

        // Giao: người được xếp đã tiếp nhận; người theo dõi là người chốt thì cũng đã tiếp nhận
        const followerAccepted = row.followerId === userId;
        const suggested = new Set(plan.picked.map((candidate) => candidate.userId));
        await tx.task.update({
          where: { id: row.id },
          data: {
            status: followerAccepted ? 'doing' : 'assigned',
            approvedById: userId,
            approvedAt: now,
            assignedAt: now,
            followerAcceptedAt: followerAccepted ? now : null,
            doers: {
              deleteMany: {},
              create: chosen.map((candidate, position) => ({
                userId: candidate.userId,
                position,
                acceptedAt: now,
                arrangedReason: arrangeReason(candidate, suggested.has(candidate.userId) ? undefined : chooser),
              })),
            },
            events: { create: { kind: 'arrange', byId: userId, at: now } },
          },
        });
      }
    });
    this.taskNotices.arranged(taskIds, userId);
    return { count: taskIds.length };
  }

  /**
   * Kiểm người được chọn đều ở nhóm của việc (việc mình thấy được).
   * @param taskId  id việc
   * @param userId  người thao tác
   * @param people  người theo dõi, người thực hiện
   * @throws        ApiException 404 không thấy việc · 422 có người không ở nhóm
   */
  private async assertTaskMembers(taskId: number, userId: string, people: TaskPeople): Promise<void> {
    const { row } = await this.tasksService.findVisibleTask(taskId, userId);
    await this.assertMembers(row.teamId, people);
  }

  /**
   * Đổi một việc người này xem được trong transaction có khóa dòng việc: hai người bấm cùng lúc thì người sau đọc được thay đổi của người trước
   * (vd hai người tiếp nhận cùng lúc, người sau chuyển việc sang Đang làm; báo xong rồi xác nhận ngay).
   * @param taskId  id việc
   * @param userId  người thao tác
   * @param change    kiểm việc vừa đọc lại (ném ApiException nếu không được), trả các cột đổi kèm sự kiện; now là giờ thao tác, files là dòng tệp của newFiles
   * @param newFiles  tệp mới ghi cùng giao dịch (tệp đính kèm báo cáo, tệp riêng của việc: tải lên hoặc từ Drive); giao dịch không thành thì xóa tệp tải lên
   * @returns        việc sau khi đổi
   * @throws         ApiException 404 không thấy việc · lỗi change ném ra
   */
  private async changeLockedTask(
    taskId: number,
    userId: string,
    change: (task: TaskSummary, now: Date, files: readonly FileObject[]) => Prisma.TaskUpdateInput,
    newFiles: readonly NewFile[] = [],
  ): Promise<TaskDetail> {
    const { access } = await this.tasksService.findVisibleTask(taskId, userId);
    const updated = await this.filesService.withNewFiles(newFiles, async (tx, files) => {
      await tx.$queryRaw`SELECT id FROM "Task" WHERE id = ${taskId} FOR UPDATE`;
      const row = await tx.task.findUniqueOrThrow({ where: { id: taskId }, include: TASK_INCLUDE });
      return tx.task.update({ where: { id: taskId }, data: change(toTaskSummary(row, access, userId), new Date(), files), include: TASK_DETAIL_INCLUDE });
    });
    return toTaskDetail(updated, access, userId);
  }

  /**
   * Kiểm rồi ghi phân công, thời gian của việc Chờ duyệt (người thực hiện ghi lại từ đầu, chưa ai tiếp nhận; đang chờ giao lại mà chỉ Lưu thì giữ mốc người còn giữ),
   * kèm các cột đổi thêm và sự kiện vào Lịch sử.
   * @param row             việc đang Chờ duyệt (có thể đang chờ giao lại)
   * @param access          quyền của người lưu ở nhóm
   * @param plan            phân công, thời gian
   * @param peopleRequired  phải đủ người (Duyệt và giao)
   * @param extra           cột đổi thêm (trạng thái, người duyệt…)
   * @param event           sự kiện ghi vào Lịch sử
   * @returns               việc sau khi ghi
   * @throws                ApiException 422 ô sai, người không ở nhóm
   */
  private async writePlan(
    row: TaskDetailRow,
    access: TeamAccess,
    plan: TaskPlan,
    peopleRequired: boolean,
    extra: Prisma.TaskUncheckedUpdateInput,
    event: TaskEventInput,
  ): Promise<TaskDetail> {
    const firstError = Object.values(taskPlanErrors(plan, peopleRequired, toVietnamTime(new Date())))[0];
    if (firstError) throw new ApiException(422, firstError);
    const regive = pendingRegiveOf(row);
    const { doerIds, ...taskColumns } = planColumns(plan);
    await this.assertMembers(row.teamId, { followerId: taskColumns.followerId, doerIds });

    // Người ghi lại từ đầu, chưa ai tiếp nhận (duyệt, kể cả giao lại: người cũ được giữ lại cũng tiếp nhận lại);
    // đang chờ giao lại mà chỉ Lưu thì người còn giữ giữ mốc, để mục Người liên quan vẫn đúng tới khi duyệt
    const keepsMarks = regive !== undefined && event.kind === 'savePlan';
    const keepsFollower = keepsMarks && taskColumns.followerId !== null && taskColumns.followerId === row.followerId;
    const updated = await this.prisma.task.update({
      where: { id: row.id },
      data: {
        ...taskColumns,
        // việc cho tự đăng kí có đầu việc (tên công việc), để Chốt người đếm số buổi
        series: row.series ?? (plan.assignMode === 'signup' ? row.title : null),
        ...extra,
        followerAcceptedAt: keepsFollower ? row.followerAcceptedAt : null,
        doers: keepsMarks ? keepDoersData(row.id, doerIds) : { deleteMany: {}, create: doerIds.map((doerId, position) => ({ userId: doerId, position })) },
        events: { create: event },
      },
      include: TASK_DETAIL_INCLUDE,
    });
    return toTaskDetail(updated, access, event.byId);
  }

  /**
   * Kiểm người theo dõi, người thực hiện được chọn đều ở nhóm.
   * @param teamId  nhóm
   * @param people  người theo dõi (null: chưa chọn), người thực hiện
   * @throws        ApiException 422 có người không ở nhóm
   */
  private async assertMembers(teamId: string, people: Pick<PlanColumns, 'followerId' | 'doerIds'>): Promise<void> {
    const uniqueIds = [...new Set([...(people.followerId ? [people.followerId] : []), ...people.doerIds])];
    if (!uniqueIds.length) return;
    const count = await this.prisma.member.count({ where: { teamId, userId: { in: uniqueIds } } });
    if (count !== uniqueIds.length) throw new ApiException(422, TASK_MESSAGES.personNotMember);
  }
}
