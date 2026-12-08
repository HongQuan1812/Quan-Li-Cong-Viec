/* Luật trạng thái công việc (docs 04, task-status.js của bản mẫu): trạng thái hiện tính từ trạng thái lưu và thời gian,
   ai đã tiếp nhận / báo xong. Máy chủ tính khi trả việc; giao diện tính lại khi cần (còn bao lâu). */
import type { TaskAcceptRole, TaskSignupMark, TaskStatus, TaskStoredStatus } from '../aux-schema/tasks--status';
import type { TaskEventKind } from '../aux-schema/tasks--events';

/** Còn từ ngần này ngày trở xuống tới hạn chót thì Sắp tới hạn (SOON_DAYS của bản mẫu). */
export const SOON_DAYS = 3;

/** Một ngày, tính bằng mili giây. */
export const DAY_MS = 86_400_000;

/** Người trong việc: luật chỉ cần id. */
export interface TaskPersonRef {
  id: string;
}

/** Một người thực hiện và các mốc của người đó. */
export interface TaskDoerRef {
  user: TaskPersonRef;
  /** lúc tiếp nhận; chưa: null */
  acceptedAt: string | null;
  /** lúc báo xong phần việc; chưa: null */
  finishedAt: string | null;
}

/** Một người đã rời nhóm ở một lần giao lại và phần người đó giữ. */
export interface TaskGoneRef<Person extends TaskPersonRef = TaskPersonRef> {
  user: Person;
  role: TaskAcceptRole;
}

/** Phần của việc mà các luật đọc (TaskSummary của api-contract có đủ). Thời điểm là giờ Việt Nam 'YYYY-MM-DDTHH:mm'. */
export interface TaskRuleInput {
  status: TaskStoredStatus;
  /** hạn chót; không có: null */
  due: string | null;
  /** lúc xác nhận hoàn thành; chưa: null */
  doneAt: string | null;
  /** AI đề xuất từ nguồn (không có người thêm) */
  ai: boolean;
  createdBy: TaskPersonRef | null;
  follower: TaskPersonRef | null;
  /** lúc người theo dõi tiếp nhận; chưa: null */
  followerAcceptedAt: string | null;
  doers: readonly TaskDoerRef[];
  /** việc Chờ duyệt vì có người rời nhóm, đang chờ giao lại; không: null */
  regive: { gone: readonly TaskGoneRef[] } | null;
  /** việc cho tự đăng kí: tình trạng của người đang xem (đã đăng kí · đã đọc); chưa làm gì, việc giao cho người: null */
  mySignup: TaskSignupMark | null;
}

/**
 * Số mili giây từ lúc này tới lúc kia (âm là đã qua).
 * @param from  giờ Việt Nam 'YYYY-MM-DDTHH:mm'
 * @param to    giờ Việt Nam 'YYYY-MM-DDTHH:mm'
 * @returns     to − from, tính bằng mili giây
 */
export function msBetween(from: string, to: string): number {
  return Date.parse(`${to}:00Z`) - Date.parse(`${from}:00Z`);
}

/**
 * Trạng thái hiện của việc (stOf của bản mẫu). Thứ tự xét: Chờ duyệt / Đang mở đăng kí → Hoàn thành → Quá hạn → Sắp tới hạn → trạng thái lưu.
 * @param task  việc
 * @param now   giờ Việt Nam hiện tại 'YYYY-MM-DDTHH:mm'
 * @returns     một trong 8 trạng thái hiện
 */
export function taskStatusOf(task: Pick<TaskRuleInput, 'status' | 'due' | 'doneAt'>, now: string): TaskStatus {
  if (task.status === 'proposed' || task.status === 'signup') return task.status;
  if (task.status === 'done') return task.due && task.doneAt && task.doneAt > task.due ? 'overdone' : 'ontime';
  if (task.due && msBetween(now, task.due) < 0) return 'late';
  if (task.due && msBetween(now, task.due) <= SOON_DAYS * DAY_MS) return 'soon';
  return task.status;
}

/**
 * Người theo dõi và mọi người thực hiện đã tiếp nhận chưa (allAcc của bản mẫu): đủ thì việc vào Đang làm.
 * @param task  việc
 * @returns     true nếu đủ
 */
export function allTaskPeopleAccepted(task: Pick<TaskRuleInput, 'followerAcceptedAt' | 'doers'>): boolean {
  return !!task.followerAcceptedAt && task.doers.length > 0 && task.doers.every((doer) => !!doer.acceptedAt);
}

/**
 * Mọi người thực hiện đã báo xong phần việc chưa (allFin của bản mẫu): đủ thì người theo dõi Xác nhận hoàn thành được.
 * @param task  việc
 * @returns     true nếu đủ
 */
export function allTaskDoersFinished(task: Pick<TaskRuleInput, 'doers'>): boolean {
  return task.doers.length > 0 && task.doers.every((doer) => !!doer.finishedAt);
}

