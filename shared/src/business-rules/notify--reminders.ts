/* LUẬT nhắc định kì (docs 12, mục Nhắc định kì): Sắp tới hạn chót, Đã quá hạn, Hạn đăng kí sắp đóng.
   Máy chủ kiểm mỗi 10 phút; mỗi việc, mỗi loại nhắc một lần cho mỗi hạn (đổi hạn thì nhắc lại theo hạn mới). */
import type { TaskStoredStatus } from '../aux-schema/tasks--status';

/** Nhắc chỉ gửi từ giờ này trong ngày (giờ Việt Nam), để không nhắc lúc nửa đêm (như thư nhắc hạn của Cổng). */
export const REMIND_FROM_TIME = '07:00';

/** Ba loại nhắc định kì (cũng là loại tin ở bảng "Nhận tin gì, qua kênh nào"). */
export type TaskReminderKind = 'dueSoon' | 'overdue' | 'signupClose';

/** Một lần nhắc: loại, mốc được nhắc (hạn chót hoặc hạn đăng kí, giờ Việt Nam 'YYYY-MM-DDTHH:mm'). */
export interface TaskReminder {
  kind: TaskReminderKind;
  at: string;
}

/** Phần của việc mà luật nhắc đọc. Thời điểm là giờ Việt Nam 'YYYY-MM-DDTHH:mm'. */
export interface TaskReminderInput {
  status: TaskStoredStatus;
  /** hạn chót (Cả ngày: 23:59); không có: null */
  due: string | null;
  /** hạn đăng kí; không cho tự đăng kí: null */
  closeAt: string | null;
}

/**
 * Lúc bắt đầu nhắc trước một mốc: 07:00 ngày trước ngày của mốc.
 * @param at  mốc, giờ Việt Nam 'YYYY-MM-DDTHH:mm'
 * @returns   vd '2026-12-10T17:00' → '2026-12-09T07:00'
 */
export function remindStartOf(at: string): string {
  const [year = 0, month = 1, day = 1] = at.slice(0, 10).split('-').map(Number);
  const dayBefore = new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
  return `${dayBefore}T${REMIND_FROM_TIME}`;
}

/**
 * Việc cần nhắc gì lúc này (chưa xét đã nhắc chưa):
 * - Đang mở đăng kí: Hạn đăng kí sắp đóng từ 07:00 ngày trước hạn đăng kí, tới khi đóng.
 * - Đã giao, Đang làm: Đã quá hạn khi qua hạn chót; Sắp tới hạn chót từ 07:00 ngày trước hạn chót.
 * - Trước 07:00: không nhắc gì (qua hạn lúc đêm thì sáng mới nhắc).
 * @param task  việc
 * @param now   bây giờ, giờ Việt Nam 'YYYY-MM-DDTHH:mm'
 * @returns     lần nhắc; không cần nhắc: null
 */
export function taskReminderOf(task: TaskReminderInput, now: string): TaskReminder | null {
  if (now.slice(11, 16) < REMIND_FROM_TIME) return null;
  if (task.status === 'signup') {
    if (task.closeAt === null || task.closeAt <= now || now < remindStartOf(task.closeAt)) return null;
    return { kind: 'signupClose', at: task.closeAt };
  }
  if ((task.status !== 'assigned' && task.status !== 'doing') || task.due === null) return null;
  if (task.due < now) return { kind: 'overdue', at: task.due };
  if (now >= remindStartOf(task.due)) return { kind: 'dueSoon', at: task.due };
  return null;
}
