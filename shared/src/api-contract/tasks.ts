/* HỢP ĐỒNG nhóm API Công việc (docs 04): danh sách việc của nhóm (thẻ Phân công), Việc của tôi, trang việc, thêm việc,
   phân công của việc Chờ duyệt (lưu, Duyệt và giao), tiếp nhận, báo xong, xác nhận hoàn thành, sửa, đổi người, xóa, báo cáo tiến độ, nhóm công việc của tôi của một việc,
   đăng kí / hủy đăng kí / Đã đọc việc đang mở đăng kí, Chốt người (docs 05), Công việc gắn nguồn này ở trang nguồn (docs 06).
   Nguồn của việc: chọn ở form việc, một trong ba (sourceIds: một nguồn riêng lẻ · groupId: việc thuộc tổ hợp · file: tệp riêng của việc), dòng nguồn ở dòng việc (origin),
   mục Nguồn ở trang việc (sources, group, file). Thêm / sửa việc có tệp riêng tải lên gửi multipart (TASK_FORM_PARTS), không có thì gửi JSON như cũ.
   Công việc của tổ hợp ở trang tổ hợp như Công việc gắn nguồn này (linkedTasksPaths).
   Danh sách phân trang ở máy chủ như mọi danh sách (docs 09): tìm, Sắp xếp, Lọc theo các cột TASK_LIST_QUERY_FIELDS; mỗi nhóm của danh sách (Cần thực hiện, Quá hạn…)
   hỏi bằng tham số group (ngoài bộ lọc của người dùng), tải từng trang khi cuộn; số việc của từng nhóm hỏi riêng (counts). Khung thống kê (Theo trạng thái, Theo nhóm) hỏi stats.
   Máy chủ chỉ trả, chỉ đếm việc người đang xem thấy được (canSeeTask); trạng thái hiện (Sắp tới hạn, Quá hạn…) giao diện tính từ giờ hiện tại (taskStatusOf). */
import { z } from 'zod';
import { RichTextDocSchema, isRichTextEmpty } from '../aux-schema/rich-text';
import { TASK_EVENT_KINDS } from '../aux-schema/tasks--events';
import { SOURCE_TYPES, SOURCE_TYPE_LABEL } from '../aux-schema/sources';
import { TASK_ACCEPT_ROLES, TASK_SIGNUP_MARKS, TASK_STATUSES, TASK_STATUS_LABEL, TASK_STORED_STATUSES, type TaskStatus } from '../aux-schema/tasks--status';
import { taskDueOf, taskOccurrences } from '../business-rules/tasks--time';
import { TASK_LIST_GROUPS, type TaskListGroup } from '../business-rules/tasks--list';
import { taskStatusOf } from '../business-rules/tasks--status';
import type { TableField } from '../business-rules/lists--query';
import { vietnamNow } from '../business-rules/vietnam-time';
import type { FieldOption, FieldType } from '../aux-schema/lists';
import { ListPageMetaSchema, PersonSchema } from './common';
import { DriveFileChoiceSchema } from './drive';
import { SourceFileSchema } from './files';
import { WORK_GROUP_NAME_MAX, WORK_GROUP_MESSAGES, WorkGroupSchema, normalizeWorkGroupName } from './work-groups';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const TASK_ENDPOINTS = {
  /** GET ?<một trang> (listQueryParams ở common.ts, cột TASK_LIST_QUERY_FIELDS)&group=<nhóm của danh sách, bỏ trống được> → TaskPageResponse:
   *  một trang việc của nhóm mình thấy được (thẻ Phân công), chưa sắp xếp thì mới tạo lên trên ·
   *  POST CreateTaskRequest (JSON, hoặc multipart TASK_FORM_PARTS khi có tệp riêng tải lên) → CreateTaskResponse (201): thêm việc (quyền Thêm việc) */
  teamTasks: '/teams/:teamId/tasks',
  /** GET ?search=…&filters=… (như teamTasks, không cần trang) → TaskGroupCountsResponse: số việc mình thấy được, khớp tìm, lọc, ở từng nhóm của danh sách (thẻ Phân công) */
  teamTaskCounts: '/teams/:teamId/tasks/counts',
  /** GET → TaskStatsResponse: khung Theo trạng thái của thẻ Phân công (mọi việc mình thấy, không theo lọc) */
  teamTaskStats: '/teams/:teamId/tasks/stats',
  /** GET ?from=YYYY-MM-DD&to=YYYY-MM-DD&search=…&filters=… → TaskCalendarResponse: cách xem Lịch của thẻ Phân công: việc mình thấy được, khớp tìm, lọc,
   *  có khung thời gian / hạn chót chạm khoảng [from, to) (docs 05, mục Lịch) */
  teamTaskCalendar: '/teams/:teamId/tasks/calendar',
  /** GET → TaskArrangeResponse: hộp Chốt người, các việc đang mở đăng kí của nhóm đã hết hạn đăng kí, kèm người đề xuất (planArrangement) ·
   *  POST ArrangeTasksRequest → ArrangeTasksResponse: giao các việc đã chốt người. Cả hai cần quyền Duyệt và giao việc */
  teamTaskArrange: '/teams/:teamId/tasks/arrange',
  /** GET → TaskAssigneesResponse: người chọn được làm người theo dõi, người thực hiện (mọi thành viên nhóm; quyền Thêm việc hoặc Duyệt và giao việc) */
  assignees: '/teams/:teamId/tasks/assignees',
  /** GET ?<một trang> (như teamTasks) → TaskPageResponse: một trang Việc của tôi, gom từ mọi nhóm của mình, kèm việc cá nhân */
  myTasks: '/tasks/mine',
  /** GET ?search=…&filters=… → TaskGroupCountsResponse: số việc khớp tìm, lọc ở từng nhóm của danh sách Việc của tôi */
  myTaskCounts: '/tasks/mine/counts',
  /** GET → TaskStatsResponse: khung Theo trạng thái, Theo nhóm của Việc của tôi */
  myTaskStats: '/tasks/mine/stats',
  /** GET ?from&to&search&filters (như teamTaskCalendar) → TaskCalendarResponse: cách xem Lịch của Việc của tôi */
  myTaskCalendar: '/tasks/mine/calendar',
  /** POST CreateTaskRequest → CreateTaskResponse (201): thêm việc cá nhân (Việc của tôi), mình làm, mình theo dõi */
  personalTasks: '/tasks/personal',
  /** GET ?<một trang>&group=… (như teamTasks) → TaskPageResponse: Công việc gắn nguồn này (trang nguồn): việc gắn nguồn mà mình thấy được, ở mọi nhóm của mình;
   *  không xem được nguồn thì 404 */
  sourceTasks: '/sources/:sourceId/tasks',
  /** GET ?search=…&filters=… → TaskGroupCountsResponse: số việc ở từng nhóm của Công việc gắn nguồn này */
  sourceTaskCounts: '/sources/:sourceId/tasks/counts',
  /** GET → TaskStatsResponse: Theo trạng thái của Công việc gắn nguồn này (để biết có Chờ duyệt ở bộ lọc; khung Theo nhóm rỗng) */
  sourceTaskStats: '/sources/:sourceId/tasks/stats',
  /** GET ?from&to&search&filters (như teamTaskCalendar) → TaskCalendarResponse: cách xem Lịch của Công việc gắn nguồn này */
  sourceTaskCalendar: '/sources/:sourceId/tasks/calendar',
  /** GET ?<một trang>&group=… (như sourceTasks) → TaskPageResponse: Công việc của tổ hợp (trang tổ hợp): việc thuộc tổ hợp mà mình thấy được; không xem được tổ hợp thì 404 */
  groupTasks: '/source-groups/:groupId/tasks',
  /** GET ?search=…&filters=… → TaskGroupCountsResponse: số việc ở từng nhóm của Công việc của tổ hợp */
  groupTaskCounts: '/source-groups/:groupId/tasks/counts',
  /** GET → TaskStatsResponse: Theo trạng thái của Công việc của tổ hợp (khung Theo nhóm rỗng) */
  groupTaskStats: '/source-groups/:groupId/tasks/stats',
  /** GET ?from&to&search&filters → TaskCalendarResponse: cách xem Lịch của Công việc của tổ hợp */
  groupTaskCalendar: '/source-groups/:groupId/tasks/calendar',
  /** GET → TaskDetail: trang việc; không thấy được thì 404 · PUT EditTaskRequest (JSON hoặc multipart như thêm việc) → TaskDetail: sửa việc (canEditTask; kèm đổi người: canReassignTask) ·
   *  DELETE → 204: xóa việc (canDeleteTask) */
  task: '/tasks/:taskId',
  /** PUT TaskPeople → TaskDetail: đổi người theo dõi, người thực hiện của việc đã giao chưa xong (quyền Duyệt và giao việc) */
  taskPeople: '/tasks/:taskId/people',
  /** PUT TaskPlan → TaskDetail: lưu khung Phân công của việc Chờ duyệt (người thêm việc, người có quyền Duyệt và giao việc) */
  taskPlan: '/tasks/:taskId/plan',
  /** POST TaskPlan → TaskDetail: Duyệt và giao (quyền Duyệt và giao việc): lưu phân công rồi giao cho người / mở đăng kí */
  approveTask: '/tasks/:taskId/approve',
  /** POST AcceptTaskRequest → TaskDetail: tiếp nhận phần của mình (người theo dõi / người thực hiện, việc Đã giao); đủ người thì Đang làm */
  acceptTask: '/tasks/:taskId/accept',
  /** POST → TaskDetail: báo xong phần việc của mình (người thực hiện, việc Đang làm) */
  finishTask: '/tasks/:taskId/finish',
  /** POST → TaskDetail: xác nhận hoàn thành (người theo dõi, việc Đang làm, mọi người thực hiện đã báo xong) → Hoàn thành */
  completeTask: '/tasks/:taskId/complete',
  /** POST multipart (TASK_REPORT_FORM_PARTS: AddTaskReportRequest, tệp đính kèm) → TaskDetail: thêm báo cáo tiến độ (người theo dõi, người thực hiện, việc Đã giao / Đang làm: canReportTask) */
  taskReports: '/tasks/:taskId/reports',
  /** PUT SetMyWorkGroupRequest → TaskDetail: gắn / bỏ nhóm công việc của tôi cho việc (ai xem được việc cũng được; việc cá nhân: đổi nhóm công việc của việc) */
  taskMyWorkGroup: '/tasks/:taskId/my-work-group',
  /** POST → TaskDetail: đăng kí việc đang mở đăng kí (còn hạn, chưa đăng kí: canRegisterTask) · DELETE → TaskDetail: hủy đăng kí (canUnregisterTask), vẫn tính là đã đọc */
  taskRegistration: '/tasks/:taskId/registration',
  /** POST → TaskDetail: Đã đọc, báo đã biết việc, chưa đăng kí (canMarkTaskRead); còn hạn thì vẫn đăng kí được sau */
  taskRead: '/tasks/:taskId/read',
} as const;

