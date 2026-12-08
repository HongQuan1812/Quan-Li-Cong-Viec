/* Danh sách việc dạng to-do (todo-list.js của bản mẫu): việc chia nhóm theo trạng thái, ô đánh dấu ở đầu dòng.
   Hai phần: Trạng thái việc (theo trạng thái của việc) · Riêng bạn (tình trạng riêng của người đang xem). */
import { canCompleteTask, canFinishAndCompleteTask } from './tasks--access';
import { taskStatusOf, isTaskDoer, isTaskFollower, type TaskRuleInput } from './tasks--status';

/** Các nhóm của danh sách, theo thứ tự hiện. */
export const TASK_LIST_GROUPS = ['active', 'late', 'signup', 'pending', 'done', 'regive', 'registered', 'read', 'mine'] as const;
export type TaskListGroup = (typeof TASK_LIST_GROUPS)[number];

/** Tên nhóm. */
export const TASK_LIST_GROUP_LABEL: Record<TaskListGroup, string> = {
  active: 'Cần thực hiện',
  late: 'Quá hạn',
  signup: 'Đang mở đăng kí',
  pending: 'Chờ duyệt',
  done: 'Hoàn thành',
  regive: 'Cần giao lại',
  registered: 'Đã đăng kí',
  read: 'Đã đọc',
  mine: 'Xong phần mình',
};

/** Hai phần của danh sách và các nhóm của từng phần. */
export const TASK_LIST_PARTS = [
  { key: 'main', title: 'Trạng thái việc', groups: ['active', 'late', 'signup', 'pending', 'done'] },
  { key: 'own', title: 'Riêng bạn', groups: ['regive', 'registered', 'read', 'mine'] },
] as const satisfies readonly { key: string; title: string; groups: readonly TaskListGroup[] }[];

/**
 * Việc nằm ở nhóm nào của danh sách (todoGroupKey của bản mẫu).
 * Việc đang chờ giao lại (có người rời nhóm) ở Cần giao lại, ai thấy việc cũng vậy; việc đang mở đăng kí mình đã đăng kí ở Đã đăng kí, đã đọc ở Đã đọc;
 * mình đã báo xong phần mình mà việc chưa hoàn thành thì ở Xong phần mình.
 * @param task        việc
 * @param userId      người đang xem
 * @param now         giờ Việt Nam hiện tại 'YYYY-MM-DDTHH:mm'
 * @returns           mã nhóm
 */
export function taskListGroupOf(task: TaskRuleInput, userId: string, now: string): TaskListGroup {
  if (task.regive) return 'regive';
  if (task.status === 'done') return 'done';
  if (task.status === 'proposed') return 'pending';
  if (task.status === 'signup') return task.mySignup ?? 'signup';
  if (task.doers.some((doer) => doer.user.id === userId && doer.finishedAt)) return 'mine';
  return taskStatusOf(task, now) === 'late' ? 'late' : 'active';
}

/** Kiểu ô đánh dấu: checked đã xong · finish / done / both bấm được · mine mình đã xong phần mình hoặc đã đăng kí · half người theo dõi chờ người làm · go phải vào trang. */
export type TaskTickKind = 'checked' | 'finish' | 'done' | 'both' | 'mine' | 'half' | 'go';

/** Ô đánh dấu ở đầu dòng việc. */
export interface TaskTick {
  kind: TaskTickKind;
  /** chữ khi rê chuột, kèm tên việc cho trình đọc màn hình */
  tip: string;
  /** bấm ô làm gì (bước 4b): báo xong phần mình · xác nhận hoàn thành · cả hai; không có thì bấm là mở trang việc */
  action?: 'finish' | 'done' | 'both';
  /** mình là người làm và đã xong phần mình (ô có dấu tích, chữ nhạt) */
  mineDone?: boolean;
  /** ô có dấu tích mà không gạch tên (đã đăng kí việc đang mở đăng kí) */
  ticked?: boolean;
}

/**
 * Ô đánh dấu của một việc (todoTick của bản mẫu): bước tiếp theo của mình có làm bằng một cú bấm được không.
 * Việc đang mở đăng kí: mình đã đăng kí thì ô có dấu tích (như xong phần mình, không gạch tên); đã đọc thì nhắc còn đăng kí được.
 * @param task        việc
 * @param userId      người đang xem
 * @param canApprove  người đang xem duyệt được việc ở nhóm của việc
 * @returns           kiểu ô, chữ gợi ý, thao tác
 */
export function taskTickOf(task: TaskRuleInput, userId: string, canApprove: boolean): TaskTick {
  // Xong rồi
  if (task.status === 'done') return { kind: 'checked', tip: 'Đã hoàn thành' };

  // Đang mở đăng kí: đã đăng kí · đã đọc
  if (task.status === 'signup' && task.mySignup === 'registered') return { kind: 'mine', tip: 'Bạn đã đăng kí · vào trang để xem', ticked: true };
  if (task.status === 'signup' && task.mySignup === 'read') return { kind: 'go', tip: 'Bạn đã đọc · vào trang để đăng kí' };

  // Chờ duyệt, đang mở đăng kí, chưa đủ người tiếp nhận: phải vào trang
  if (task.status !== 'doing') {
    const tip =
      task.status === 'proposed' ? (canApprove ? 'Vào trang để duyệt' : 'Chờ duyệt, chỉ xem') : task.status === 'signup' ? 'Vào trang để đăng kí' : 'Vào trang để tiếp nhận';
    return { kind: 'go', tip };
  }

  // Đang làm: tùy mình là người làm hay người theo dõi
  const left = task.doers.filter((doer) => !doer.finishedAt).length;
  const iDoer = isTaskDoer(task, userId);
  const iFollower = isTaskFollower(task, userId);
  const iFinished = task.doers.some((doer) => doer.user.id === userId && doer.finishedAt);
  if (iDoer && !iFinished) {
    return canFinishAndCompleteTask(task, userId) ? { kind: 'both', tip: 'Đánh dấu hoàn thành', action: 'both' } : { kind: 'finish', tip: 'Báo xong phần của bạn', action: 'finish' };
  }
  if (canCompleteTask(task, userId)) return { kind: 'done', tip: 'Mọi người đã xong, xác nhận hoàn thành', action: 'done' };
  if (iDoer || iFollower) {
    const remaining = `òn ${left}/${task.doers.length} người chưa xong`;
    return iDoer ? { kind: 'mine', tip: `Bạn đã xong phần mình · c${remaining}`, mineDone: true } : { kind: 'half', tip: `C${remaining}` };
  }
  return { kind: 'go', tip: 'Mở chi tiết' };
}