/**
 * Người này có là người thực hiện của việc không.
 * @param task    việc
 * @param userId  id người dùng
 * @returns       true nếu có
 */
export const isTaskDoer = (task: Pick<TaskRuleInput, 'doers'>, userId: string) => task.doers.some((doer) => doer.user.id === userId);

/**
 * Người này có là người theo dõi của việc không.
 * @param task    việc
 * @param userId  id người dùng
 * @returns       true nếu có
 */
export const isTaskFollower = (task: Pick<TaskRuleInput, 'follower'>, userId: string) => task.follower?.id === userId;

/**
 * Người này có là người thêm việc không (việc AI đề xuất không có người thêm).
 * @param task    việc
 * @param userId  id người dùng
 * @returns       true nếu có
 */
export const isTaskCreator = (task: Pick<TaskRuleInput, 'ai' | 'createdBy'>, userId: string) => !task.ai && task.createdBy?.id === userId;

/**
 * Màu chấm của một sự kiện ở mục Lịch sử: trạng thái việc chuyển sang (statusColor của bản mẫu); không đổi trạng thái thì null (chấm xám nhạt).
 * Xác nhận hoàn thành: đúng hạn hay trễ hạn theo việc.
 * @param kind  loại sự kiện
 * @param task  việc (hạn chót, lúc hoàn thành)
 * @returns     trạng thái hiện để lấy màu, hoặc null
 */
export function taskEventTone(kind: TaskEventKind, task: Pick<TaskRuleInput, 'due' | 'doneAt'>): TaskStatus | null {
  switch (kind) {
    case 'propose':
    case 'aiPropose':
    case 'sendBack':
      return 'proposed';
    case 'createAssign':
    case 'approveAssign':
    case 'arrange':
      return 'assigned';
    case 'createSignup':
    case 'approveSignup':
      return 'signup';
    case 'acceptFollow':
    case 'acceptDo':
      return 'doing';
    case 'complete':
      return taskStatusOf({ ...task, status: 'done' }, '');
    case 'savePlan':
    case 'finish':
    case 'read':
    case 'register':
      return null;
  }
}

/** Người theo dõi, người thực hiện sau khi đổi người, và trạng thái mới. */
export interface ReassignedTaskPeople<Doer extends TaskDoerRef> {
  /** lúc người theo dõi tiếp nhận: giữ nếu vẫn là người cũ, người mới thì null */
  followerAcceptedAt: string | null;
  /** người thực hiện mới theo thứ tự chọn; người còn giữ giữ mốc tiếp nhận, báo xong */
  doers: Doer[];
  /** chưa đủ người tiếp nhận → Đã giao; đủ → Đang làm */
  status: TaskStoredStatus;
}

/**
 * Đổi người của việc đã giao (docs 04, mục Sửa, đổi người, xóa; nhánh reassign của openForm ở bản mẫu), cũng là giao lại việc có người rời nhóm (bindApprove của bản mẫu):
 * người còn giữ giữ mốc tiếp nhận, xong phần việc; người mới phải tiếp nhận; người theo dõi đổi thì người mới phải tiếp nhận lại.
 * @param task        việc trước khi đổi
 * @param followerId  người theo dõi mới
 * @param doers       người thực hiện mới (chưa có mốc), theo thứ tự chọn
 * @returns           mốc, trạng thái sau khi đổi
 */
export function reassignTaskPeople<Doer extends TaskDoerRef>(
  task: Pick<TaskRuleInput, 'follower' | 'followerAcceptedAt' | 'doers'>,
  followerId: string,
  doers: readonly Doer[],
): ReassignedTaskPeople<Doer> {
  const followerAcceptedAt = task.follower?.id === followerId ? task.followerAcceptedAt : null;
  const keptDoers = doers.map((doer) => {
    const before = task.doers.find((old) => old.user.id === doer.user.id);
    return { ...doer, acceptedAt: before?.acceptedAt ?? null, finishedAt: before?.finishedAt ?? null };
  });
  const accepted = allTaskPeopleAccepted({ followerAcceptedAt, doers: keptDoers });
  return { followerAcceptedAt, doers: keptDoers, status: accepted ? 'doing' : 'assigned' };
}

/**
 * Tên những người đã rời ở một lần giao lại (goneText của bản mẫu): người thực hiện trước, người theo dõi sau.
 * @param gone  người đã rời, theo thứ tự rời
 * @returns     vd 'Bình (thực hiện), An (theo dõi)'
 */
export function taskGoneText(gone: readonly TaskGoneRef<TaskPersonRef & { name: string }>[]): string {
  const ordered = [...gone.filter((person) => person.role === 'do'), ...gone.filter((person) => person.role === 'follow')];
  return ordered.map((person) => `${person.user.name} (${person.role === 'do' ? 'thực hiện' : 'theo dõi'})`).join(', ');
}