/**
 * Đường dẫn API việc của một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/tasks'
 */
export function teamTasksPath(teamId: string): string {
  return TASK_ENDPOINTS.teamTasks.replace(':teamId', encodeURIComponent(teamId));
}

/**
 * Đường dẫn API số việc ở từng nhóm của danh sách việc của một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/tasks/counts'
 */
export function teamTaskCountsPath(teamId: string): string {
  return TASK_ENDPOINTS.teamTaskCounts.replace(':teamId', encodeURIComponent(teamId));
}

/**
 * Đường dẫn API thống kê việc của một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/tasks/stats'
 */
export function teamTaskStatsPath(teamId: string): string {
  return TASK_ENDPOINTS.teamTaskStats.replace(':teamId', encodeURIComponent(teamId));
}

/**
 * Đường dẫn API cách xem Lịch của việc một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/tasks/calendar'
 */
export function teamTaskCalendarPath(teamId: string): string {
  return TASK_ENDPOINTS.teamTaskCalendar.replace(':teamId', encodeURIComponent(teamId));
}

/**
 * Đường dẫn API Chốt người của một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/tasks/arrange'
 */
export function teamTaskArrangePath(teamId: string): string {
  return TASK_ENDPOINTS.teamTaskArrange.replace(':teamId', encodeURIComponent(teamId));
}

/**
 * Đường dẫn API người chọn được khi giao việc ở một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/tasks/assignees'
 */
export function taskAssigneesPath(teamId: string): string {
  return TASK_ENDPOINTS.assignees.replace(':teamId', encodeURIComponent(teamId));
}

/** Danh sách việc theo nguồn: Công việc gắn nguồn này (trang nguồn) hoặc Công việc của tổ hợp (trang tổ hợp). */
export type TaskLink = { sourceId: string } | { groupId: string };

/**
 * Đường dẫn API Công việc gắn nguồn này / Công việc của tổ hợp và số việc, thống kê, Lịch của nó.
 * @param link  nguồn hoặc tổ hợp
 * @returns     vd '/sources/s1/tasks', '/source-groups/g1/tasks/counts'…
 */
export function linkedTasksPaths(link: TaskLink) {
  if ('groupId' in link) {
    const fill = (path: string) => path.replace(':groupId', encodeURIComponent(link.groupId));
    return {
      list: fill(TASK_ENDPOINTS.groupTasks),
      counts: fill(TASK_ENDPOINTS.groupTaskCounts),
      stats: fill(TASK_ENDPOINTS.groupTaskStats),
      calendar: fill(TASK_ENDPOINTS.groupTaskCalendar),
    };
  }
  const fill = (path: string) => path.replace(':sourceId', encodeURIComponent(link.sourceId));
  return {
    list: fill(TASK_ENDPOINTS.sourceTasks),
    counts: fill(TASK_ENDPOINTS.sourceTaskCounts),
    stats: fill(TASK_ENDPOINTS.sourceTaskStats),
    calendar: fill(TASK_ENDPOINTS.sourceTaskCalendar),
  };
}

/**
 * Đường dẫn API một việc.
 * @param taskId  id việc
 * @returns       vd '/tasks/5'
 */
export function taskPath(taskId: number): string {
  return TASK_ENDPOINTS.task.replace(':taskId', String(taskId));
}

/**
 * Đường dẫn API đổi người của một việc.
 * @param taskId  id việc
 * @returns       vd '/tasks/5/people'
 */
export function taskPeoplePath(taskId: number): string {
  return TASK_ENDPOINTS.taskPeople.replace(':taskId', String(taskId));
}

/**
 * Đường dẫn API phân công của một việc Chờ duyệt.
 * @param taskId  id việc
 * @returns       vd '/tasks/5/plan'
 */
export function taskPlanPath(taskId: number): string {
  return TASK_ENDPOINTS.taskPlan.replace(':taskId', String(taskId));
}

/**
 * Đường dẫn API Duyệt và giao một việc.
 * @param taskId  id việc
 * @returns       vd '/tasks/5/approve'
 */
export function approveTaskPath(taskId: number): string {
  return TASK_ENDPOINTS.approveTask.replace(':taskId', String(taskId));
}

/**
 * Đường dẫn API tiếp nhận một việc.
 * @param taskId  id việc
 * @returns       vd '/tasks/5/accept'
 */
export function acceptTaskPath(taskId: number): string {
  return TASK_ENDPOINTS.acceptTask.replace(':taskId', String(taskId));
}

/**
 * Đường dẫn API báo xong phần việc của mình.
 * @param taskId  id việc
 * @returns       vd '/tasks/5/finish'
 */
export function finishTaskPath(taskId: number): string {
  return TASK_ENDPOINTS.finishTask.replace(':taskId', String(taskId));
}

/**
 * Đường dẫn API xác nhận hoàn thành một việc.
 * @param taskId  id việc
 * @returns       vd '/tasks/5/complete'
 */
export function completeTaskPath(taskId: number): string {
  return TASK_ENDPOINTS.completeTask.replace(':taskId', String(taskId));
}

/**
 * Đường dẫn API báo cáo tiến độ của một việc.
 * @param taskId  id việc
 * @returns       vd '/tasks/5/reports'
 */
export function taskReportsPath(taskId: number): string {
  return TASK_ENDPOINTS.taskReports.replace(':taskId', String(taskId));
}

/**
 * Đường dẫn API nhóm công việc của tôi của một việc.
 * @param taskId  id việc
 * @returns       vd '/tasks/5/my-work-group'
 */
export function taskMyWorkGroupPath(taskId: number): string {
  return TASK_ENDPOINTS.taskMyWorkGroup.replace(':taskId', String(taskId));
}

/**
 * Đường dẫn API đăng kí / hủy đăng kí một việc.
 * @param taskId  id việc
 * @returns       vd '/tasks/5/registration'
 */
export function taskRegistrationPath(taskId: number): string {
  return TASK_ENDPOINTS.taskRegistration.replace(':taskId', String(taskId));
}

/**
 * Đường dẫn API Đã đọc một việc.
 * @param taskId  id việc
 * @returns       vd '/tasks/5/read'
 */
export function taskReadPath(taskId: number): string {
  return TASK_ENDPOINTS.taskRead.replace(':taskId', String(taskId));
}

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Giờ Việt Nam 'YYYY-MM-DDTHH:mm'. */
export const VIETNAM_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/**
 * Chữ có phải giờ Việt Nam hợp lệ không.
 * @param text  chữ cần xét
 * @returns     true nếu đúng dạng 'YYYY-MM-DDTHH:mm' và là ngày giờ có thật
 */
