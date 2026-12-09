/* LUẬT nhắc định kì (docs 12, mục Nhắc định kì): Sắp tới hạn chót, Đã quá hạn, Hạn đăng kí sắp đóng.
   Máy chủ kiểm mỗi 10 phút.
   - Sắp tới hạn chót: theo "Nhắc trước" của từng người (vd 1 ngày trước và 1 giờ trước: nhắc 2 lần).
   - Đã quá hạn: một lần, khi qua hạn chót mà chưa hoàn thành.
   - Hạn đăng kí sắp đóng: thành viên chưa đăng kí, cũng theo "Nhắc trước" của từng người.
   Giờ yên lặng của người nhận giữ tin lại tới khi hết giờ (docs 12, mục Gửi tin). Đổi hạn thì nhắc lại theo hạn mới. */
import type { TaskStoredStatus } from '../aux-schema/tasks--status';
import { REMIND_MAX_MINUTES, sortRemind } from './notify';

/** Ba loại nhắc định kì (cũng là loại tin ở bảng "Nhận tin gì, qua kênh nào"). */
export type TaskReminderKind = 'dueSoon' | 'overdue' | 'signupClose';

/** Việc đang ở giai đoạn nhắc nào: loại, mốc được nhắc (hạn chót hoặc hạn đăng kí, giờ Việt Nam 'YYYY-MM-DDTHH:mm'). */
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
 * Dời một mốc giờ Việt Nam một số phút.
 * @param vietnamTime  'YYYY-MM-DDTHH:mm'
 * @param minutes      số phút, âm là lùi
 * @returns            'YYYY-MM-DDTHH:mm'
 */
export function shiftVietnamTime(vietnamTime: string, minutes: number): string {
  return new Date(Date.parse(`${vietnamTime}:00Z`) + minutes * 60_000).toISOString().slice(0, 16);
}

/**
 * Các lúc nhắc trước một hạn theo Nhắc trước của người nhận.
 * @param at      hạn chót / hạn đăng kí, giờ Việt Nam
 * @param remind  các lần nhắc (phút trước hạn)
 * @returns       các lúc nhắc, sớm trước; vd hạn 31/12 17:00, [1440, 60] → 30/12 17:00, 31/12 16:00
 */
export function remindMoments(at: string, remind: readonly number[]): string[] {
  return sortRemind(remind).map((minutes) => shiftVietnamTime(at, -minutes));
}

/**
 * Việc đang ở giai đoạn nhắc nào lúc này (chưa xét đã nhắc chưa, chưa xét Nhắc trước của từng người):
 * - Đang mở đăng kí: Hạn đăng kí sắp đóng khi hạn đăng kí còn trong 7 ngày (Nhắc trước xa nhất), tới khi đóng.
 * - Đã giao, Đang làm: Đã quá hạn khi qua hạn chót; Sắp tới hạn chót khi hạn chót còn trong 7 ngày.
 * @param task  việc
 * @param now   bây giờ, giờ Việt Nam 'YYYY-MM-DDTHH:mm'
 * @returns     giai đoạn nhắc; không cần nhắc: null
 */
export function taskReminderOf(task: TaskReminderInput, now: string): TaskReminder | null {
  const soon = (at: string) => now >= shiftVietnamTime(at, -REMIND_MAX_MINUTES);
  if (task.status === 'signup') {
    if (task.closeAt === null || task.closeAt <= now || !soon(task.closeAt)) return null;
    return { kind: 'signupClose', at: task.closeAt };
  }
  if ((task.status !== 'assigned' && task.status !== 'doing') || task.due === null) return null;
  if (task.due < now) return { kind: 'overdue', at: task.due };
  if (soon(task.due)) return { kind: 'dueSoon', at: task.due };
  return null;
}

/**
 * Lần kiểm này có nhắc một người trước hạn không (Sắp tới hạn chót, Hạn đăng kí sắp đóng): có lúc nhắc đã tới mà lần kiểm trước chưa tới
 * (lần đầu xét hạn này: có lúc nhắc đã qua là nhắc, vd thêm việc hạn chiều mai khi chọn 1 ngày trước). Nhiều lúc cùng tới: nhắc một lần.
 * @param at         hạn chót / hạn đăng kí, giờ Việt Nam
 * @param remind     Nhắc trước của người nhận
 * @param checkedAt  lần kiểm trước của hạn này, giờ Việt Nam; chưa kiểm lần nào: null
 * @param now        bây giờ, giờ Việt Nam
 * @returns          true nếu nhắc
 */
export function remindsNow(at: string, remind: readonly number[], checkedAt: string | null, now: string): boolean {
  if (at < now) return false;
  return remindMoments(at, remind).some((moment) => moment <= now && (checkedAt === null || moment > checkedAt));
}