export function isVietnamTime(text: string): boolean {
  return VIETNAM_TIME_PATTERN.test(text) && !Number.isNaN(Date.parse(`${text}:00Z`)) && new Date(`${text}:00Z`).toISOString().slice(0, 16) === text;
}

/** Cách chọn người làm (assignModeField của bản mẫu): giao cho người · cho thành viên tự đăng kí (đăng kí, chốt người: bước Lịch). */
export const TASK_ASSIGN_MODES = ['assign', 'signup'] as const;
export type TaskAssignMode = (typeof TASK_ASSIGN_MODES)[number];

/** Loại thời gian (taskTimeField của bản mẫu): hạn chót · khung thời gian (hiện ở Lịch; hạn chót là lúc kết thúc). */
export const TASK_TIME_KINDS = ['due', 'span'] as const;
export type TaskTimeKind = (typeof TASK_TIME_KINDS)[number];

/**
 * Kiểu lặp của khung thời gian (repeat của bản mẫu), mốc là ngày bắt đầu:
 * { days: [0..6] } hằng ngày (đủ 7 thứ) / các thứ trong tuần (0 = Thứ Hai) ·
 * { month: 'date' } hằng tháng, cùng ngày (tháng không có ngày đó thì bỏ qua) · { month: 'nth' } cùng thứ, cùng tuần thứ mấy · { month: 'last' } cùng thứ, tuần cuối ·
 * { year: true } hằng năm, cùng ngày, cùng tháng (29/02 chỉ năm nhuận).
 */
export const TaskRepeatSchema = z.union([
  z.object({ days: z.array(z.number().int().min(0).max(6)) }),
  z.object({ month: z.enum(['date', 'nth', 'last']) }),
  z.object({ year: z.literal(true) }),
]);
export type TaskRepeat = z.infer<typeof TaskRepeatSchema>;

/** Kiểu lặp gửi lên: bỏ thứ trùng, xếp Thứ Hai trước. */
const TaskRepeatInputSchema = TaskRepeatSchema.transform((repeat): TaskRepeat => ('days' in repeat ? { days: [...new Set(repeat.days)].sort((a, b) => a - b) } : repeat));

/** Tạo thành (việc mới lặp lại): một việc cho cả đợt · mỗi buổi một việc riêng (cùng đầu việc là tên công việc). */
export const TASK_SPLIT_MODES = ['one', 'each'] as const;
export type TaskSplitMode = (typeof TASK_SPLIT_MODES)[number];

/** Số người cần của việc cho tự đăng kí. */
export const TASK_NEED_RANGE = { min: 1, max: 30 } as const;

/** Một người thực hiện và các mốc của người đó. */
export const TaskDoerSchema = z.object({
  user: PersonSchema,
  /** lúc tiếp nhận; chưa: null */
  acceptedAt: z.string().nullable(),
  /** lúc báo xong phần việc; chưa: null */
  finishedAt: z.string().nullable(),
});
export type TaskDoer = z.infer<typeof TaskDoerSchema>;

/** Nhóm của việc; nhóm cá nhân: personal = true, tên "Cá nhân". */
export const TaskTeamSchema = z.object({ id: z.string(), name: z.string(), personal: z.boolean() });
export type TaskTeam = z.infer<typeof TaskTeamSchema>;

/** Một người đã rời nhóm ở một lần giao lại: người đó, phần người đó giữ (theo dõi / thực hiện). */
export const TaskGoneSchema = z.object({ user: PersonSchema, role: z.enum(TASK_ACCEPT_ROLES) });
export type TaskGone = z.infer<typeof TaskGoneSchema>;

/** Lần giao lại đang chờ (docs 04, mục Người rời nhóm): lúc việc về Chờ duyệt, những người đã rời (người thực hiện trước, người theo dõi sau). */
export const TaskRegiveSchema = z.object({ at: z.string(), gone: z.array(TaskGoneSchema) });
export type TaskRegive = z.infer<typeof TaskRegiveSchema>;

/** Nguồn của việc ở dòng việc (taskOrigin của bản mẫu): việc thuộc tổ hợp: tên tổ hợp · tệp riêng: tên tệp, loại theo đuôi tệp · còn lại: nguồn gắn, tên và loại. */
export const TaskOriginSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('source'), title: z.string(), type: z.enum(SOURCE_TYPES) }),
  z.object({ kind: z.literal('group'), title: z.string() }),
  z.object({ kind: z.literal('file'), title: z.string(), type: z.enum(SOURCE_TYPES) }),
]);
export type TaskOrigin = z.infer<typeof TaskOriginSchema>;

/** Giá trị Tổ hợp ở cột Loại nguồn của danh sách việc (việc thuộc tổ hợp). */
export const TASK_ORIGIN_GROUP = 'group';
export const TASK_ORIGIN_GROUP_LABEL = 'Tổ hợp';
/** Giá trị Tệp riêng ở cột Loại nguồn của danh sách việc (việc có tệp riêng). */
export const TASK_ORIGIN_FILE = 'file';
export const TASK_ORIGIN_FILE_LABEL = 'Tệp riêng';

/** Lựa chọn của cột Loại nguồn, theo thứ tự: các loại nguồn, Tổ hợp, Tệp riêng. */
export const ORIGIN_TYPE_OPTIONS: FieldOption[] = [
  ...SOURCE_TYPES.map((type) => ({ value: type, label: SOURCE_TYPE_LABEL[type] })),
  { value: TASK_ORIGIN_GROUP, label: TASK_ORIGIN_GROUP_LABEL },
  { value: TASK_ORIGIN_FILE, label: TASK_ORIGIN_FILE_LABEL },
];

/**
 * Lựa chọn của cột Loại nguồn cho nguồn của một việc.
 * @param origin  nguồn của việc ở dòng việc; không có: null
 * @returns       lựa chọn (giá trị, tên); không có nguồn: null
 */
export function originTypeOf(origin: TaskOrigin | null): FieldOption | null {
  if (!origin) return null;
  const value = origin.kind === 'group' ? TASK_ORIGIN_GROUP : origin.kind === 'file' ? TASK_ORIGIN_FILE : origin.type;
  return ORIGIN_TYPE_OPTIONS.find((option) => option.value === value)!;
}

/** Tổ hợp của việc ở mục Nguồn của trang việc: tên, số nguồn, tệp riêng; mở được trang tổ hợp không (có quyền xem nguồn ở nhóm của việc). */
export const TaskGroupSchema = z.object({
  id: z.string(),
  title: z.string(),
  sourceCount: z.number().int().min(0),
  files: z.array(SourceFileSchema),
  viewable: z.boolean(),
});
export type TaskGroup = z.infer<typeof TaskGroupSchema>;

/** Một nguồn ở mục Nguồn của trang việc: tên, loại, chủ thể, ngày ban hành, tệp gốc (Mất tệp, Tệp đã sửa theo lần kiểm gần nhất). */
export const TaskSourceSchema = z.object({
  id: z.string(),
  title: z.string(),
  type: z.enum(SOURCE_TYPES),
  issuer: z.string(),
  date: z.string(),
  /** tệp gốc: id (mở Trình Preview, khớp đoạn trích), tên, cỡ, Mất tệp / Tệp đã sửa */
  file: SourceFileSchema,
  /** người đang xem mở được trang nguồn (có quyền xem nguồn ở nhóm của việc); không: chỉ hiện tên */
  viewable: z.boolean(),
});
export type TaskSource = z.infer<typeof TaskSourceSchema>;

/** Một việc ở danh sách (dòng việc). Thời điểm là giờ Việt Nam 'YYYY-MM-DDTHH:mm'. */
export const TaskSummarySchema = z.object({
  /** số tăng dần, hiện là "Công việc #5" */
  id: z.number().int().positive(),
  team: TaskTeamSchema,
  title: z.string(),
  /** trạng thái lưu; trạng thái hiện tính bằng taskStatusOf */
  status: z.enum(TASK_STORED_STATUSES),
  /** hạn chót (khung thời gian: lúc kết thúc); không có: null */
  due: z.string().nullable(),
  /** khung thời gian: lúc bắt đầu, lúc kết thúc; việc theo hạn chót: null */
  start: z.string().nullable(),
  end: z.string().nullable(),
  /** Cả ngày (chỉ tính ngày): khung thời gian, hoặc hạn chót (hết ngày, 23:59) */
  allDay: z.boolean(),
  /** khung thời gian lặp lại; không lặp: null */
  repeat: TaskRepeatSchema.nullable(),
  /** cho thành viên tự đăng kí: số người cần; giao cho người: null (việc Chờ duyệt: cách đã chọn, duyệt xong mới mở đăng kí) */
  need: z.number().int().nullable(),
  /** cho tự đăng kí: hạn đăng kí; giao cho người: null */
  closeAt: z.string().nullable(),
  /** lúc xác nhận hoàn thành; chưa: null */
  doneAt: z.string().nullable(),
  createdAt: z.string(),
  /** AI đề xuất từ nguồn (người tạo hiện là "AI") */
  ai: z.boolean(),
  /** người thêm việc; việc AI đề xuất: null */
  createdBy: PersonSchema.nullable(),
  /** người theo dõi; chưa có: null. Việc Chờ duyệt: người đã chọn, duyệt xong mới giao */
  follower: PersonSchema.nullable(),
  /** lúc người theo dõi tiếp nhận; chưa: null */
  followerAcceptedAt: z.string().nullable(),
  /** người thực hiện, theo thứ tự lúc giao. Việc Chờ duyệt: người đã chọn, duyệt xong mới giao */
  doers: z.array(TaskDoerSchema),
  /** người đang xem duyệt và giao được việc ở nhóm này */
  canApprove: z.boolean(),
  /** nhóm công việc của việc (trong danh sách của nhóm của việc; việc cá nhân: nhóm công việc của tôi); chưa có: null */
  workGroup: WorkGroupSchema.nullable(),
  /** nhóm công việc của tôi người đang xem gắn cho việc (việc cá nhân: như workGroup); chưa có: null */
  myWorkGroup: WorkGroupSchema.nullable(),
  /** việc Chờ duyệt vì có người rời nhóm, đang chờ giao lại; không: null */
  regive: TaskRegiveSchema.nullable(),
  /** cho tự đăng kí: số người đã đăng kí; giao cho người: 0 */
  signupCount: z.number().int().min(0),
  /** cho tự đăng kí: tình trạng của người đang xem (đã đăng kí · đã đọc); chưa làm gì, giao cho người: null */
  mySignup: z.enum(TASK_SIGNUP_MARKS).nullable(),
  /** nguồn của việc (dòng nguồn ở dòng việc); không gắn nguồn: null */
  origin: TaskOriginSchema.nullable(),
});
export type TaskSummary = z.infer<typeof TaskSummarySchema>;

/** Trang việc: thêm nội dung, người duyệt. */
/** Một dòng Lịch sử của việc (docs 04, mục Lịch sử việc). */
export const TaskEventSchema = z.object({
  kind: z.enum(TASK_EVENT_KINDS),
  /** người làm; AI đề xuất hoặc tài khoản đã xóa: null */
  by: PersonSchema.nullable(),
  /** giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  at: z.string(),
  /** Về Chờ duyệt: những người đã rời nhóm; sự kiện khác: rỗng */
  gone: z.array(TaskGoneSchema),
});
export type TaskEvent = z.infer<typeof TaskEventSchema>;

/** Một báo cáo tiến độ (docs 04, mục Báo cáo tiến độ). Gửi báo cáo: task-reports.ts. */
export const TaskReportSchema = z.object({
  id: z.number().int().positive(),
  /** người gửi; tài khoản đã xóa: null */
  by: PersonSchema.nullable(),
  /** giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  at: z.string(),
  /** nội dung; chỉ gửi tệp: văn bản trống */
  content: RichTextDocSchema,
  /** tệp đính kèm, theo thứ tự chọn */
  files: z.array(SourceFileSchema),
});
export type TaskReport = z.infer<typeof TaskReportSchema>;

/** Một lượt đăng kí, đã đọc: người, lúc làm (giờ Việt Nam 'YYYY-MM-DDTHH:mm'). */
export const TaskSignupEntrySchema = z.object({ user: PersonSchema, at: z.string() });
export type TaskSignupEntry = z.infer<typeof TaskSignupEntrySchema>;

/** Một lượt đăng kí ở mục Đăng kí: thêm lí do được xếp khi Chốt người (vd "2 buổi trong tháng · đăng kí 01/12 08:10"); không được xếp: null. */
export const TaskRegistrationEntrySchema = TaskSignupEntrySchema.extend({ reason: z.string().nullable() });
export type TaskRegistrationEntry = z.infer<typeof TaskRegistrationEntrySchema>;

/** Mục Đăng kí ở trang việc (regSection của bản mẫu; docs 05). */
export const TaskSignupPeopleSchema = z.object({
  /** người đã đăng kí, sớm nhất trước */
  registrations: z.array(TaskRegistrationEntrySchema),
  /** người đã đọc mà không đăng kí, sớm nhất trước; không có quyền Xem thành viên: null */
  reads: z.array(TaskSignupEntrySchema).nullable(),
  /** thành viên chưa đọc (trừ người mở đăng kí), theo thứ tự vào nhóm; không có quyền Xem thành viên: null */
  unread: z.array(PersonSchema).nullable(),
});
export type TaskSignupPeople = z.infer<typeof TaskSignupPeopleSchema>;

export const TaskDetailSchema = TaskSummarySchema.extend({
  content: RichTextDocSchema,
  /** người bấm Duyệt và giao; việc thêm và giao ngay: null */
  approvedBy: PersonSchema.nullable(),
  approvedAt: z.string().nullable(),
  /** lúc giao việc; chưa giao: null */
  assignedAt: z.string().nullable(),
  /** Lịch sử, cũ nhất trước */
  history: z.array(TaskEventSchema),
  /** Báo cáo tiến độ, cũ nhất trước */
  reports: z.array(TaskReportSchema),
  /** mục Đăng kí: việc cho tự đăng kí đã mở (kể cả đã chốt người); việc giao cho người, việc Chờ duyệt: null */
  signupPeople: TaskSignupPeopleSchema.nullable(),
  /** mục Nguồn: các nguồn gắn với việc, theo thứ tự gắn (việc thuộc tổ hợp: các nguồn của tổ hợp) */
  sources: z.array(TaskSourceSchema),
  /** mục Nguồn: tổ hợp của việc; không thuộc tổ hợp: null */
  group: TaskGroupSchema.nullable(),
  /** mục Nguồn: tệp riêng của việc (ai xem được việc cũng mở được); không có: null */
  file: SourceFileSchema.nullable(),
});
export type TaskDetail = z.infer<typeof TaskDetailSchema>;

/* ---------- Chốt người (docs 05) ---------- */

/** Một người đăng kí trong hộp Chốt người: lúc đăng kí, số buổi đã được xếp (cùng đầu việc, trong tháng của ca), lí do. */
export const TaskArrangeCandidateSchema = z.object({ user: PersonSchema, at: z.string(), shifts: z.number().int().min(0), reason: z.string() });
export type TaskArrangeCandidate = z.infer<typeof TaskArrangeCandidateSchema>;

/** Một việc chờ chốt người: người đề xuất (tích sẵn), người còn lại; cả hai theo thứ tự xếp. */
export const TaskArrangeItemSchema = z.object({ task: TaskSummarySchema, picked: z.array(TaskArrangeCandidateSchema), left: z.array(TaskArrangeCandidateSchema) });
export type TaskArrangeItem = z.infer<typeof TaskArrangeItemSchema>;

/** Hộp Chốt người: các việc đã hết hạn đăng kí, ca sớm nhất trước. */
export const TaskArrangeResponseSchema = z.object({ tasks: z.array(TaskArrangeItemSchema) });
export type TaskArrangeResponse = z.infer<typeof TaskArrangeResponseSchema>;

/** Duyệt và giao ở hộp Chốt người: các việc được tích, mỗi việc những người được tích (1 tới số người cần, đều đã đăng kí). */
export const ArrangeTasksRequestSchema = z.object({
  tasks: z
    .array(z.object({ taskId: z.number().int().positive(), userIds: z.array(z.string().min(1)).min(1) }))
    .min(1)
    .refine((tasks) => new Set(tasks.map((task) => task.taskId)).size === tasks.length),
});
export type ArrangeTasksRequest = z.infer<typeof ArrangeTasksRequestSchema>;

/** Số việc đã giao. */
export const ArrangeTasksResponseSchema = z.object({ count: z.number().int().min(0) });
export type ArrangeTasksResponse = z.infer<typeof ArrangeTasksResponseSchema>;

/* ---------- Danh sách việc: một trang, số việc từng nhóm ---------- */

/**
 * Các cột của danh sách việc (ô tìm, Sắp xếp, Lọc; docs 04, mục Bảng việc, thống kê). Ngày giờ là giờ Việt Nam.
 * createdBy: id người tạo, việc AI đề xuất là TASK_AI_CREATOR · due: Thời hạn (hạn chót; khung thời gian: lúc kết thúc) · status: trạng thái hiện ·
 * doer: một trong các người thực hiện · person: người theo dõi hoặc một người thực hiện · team: nhóm của việc (Việc của tôi) ·
 * workGroup: nhóm công việc hiện ở trang đó (thẻ Phân công: của nhóm; Việc của tôi: của tôi), ô trống = Chưa có nhóm công việc ·
 * source: tên tổ hợp và các nguồn của việc (gõ chữ để lọc; sắp xếp theo tổ hợp / nguồn gắn đầu tiên) · originType: Loại nguồn của nguồn gắn đầu tiên, việc thuộc tổ hợp: TASK_ORIGIN_GROUP, ô trống = Không có nguồn.
 */
export const TASK_LIST_QUERY_FIELDS = [
  { key: 'title', type: 'text' },
  { key: 'workGroup', type: 'select' },
  { key: 'source', type: 'text' },
  { key: 'originType', type: 'select' },
  { key: 'createdBy', type: 'select' },
  { key: 'createdAt', type: 'datetime' },
  { key: 'due', type: 'datetime' },
  { key: 'status', type: 'select' },
  { key: 'follower', type: 'select' },
  { key: 'doer', type: 'select' },
  { key: 'person', type: 'select' },
  { key: 'team', type: 'select' },
] as const satisfies readonly { key: string; type: FieldType }[];

/** Giá trị cột Tạo của việc AI đề xuất (không có người tạo). */
export const TASK_AI_CREATOR = '_ai';

/** Tham số trên đường dẫn danh sách việc: lấy một nhóm của danh sách (Cần thực hiện, Quá hạn…), ngoài bộ lọc của người dùng. */
export const TASK_LIST_GROUP_PARAM = 'group';

/**
 * Đọc tham số nhóm của danh sách.
 * @param text  giá trị trên đường dẫn
 * @returns     nhóm; không có tham số: undefined; sai: null (máy chủ trả 422)
 */
export function parseTaskListGroup(text: string | undefined): TaskListGroup | undefined | null {
  if (text === undefined || text === '') return undefined;
  return (TASK_LIST_GROUPS as readonly string[]).includes(text) ? (text as TaskListGroup) : null;
}

/**
 * Các trạng thái hiện mình được thấy ở thống kê, bộ lọc (visibleStatuses của bản mẫu): Chờ duyệt chỉ khi có quyền Duyệt và giao việc hoặc Xem mọi việc.
 * @param showsProposed  có Chờ duyệt không (TaskStatsResponse.showsProposed)
 * @returns              các trạng thái, theo thứ tự
 */
export const visibleTaskStatuses = (showsProposed: boolean): TaskStatus[] => TASK_STATUSES.filter((status) => showsProposed || status !== 'proposed');

/**
 * Các cột của danh sách việc ở giao diện (thanh công cụ: Sắp xếp, Lọc), theo thứ tự của bản mẫu.
 * Lựa chọn lọc Tạo, Theo dõi, Thực hiện, Người liên quan, Nhóm máy chủ gửi kèm số việc từng nhóm (filterOptions); Nhóm công việc lấy từ khung Theo nhóm công việc.
 * @param options  mine: Việc của tôi (thêm cột Nhóm) · showsProposed: có Chờ duyệt ở cột Trạng thái · workGroups: lựa chọn của cột Nhóm công việc
 * @returns        các cột
 */
export function taskListFields({ mine, showsProposed, workGroups }: { mine: boolean; showsProposed: boolean; workGroups: readonly FieldOption[] }): TableField<TaskSummary>[] {
  const statuses = visibleTaskStatuses(showsProposed);
  const statusOf = (task: TaskSummary) => taskStatusOf(task, vietnamNow());
  const workGroupOf = (task: TaskSummary) => (mine ? task.myWorkGroup : task.workGroup);
  const fields: TableField<TaskSummary>[] = [
    { key: 'title', label: 'Công việc', type: 'text', getValue: (task) => task.title },
    { key: 'workGroup', label: 'Nhóm công việc', type: 'select', getValue: (task) => workGroupOf(task)?.id ?? null, getLabel: (task) => workGroupOf(task)?.name ?? '', options: workGroups },
    { key: 'source', label: 'Nguồn', type: 'text', getValue: (task) => task.origin?.title ?? null },
    {
      key: 'originType',
      label: 'Loại nguồn',
      type: 'select',
      getValue: (task) => originTypeOf(task.origin)?.value ?? null,
      getLabel: (task) => originTypeOf(task.origin)?.label ?? '',
      options: ORIGIN_TYPE_OPTIONS,
      getOrder: (task) => (task.origin ? ORIGIN_TYPE_OPTIONS.findIndex((option) => option.value === originTypeOf(task.origin)!.value) : ORIGIN_TYPE_OPTIONS.length),
    },
    {
      key: 'createdBy',
      label: 'Tạo',
      type: 'select',
      getValue: (task) => (task.ai ? TASK_AI_CREATOR : (task.createdBy?.id ?? null)),
      getLabel: (task) => (task.ai ? 'AI' : (task.createdBy?.name ?? '')),
    },
    { key: 'createdAt', label: 'Ngày tạo', type: 'datetime', getValue: (task) => task.createdAt },
    { key: 'due', label: 'Thời hạn', type: 'datetime', getValue: (task) => task.due },
    {
      key: 'status',
      label: 'Trạng thái',
      type: 'select',
      getValue: statusOf,
      getLabel: (task) => TASK_STATUS_LABEL[statusOf(task)],
      options: statuses.map((status) => ({ value: status, label: TASK_STATUS_LABEL[status] })),
      getOrder: (task) => TASK_STATUSES.indexOf(statusOf(task)),
    },
    { key: 'follower', label: 'Theo dõi', type: 'select', getValue: (task) => task.follower?.id ?? null, getLabel: (task) => task.follower?.name ?? '' },
    { key: 'doer', label: 'Thực hiện', type: 'select', sortable: false, getValue: (task) => task.doers[0]?.user.id ?? null },
    { key: 'person', label: 'Người liên quan', type: 'select', sortable: false, getValue: (task) => task.follower?.id ?? task.doers[0]?.user.id ?? null },
  ];
  return mine ? [...fields, { key: 'team', label: 'Nhóm', type: 'select', getValue: (task) => task.team.id, getLabel: (task) => task.team.name }] : fields;
}

/** Trả về từ GET teamTasks, myTasks: một trang việc. */
export const TaskPageResponseSchema = ListPageMetaSchema.extend({ tasks: z.array(TaskSummarySchema) });
export type TaskPageResponse = z.infer<typeof TaskPageResponseSchema>;

/** Trả về từ GET teamTaskCounts, myTaskCounts: số việc ở từng nhóm của danh sách, kèm lựa chọn lọc lấy từ dữ liệu (người, nhóm) cho bảng Lọc. */
export const TaskGroupCountsResponseSchema = ListPageMetaSchema.pick({ filterOptions: true }).extend({
  counts: z.record(z.enum(TASK_LIST_GROUPS), z.number().int().min(0)),
});
export type TaskGroupCountsResponse = z.infer<typeof TaskGroupCountsResponseSchema>;

/** Ngày 'YYYY-MM-DD'. */
const CalendarDaySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Khoảng ngày lâu nhất hỏi một lần: lưới tháng 6 tuần, năm 366 ngày. */
export const TASK_CALENDAR_MAX_DAYS = 371;

/** Tham số khoảng ngày của GET teamTaskCalendar, myTaskCalendar: [from, to), from trước to, không quá TASK_CALENDAR_MAX_DAYS ngày. */
export const TaskCalendarRangeSchema = z
  .object({ from: CalendarDaySchema, to: CalendarDaySchema })
  .refine(({ from, to }) => from < to && (Date.parse(to) - Date.parse(from)) / 86_400_000 <= TASK_CALENDAR_MAX_DAYS);
export type TaskCalendarRange = z.infer<typeof TaskCalendarRangeSchema>;

/** Trả về từ GET teamTaskCalendar, myTaskCalendar: các việc chạm khoảng ngày (chưa tách lần lặp; trình duyệt tách bằng taskCalendarItems). */
export const TaskCalendarResponseSchema = z.object({ tasks: z.array(TaskSummarySchema) });
export type TaskCalendarResponse = z.infer<typeof TaskCalendarResponseSchema>;

/** Các trạng thái của khung Theo nhóm (Việc của tôi): việc đang mở đăng kí, việc chưa xong đã giao (statusParts của bản mẫu). */
export const TASK_LOAD_STATUSES = ['signup', 'assigned', 'doing', 'soon', 'late'] as const satisfies readonly TaskStatus[];

/** Một thẻ của khung Theo nhóm: nhóm, số việc đang mở đăng kí và số việc chưa xong mình thực hiện hoặc theo dõi, theo từng trạng thái. */
export const TaskTeamLoadSchema = z.object({
  team: TaskTeamSchema,
  counts: z.record(z.enum(TASK_LOAD_STATUSES), z.number().int().min(0)),
});
export type TaskTeamLoad = z.infer<typeof TaskTeamLoadSchema>;

/** Trả về từ GET teamTaskStats, myTaskStats: đếm mọi việc mình thấy ở trang đó, không theo tìm, lọc. */
export const TaskStatsResponseSchema = z.object({
  /** số việc theo trạng thái hiện */
  statuses: z.record(z.enum(TASK_STATUSES), z.number().int().min(0)),
  /** có Chờ duyệt ở thống kê, bộ lọc không: quyền Duyệt và giao việc hoặc Xem mọi việc (Việc của tôi: ở bất kì nhóm nào) */
  showsProposed: z.boolean(),
  /** khung Theo nhóm (chỉ Việc của tôi; thẻ Phân công: []): mỗi nhóm mình ở một thẻ, nhiều việc trước, bằng nhau thì nhiều Quá hạn trước, rồi theo tên */
  teams: z.array(TaskTeamLoadSchema),
});
export type TaskStatsResponse = z.infer<typeof TaskStatsResponseSchema>;

/** Trả về từ GET assignees: thành viên theo thứ tự vào nhóm. */
export const TaskAssigneesResponseSchema = z.object({ people: z.array(PersonSchema) });
export type TaskAssigneesResponse = z.infer<typeof TaskAssigneesResponseSchema>;

/**
 * Người theo dõi, người thực hiện (hộp Đổi người; nhóm Phân công của hộp Sửa, việc đã giao).
 * Thêm việc, khung Phân công của việc Chờ duyệt dùng hai ô này trong TaskPlanSchema.
 */
export const TaskPeopleSchema = z.object({
  /** người theo dõi; '' = chưa chọn */
  followerId: z.string(),
  /** người thực hiện, theo thứ tự chọn */
  doerIds: z.array(z.string()).transform((doerIds) => [...new Set(doerIds)]),
});
export type TaskPeople = z.infer<typeof TaskPeopleSchema>;

/** Ô Thời gian của việc (nhóm Thời gian của form Thêm việc, hộp Sửa; khung Phân công của việc Chờ duyệt). '' = chưa nhập. */
export const TaskTimeSchema = z.object({
  timeKind: z.enum(TASK_TIME_KINDS),
  /** hạn chót (Cả ngày: máy chủ lấy hết ngày, 23:59) */
  due: z.string().trim(),
  /** khung thời gian: lúc bắt đầu, lúc kết thúc (Cả ngày: 00:00, 23:59) */
  start: z.string().trim(),
  end: z.string().trim(),
  /** Cả ngày (chỉ tính ngày) của khung thời gian hoặc hạn chót */
  allDay: z.boolean(),
  /** khung thời gian lặp lại; không lặp: null */
  repeat: TaskRepeatInputSchema.nullable(),
});
export type TaskTime = z.infer<typeof TaskTimeSchema>;

/**
 * Phân công và thời gian của việc (nhóm Phân công, Thời gian của form Thêm việc; khung Phân công của việc Chờ duyệt).
 * Thời điểm là giờ Việt Nam 'YYYY-MM-DDTHH:mm'; '' = chưa nhập. Ô của cách không chọn bị bỏ qua.
 */
export const TaskPlanSchema = TaskPeopleSchema.extend(TaskTimeSchema.shape).extend({
  assignMode: z.enum(TASK_ASSIGN_MODES),
  /** cho tự đăng kí: số người cần; ô trống / sai: null */
  need: z.number().int().nullable(),
  /** cho tự đăng kí: hạn đăng kí */
  closeAt: z.string().trim(),
});
export type TaskPlan = z.infer<typeof TaskPlanSchema>;

/**
 * Ô Nhóm công việc của form việc: chọn nhóm có sẵn ({ id }) · tạo mới ngay trong form ({ name }; trùng tên nhóm đã có thì máy chủ chọn nhóm đó) ·
 * không thuộc nhóm công việc nào (null). Danh sách là của nhóm của việc (việc cá nhân: nhóm công việc của tôi).
 */
export const TaskWorkGroupInputSchema = z.union([z.object({ id: z.string() }), z.object({ name: z.string() })]).nullable();
export type TaskWorkGroupInput = z.infer<typeof TaskWorkGroupInputSchema>;

/** Nguồn riêng lẻ của việc (ô Nguồn): tối đa một nguồn, của nhóm của việc hoặc nhóm khác chia sẻ cho; việc cá nhân: nguồn ở Nguồn của tôi. */
export const TaskSourceIdsSchema = z.array(z.string()).max(1, 'Mỗi việc chỉ gắn một nguồn riêng lẻ. Muốn nhiều nguồn thì dùng tổ hợp.');

/** Tên trường multipart của thêm / sửa việc có tệp riêng tải lên: 'task' là JSON (CreateTaskRequest / EditTaskRequest), 'file' là tệp. */
export const TASK_FORM_PARTS = { task: 'task', file: 'file' } as const;

/**
 * Thẻ Tệp riêng của ô Nguồn: giữ tệp đang có (sửa việc) · tệp tải lên (gửi ở trường 'file' của multipart) · tệp chọn trên Google Drive (tài khoản Drive của mình, id tệp).
 * Có tệp riêng thì không có nguồn riêng lẻ, tổ hợp (sourceIds rỗng, groupId null).
 */
export const TaskFileInputSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('keep') }),
  z.object({ kind: z.literal('upload') }),
  z.object({ kind: z.literal('drive'), drive: DriveFileChoiceSchema }),
]);
export type TaskFileInput = z.infer<typeof TaskFileInputSchema>;

/** Body của POST thêm việc (form Thêm việc mới): tên, nội dung, nhóm công việc, phân công, thời gian. Nhóm cá nhân bỏ qua phân công (mình làm, mình theo dõi). */
export const CreateTaskRequestSchema = TaskPlanSchema.extend({
  title: z.string().trim(),
  content: RichTextDocSchema,
  workGroup: TaskWorkGroupInputSchema,
  /** khung thời gian lặp lại: Tạo thành một việc / mỗi buổi một việc; không lặp thì bỏ qua */
  split: z.enum(TASK_SPLIT_MODES),
  /** ô Nguồn: các nguồn gắn với việc (form chọn một nguồn). Cần quyền xem nguồn ở nhóm của việc */
  sourceIds: TaskSourceIdsSchema.default([]),
  /** ô Nguồn, Tổ hợp nguồn: việc thuộc tổ hợp này (nguồn của việc là các nguồn của tổ hợp, sourceIds bỏ qua); không: null */
  groupId: z.string().nullable().default(null),
  /** ô Nguồn, Tệp riêng: tệp tải lên hoặc từ Drive (không có 'keep'); không: null. Mỗi buổi một việc thì các việc dùng chung tệp */
  file: TaskFileInputSchema.nullable().default(null),
});
export type CreateTaskRequest = z.infer<typeof CreateTaskRequestSchema>;

/**
 * Body của PUT sửa việc (hộp Sửa công việc): tên, nội dung, nhóm công việc, thời gian; people: người mới khi việc đã giao và người sửa có quyền Duyệt và giao việc
 * (giữ mốc như đổi người), còn lại null (không đổi người). Cách chọn người làm, số người cần, hạn đăng kí không sửa ở đây.
 */
export const EditTaskRequestSchema = TaskTimeSchema.extend({
  title: z.string().trim(),
  content: RichTextDocSchema,
  workGroup: TaskWorkGroupInputSchema,
  people: TaskPeopleSchema.nullable(),
  /** ô Nguồn: các nguồn mới của việc; form không có ô Nguồn (không có quyền xem nguồn): null, giữ nguyên (cả tổ hợp) */
  sourceIds: TaskSourceIdsSchema.nullable().default(null),
  /** ô Nguồn, Tổ hợp nguồn: việc thuộc tổ hợp này (sourceIds bỏ qua); nguồn riêng lẻ: null (việc ra khỏi tổ hợp). sourceIds null thì bỏ qua */
  groupId: z.string().nullable().default(null),
  /** ô Nguồn, Tệp riêng: giữ / tải lên / từ Drive; không có tệp riêng: null (bỏ tệp đang có). sourceIds null thì bỏ qua */
  file: TaskFileInputSchema.nullable().default(null),
});
export type EditTaskRequest = z.infer<typeof EditTaskRequestSchema>;

/** Trả về từ POST thêm việc: các việc vừa thêm (mỗi buổi một việc thì nhiều việc, theo thứ tự buổi). */
export const CreateTaskResponseSchema = z.object({ tasks: z.array(TaskSummarySchema).min(1) });
export type CreateTaskResponse = z.infer<typeof CreateTaskResponseSchema>;

/** Body của POST tiếp nhận: phần của mình muốn tiếp nhận (một người vừa theo dõi vừa thực hiện thì bấm hai nút). */
export const AcceptTaskRequestSchema = z.object({ role: z.enum(TASK_ACCEPT_ROLES) });
export type AcceptTaskRequest = z.infer<typeof AcceptTaskRequestSchema>;

/** Body của PUT nhóm công việc của tôi của một việc (ô chọn ở trang việc): id nhóm công việc của tôi; bỏ: null. */
export const SetMyWorkGroupRequestSchema = z.object({ workGroupId: z.string().nullable() });
export type SetMyWorkGroupRequest = z.infer<typeof SetMyWorkGroupRequestSchema>;

/** Lỗi theo ô của form Thêm việc, khung Phân công. when: ô Thời gian. */
export type TaskFormErrors = Partial<Record<'title' | 'content' | 'workGroup' | 'when' | 'followerId' | 'doerIds' | 'need' | 'closeAt', string>>;

/**
 * Kiểm phân công, thời gian như máy chủ (peopleErrors, readTaskTime của bản mẫu).
 * @param plan            phân công, thời gian
 * @param peopleRequired  giao cho người thì phải chọn người theo dõi, người thực hiện (thêm và giao, Duyệt và giao); thêm chờ duyệt, lưu phân công thì không
 * @param now             giờ Việt Nam hiện tại (hạn đăng kí phải sau bây giờ)
 * @returns               lỗi theo ô; rỗng là đúng hết
 */
export function taskPlanErrors(plan: TaskPlan, peopleRequired: boolean, now: string): TaskFormErrors {
  const errors = taskTimeErrors(plan);

  // Cho tự đăng kí: số người, hạn đăng kí sau bây giờ, trước lúc bắt đầu (khung thời gian) hoặc trước hạn chót
  if (plan.assignMode === 'signup') {
    if (plan.need === null || plan.need < TASK_NEED_RANGE.min || plan.need > TASK_NEED_RANGE.max) errors.need = TASK_MESSAGES.needRange;
    if (!plan.closeAt) errors.closeAt = TASK_MESSAGES.closeAtRequired;
    else if (!isVietnamTime(plan.closeAt)) errors.closeAt = TASK_MESSAGES.dateInvalid;
    else if (plan.closeAt <= now) errors.closeAt = TASK_MESSAGES.closeAtPast;
    else if (plan.timeKind === 'span' && plan.start && plan.closeAt > plan.start) errors.closeAt = TASK_MESSAGES.closeAtAfterStart;
    else if (plan.timeKind === 'due' && plan.due && plan.closeAt >= taskDueOf(plan.due, plan.allDay)) errors.closeAt = TASK_MESSAGES.closeAtAfterDue;
    return errors;
  }

  // Giao cho người
  return peopleRequired ? { ...errors, ...taskPeopleErrors(plan) } : errors;
}

/**
 * Kiểm ô Thời gian.
 * @param time  ô Thời gian
 * @returns     { when: câu lỗi }; đúng: {}
 */
function taskTimeErrors(time: TaskTime): TaskFormErrors {
  const when = taskTimeError(time);
  return when ? { when } : {};
}

/**
 * Câu lỗi của ô Thời gian: hạn chót, hoặc khung thời gian (kết thúc sau bắt đầu; lặp lại: xem repeatError).
 * @param time  ô Thời gian
 * @returns     câu lỗi; đúng: undefined
 */
function taskTimeError(time: TaskTime): string | undefined {
  if (time.timeKind === 'due') {
    if (!time.due) return TASK_MESSAGES.dueRequired;
    return isVietnamTime(time.due) ? undefined : TASK_MESSAGES.dateInvalid;
  }
  if (!time.start) return TASK_MESSAGES.startRequired;
  if (!time.end) return TASK_MESSAGES.endRequired;
  if (!isVietnamTime(time.start) || !isVietnamTime(time.end)) return TASK_MESSAGES.dateInvalid;
  return repeatError(time);
}

/**
 * Kiểm người đã chọn đủ (giao cho người: thêm và giao, Duyệt và giao, đổi người).
 * @param people  người theo dõi, người thực hiện
 * @returns       lỗi theo ô; rỗng là đủ
 */
export function taskPeopleErrors(people: TaskPeople): TaskFormErrors {
  const errors: TaskFormErrors = {};
  if (!people.followerId) errors.followerId = TASK_MESSAGES.followerRequired;
  if (!people.doerIds.length) errors.doerIds = TASK_MESSAGES.doersRequired;
  return errors;
}

/**
 * Kiểm khung thời gian đã nhập đủ, đúng dạng (readTaskTime của bản mẫu): không lặp thì kết thúc sau bắt đầu;
 * lặp lại thì ngày kết thúc sau ngày bắt đầu, giờ kết thúc sau giờ bắt đầu, có thứ (các thứ trong tuần), có ít nhất một lần lặp.
 * @param plan  ô Thời gian (khung thời gian)
 * @returns     câu lỗi; đúng: undefined
 */
function repeatError(plan: TaskTime): string | undefined {
  if (!plan.repeat) return plan.end <= plan.start ? TASK_MESSAGES.endBeforeStart : undefined;
  if (plan.end.slice(0, 10) <= plan.start.slice(0, 10)) return TASK_MESSAGES.repeatEndDay;
  if (plan.end.slice(11) <= plan.start.slice(11)) return TASK_MESSAGES.repeatEndTime;
  if ('days' in plan.repeat && !plan.repeat.days.length) return TASK_MESSAGES.repeatNoDays;
  if (!taskOccurrences(plan).length) return TASK_MESSAGES.repeatNoOccurrence;
  return undefined;
}

/**
 * Câu báo sau khi thêm việc, theo trạng thái; mỗi buổi một việc thì kèm số việc (như bản mẫu).
 * @param status  trạng thái của việc vừa thêm
 * @param count   số việc vừa thêm
 * @returns       vd 'Đã mở đăng kí (3 việc, mỗi buổi một việc)'
 */
export function taskCreatedMessage(status: keyof typeof TASK_MESSAGES.created, count: number): string {
  return TASK_MESSAGES.created[status] + (count > 1 ? ` (${count} việc, mỗi buổi một việc)` : '');
}

/**
 * Kiểm form Thêm việc như máy chủ: tên, nội dung, rồi phân công, thời gian.
 * @param taskInput       dữ liệu form
 * @param peopleRequired  xem taskPlanErrors
 * @param now             giờ Việt Nam hiện tại
 * @returns               lỗi theo ô; rỗng là đúng hết
 */
export function taskCreateErrors(taskInput: CreateTaskRequest, peopleRequired: boolean, now: string): TaskFormErrors {
  return { ...taskTextErrors(taskInput), ...taskPlanErrors(taskInput, peopleRequired, now) };
}

/**
 * Kiểm tên, nội dung công việc, tên nhóm công việc tạo mới trong form (form Thêm việc, hộp Sửa).
 * @param taskInput  tên, nội dung, nhóm công việc
 * @returns          lỗi theo ô; rỗng là đúng
 */
function taskTextErrors(taskInput: Pick<CreateTaskRequest, 'title' | 'content' | 'workGroup'>): TaskFormErrors {
  const errors: TaskFormErrors = {};
  if (!taskInput.title.trim()) errors.title = TASK_MESSAGES.titleRequired;
  if (isRichTextEmpty(taskInput.content)) errors.content = TASK_MESSAGES.contentRequired;
  const newName = taskInput.workGroup && 'name' in taskInput.workGroup ? normalizeWorkGroupName(taskInput.workGroup.name) : null;
  if (newName !== null && !newName) errors.workGroup = WORK_GROUP_MESSAGES.nameRequired;
  else if (newName && newName.length > WORK_GROUP_NAME_MAX) errors.workGroup = WORK_GROUP_MESSAGES.nameTooLong;
  return errors;
}

/**
 * Kiểm hộp Sửa công việc như máy chủ: tên, nội dung, thời gian, người (khi có ô Phân công).
 * @param taskInput  dữ liệu form
 * @returns          lỗi theo ô; rỗng là đúng hết
 */
export function taskEditErrors(taskInput: EditTaskRequest): TaskFormErrors {
  return { ...taskTextErrors(taskInput), ...taskTimeErrors(taskInput), ...(taskInput.people ? taskPeopleErrors(taskInput.people) : {}) };
}

/* ---------- Câu thông báo ---------- */

export const TASK_MESSAGES = {
  /** POST thêm việc, theo trạng thái của việc vừa thêm */
  created: { proposed: 'Đã thêm việc, chờ duyệt', assigned: 'Đã thêm và giao việc', doing: 'Đã thêm việc', signup: 'Đã mở đăng kí' },
  /** PUT phân công */
  planSaved: 'Đã lưu phân công',
  /** POST Duyệt và giao, theo trạng thái sau khi duyệt */
  approved: { assigned: 'Đã duyệt và giao', signup: 'Đã duyệt, mở đăng kí' },
  /** POST tiếp nhận (như bản mẫu) */
  accepted: 'Đã tiếp nhận công việc',
  /** POST báo xong (như bản mẫu) */
  finished: 'Đã báo xong phần việc của bạn',
  /** POST xác nhận hoàn thành (như bản mẫu) */
  completed: 'Đã xác nhận hoàn thành công việc',
  /** PUT sửa việc (như bản mẫu) */
  saved: 'Đã lưu thay đổi',
  /** PUT đổi người (như bản mẫu) */
  reassigned: 'Đã đổi người',
  /** DELETE việc (như bản mẫu) */
  deleted: 'Đã xóa công việc',
  /** POST báo cáo tiến độ (như bản mẫu) */
  reported: 'Đã gửi báo cáo tiến độ',
  /** POST đăng kí, DELETE hủy đăng kí, POST Đã đọc (như bản mẫu) */
  registered: 'Đã đăng kí việc',
  unregistered: 'Đã hủy đăng kí',
  markedRead: 'Đã ghi nhận bạn đã đọc',
  /** POST Chốt người (như bản mẫu) */
  arranged: (count: number) => `Đã xếp lịch và giao ${count} việc`,
  /** POST xác nhận hoàn thành khi mình là người thực hiện cuối cùng kiêm người theo dõi: báo xong luôn (ô tích ở danh sách, như bản mẫu) */
  markedDone: 'Đã đánh dấu hoàn thành công việc',
  titleRequired: 'Nhập tên công việc.',
  contentRequired: 'Nhập nội dung công việc.',
  dueRequired: 'Nhập hạn chót.',
  dateInvalid: 'Ngày không hợp lệ.',
  startRequired: 'Nhập ngày bắt đầu.',
  endRequired: 'Nhập ngày kết thúc.',
  endBeforeStart: 'Lúc kết thúc phải sau lúc bắt đầu.',
  repeatEndDay: 'Lặp lại thì ngày kết thúc phải sau ngày bắt đầu.',
  repeatEndTime: 'Giờ kết thúc phải sau giờ bắt đầu.',
  repeatNoDays: 'Chọn ít nhất một thứ trong tuần.',
  repeatNoOccurrence: 'Khoảng ngày này không có thứ nào đã chọn.',
  followerRequired: 'Chọn người theo dõi.',
  doersRequired: 'Chọn ít nhất một người thực hiện.',
  needRange: `Từ ${TASK_NEED_RANGE.min} đến ${TASK_NEED_RANGE.max} người.`,
  closeAtRequired: 'Nhập hạn đăng kí.',
  closeAtPast: 'Hạn đăng kí đã qua, chọn thời điểm sau bây giờ.',
  closeAtAfterStart: 'Hạn đăng kí phải trước lúc việc bắt đầu.',
  closeAtAfterDue: 'Hạn đăng kí phải trước hạn chót.',
  /** Người theo dõi / thực hiện không ở nhóm (422) */
  personNotMember: 'Người được chọn không ở nhóm này.',
  /** Thêm việc mà thiếu quyền (403) */
  createForbidden: 'Bạn cần quyền Thêm việc để làm việc này.',
  /** Xem người chọn được mà không có quyền Thêm việc, Duyệt và giao việc (403) */
  pickPeopleForbidden: 'Bạn cần quyền Thêm việc hoặc Duyệt và giao việc để chọn người.',
  /** Duyệt và giao mà thiếu quyền (403) */
  approveForbidden: 'Bạn cần quyền Duyệt và giao việc để làm việc này.',
  /** Lưu phân công mà không phải người thêm việc, không có quyền Duyệt và giao việc (403) */
  planForbidden: 'Chỉ người thêm việc hoặc người có quyền Duyệt và giao việc đổi được phân công.',
  /** Sửa việc đã hoàn thành, hoặc không phải người duyệt / người theo dõi / người thêm việc (403) */
  editForbidden: 'Việc đã hoàn thành, hoặc bạn không có quyền sửa việc này.',
  /** Đổi người mà thiếu quyền Duyệt và giao việc, hoặc việc chưa giao / đã xong (403) */
  reassignForbidden: 'Chỉ người có quyền Duyệt và giao việc đổi được người, khi việc đã giao và chưa hoàn thành.',
  /** Xóa mà không phải người thêm việc, không có quyền Duyệt và giao việc (403) */
  deleteForbidden: 'Chỉ người thêm việc hoặc người có quyền Duyệt và giao việc xóa được việc này.',
  /** Lưu phân công, Duyệt và giao việc đang chờ giao lại mà chọn cho tự đăng kí (422) */
  /** Lưu phân công, Duyệt và giao việc không còn Chờ duyệt (409) */
  notProposed: 'Việc này đã được duyệt.',
  /** Tiếp nhận mà không phải người theo dõi / người thực hiện, hoặc đã tiếp nhận, hoặc việc không còn Đã giao (409) */
  cannotAccept: 'Bạn không còn phần nào cần tiếp nhận ở việc này.',
  /** Báo xong mà không phải người thực hiện, hoặc đã báo xong, hoặc việc không Đang làm (409) */
  cannotFinish: 'Bạn không còn phần việc nào cần báo xong ở việc này.',
  /** Xác nhận hoàn thành mà không phải người theo dõi, hoặc việc không Đang làm (409) */
  cannotComplete: 'Việc này không còn chờ bạn xác nhận hoàn thành.',
  /** Báo cáo tiến độ mà không phải người theo dõi / người thực hiện, hoặc việc không Đã giao / Đang làm (409) */
  cannotReport: 'Chỉ người theo dõi, người thực hiện gửi được báo cáo, khi việc đã giao và chưa hoàn thành.',
  /** Đăng kí / hủy đăng kí / Đã đọc khi việc không còn mở đăng kí, đã hết hạn đăng kí, hoặc đã đăng kí / chưa đăng kí / đã đọc rồi (409) */
  cannotRegister: 'Việc đã hết hạn đăng kí hoặc không còn mở đăng kí.',
  cannotUnregister: 'Bạn chưa đăng kí việc này, hoặc đã hết hạn đăng kí.',
  cannotMarkRead: 'Bạn đã đọc hoặc đã đăng kí việc này, hoặc đã hết hạn đăng kí.',
  /** Chốt người mà thiếu quyền Duyệt và giao việc (403) */
  arrangeForbidden: 'Bạn cần quyền Duyệt và giao việc để chốt người.',
  /** Chốt người cho việc không còn chờ chốt (đã chốt, đã xóa, chưa hết hạn đăng kí) (409) */
  arrangeStale: 'Có việc đã được chốt hoặc không còn chờ chốt người. Mở lại hộp Chốt người.',
  /** Người được tích chưa đăng kí việc, hoặc quá số người cần (422) */
  arrangePickInvalid: 'Người được chọn phải đã đăng kí việc, không quá số người cần.',
  /** Xác nhận hoàn thành khi còn người thực hiện chưa báo xong (409) */
  doersNotFinished: 'Còn người thực hiện chưa báo xong phần việc.',
  /** Lí do khóa nút Xác nhận hoàn thành (title của nút, như bản mẫu) */
  completeLocked: 'Chờ tất cả người thực hiện báo xong',
  /** Gắn nguồn mà không có quyền xem nguồn ở nhóm của việc (403) */
  sourceForbidden: 'Bạn cần quyền Xem nguồn ở nhóm này để gắn nguồn vào việc.',
  /** Nguồn không có, hoặc nhóm của việc không dùng được (không của nhóm, không được chia sẻ cho nhóm) (422) */
  sourceNotAllowed: 'Nguồn không còn, hoặc nhóm của việc không dùng được nguồn này.',
  groupNotAllowed: 'Tổ hợp không còn, hoặc nhóm của việc không dùng được tổ hợp này.',
  /** Gửi cùng lúc tệp riêng với nguồn riêng lẻ / tổ hợp, giữ tệp riêng khi việc chưa có, báo tải lên mà không gửi tệp (422) */
  fileChoiceInvalid: 'Việc chỉ có một trong ba: một nguồn riêng lẻ, một tổ hợp, hoặc một tệp riêng.',
  /** Ô Thuộc nhóm của form Thêm việc: chọn nhóm mình không có quyền Thêm việc */
  teamCannotCreate: 'Bạn không có quyền Thêm việc ở nhóm này.',
  /** Ô Thuộc nhóm của form Thêm việc: nhóm đã chọn không dùng được nguồn đang chọn ở ô Nguồn */
  teamCannotUseSource: 'Nhóm này không dùng được nguồn đang chọn.',
  teamCannotUseGroup: 'Nhóm này không dùng được tổ hợp đang chọn.',
  teamCannotUseFile: 'Nhóm này không cho thêm tệp riêng (cần quyền Thêm, sửa nguồn).',
  /** Việc không có, hoặc mình không thấy được (404) */
  404: 'Không có công việc này, hoặc bạn không xem được.',
  /** Body sai định dạng (422) */
  422: 'Thông tin công việc chưa hợp lệ.',
} as const;
