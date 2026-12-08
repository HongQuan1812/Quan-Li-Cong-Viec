/* Luật đếm của khung Công việc theo thành viên (memberWorkData, heatmap.js của bản mẫu; docs 08): các cột theo kì, số việc mỗi người mỗi cột, mức đậm của ô.
   Máy chủ gọi để trả khung và dựng file Excel, nên hai nơi luôn ra cùng số. */
import type { MemberWorkColumn, MemberWorkQuery, MemberWorkResponse, MemberWorkRole, MemberWorkStatus } from '../api-contract/member-work';
import type { TaskRepeat } from '../api-contract/tasks';
import type { TaskStoredStatus } from '../aux-schema/tasks--status';
import { addDays, dayMonth, periodRange, weeksOfMonth, type PeriodView } from './periods';
import { taskOccurrences, weekdayOf } from './tasks--time';

/** Một việc đem đếm: tên, trạng thái lưu, người theo dõi, người thực hiện, người đã đăng kí (việc tự đăng kí), hạn chót hoặc khung thời gian (giờ Việt Nam 'YYYY-MM-DDTHH:mm'). */
export interface MemberWorkTask {
  title: string;
  status: TaskStoredStatus;
  followerId: string | null;
  doerIds: string[];
  registrantIds: string[];
  due: string | null;
  span: { start: string; end: string; repeat: TaskRepeat | null } | null;
}

/** Tên thứ ngắn ở tiêu đề cột, Thứ Hai trước. */
const WEEKDAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

/** Số mức đậm của ô (0 = trống). */
export const HEAT_LEVELS = 4;

/**
 * Mức đậm của một ô (level của heatmap.js): chia đều theo ô nhiều nhất của bảng.
 * @param count  số việc của ô
 * @param max    số lớn nhất trong bảng
 * @returns      0 (trống) … 4 (đậm nhất)
 */
export function heatLevel(count: number, max: number): number {
  return count ? Math.ceil((count / Math.max(1, max)) * HEAT_LEVELS) : 0;
}

/**
 * Các ngày tính việc (workDays của bản mẫu): tính theo ngày kết thúc; việc lặp mỗi lần tính một (một việc cả đợt hay mỗi buổi một việc ra cùng số);
 * việc có hạn chót tính theo hạn chót.
 * @param task  việc
 * @returns     'YYYY-MM-DD' của từng lần
 */
export function memberWorkDays(task: Pick<MemberWorkTask, 'due' | 'span'>): string[] {
  if (task.span) return taskOccurrences(task.span).map((occurrence) => occurrence.end.slice(0, 10));
  return task.due ? [task.due.slice(0, 10)] : [];
}

/**
 * Các cột của kì: tháng của năm · tuần của tháng (hoặc ngày, khi Xem theo ngày) · ngày của tuần.
 * @param view   kiểu xem
 * @param date   ngày mốc 'YYYY-MM-DD'
 * @param byDay  tab Tháng chia cột theo ngày
 * @returns      các cột
 */
export function memberWorkColumns(view: PeriodView, date: string, byDay: boolean): MemberWorkColumn[] {
  const dayColumn = (from: string): MemberWorkColumn => {
    const weekday = WEEKDAY_SHORT[weekdayOf(from)]!;
    return { from, to: addDays(from, 1), head: byDay ? from.slice(8, 10) : dayMonth(from), note: weekday, noteFirst: true, text: `${weekday} ${dayMonth(from)}` };
  };
  const { from, to } = periodRange(view, date);
  const days = (start: string, end: string) => {
    const list: string[] = [];
    for (let day = start; day < end; day = addDays(day, 1)) list.push(day);
    return list;
  };
  if (view === 'week' || (view === 'month' && byDay)) return days(from, to).map(dayColumn);
  if (view === 'year') {
    return Array.from({ length: 12 }, (_unused, index) => {
      const month = String(index + 1).padStart(2, '0');
      const monthFrom = `${from.slice(0, 4)}-${month}-01`;
      return { from: monthFrom, to: index === 11 ? to : `${from.slice(0, 4)}-${String(index + 2).padStart(2, '0')}-01`, head: String(index + 1), note: 'Tháng', noteFirst: true, text: `Tháng ${index + 1}` };
    });
  }
  return weeksOfMonth(date).map((monday) => {
    const sunday = addDays(monday, 6);
    return { from: monday, to: addDays(monday, 7), head: dayMonth(monday), note: `– ${dayMonth(sunday)}`, noteFirst: false, text: `${dayMonth(monday)} – ${dayMonth(sunday)}` };
  });
}

/**
 * Người đó có vai trò đang đếm ở việc không.
 * @param task    việc
 * @param userId  id người
 * @param role    vai trò đang đếm
 * @returns       true nếu có
 */
function hasWorkRole(task: MemberWorkTask, userId: string, role: MemberWorkRole): boolean {
  const doing = task.doerIds.includes(userId);
  const following = task.followerId === userId;
  return role === 'doer' ? doing : role === 'follower' ? following : doing || following;
}

/**
 * Việc có thuộc trạng thái đang đếm không.
 * @param task    việc
 * @param status  Tất cả · Chưa xong · Đã xong
 * @returns       true nếu thuộc
 */
const matchesWorkStatus = (task: MemberWorkTask, status: MemberWorkStatus) => status === 'all' || (status === 'done') === (task.status === 'done');

/**
 * Số liệu của khung Công việc theo thành viên (memberWorkData của bản mẫu).
 * Ô, Tổng việc đếm việc đã giao người (Đã giao, Đang làm, Hoàn thành). Lượt đăng kí (khi đếm Thực hiện / Cả hai): việc đang xem mà người đó đã đăng kí,
 * có lần trong kì, kể cả việc đang mở đăng kí và việc đã chốt người.
 * @param tasks    các việc của nhóm (đã giao, đang mở đăng kí)
 * @param members  thành viên của nhóm
 * @param query    các lựa chọn
 * @param onlyTask một tên việc thay cho ô Việc (sheet riêng của từng việc khi Xuất Excel)
 * @returns        theo MemberWorkResponseSchema
 */
export function memberWorkTable(
  tasks: readonly MemberWorkTask[],
  members: readonly { id: string; name: string }[],
  query: MemberWorkQuery,
  onlyTask?: string,
): MemberWorkResponse {
  // tên việc để chọn; các việc đang xem
  const names = [...new Set(tasks.map((task) => task.title))].sort((first, second) => first.localeCompare(second, 'vi'));
  const picks = onlyTask !== undefined ? [onlyTask] : query.tasks ? names.filter((name) => query.tasks!.includes(name)) : names;
  const picked = new Set(picks);

  // các cột; các lần làm của việc đã giao người, theo tên việc và trạng thái
  const cols = memberWorkColumns(query.view, query.date, query.view === 'month' && query.byDay);
  const shown = tasks.filter((task) => task.status !== 'proposed' && picked.has(task.title) && matchesWorkStatus(task, query.status));
  const works = shown.filter((task) => task.status !== 'signup').flatMap((task) => memberWorkDays(task).map((day) => ({ task, day })));

  // việc tự đăng kí có lần trong kì (lượt đăng kí: khi đếm Thực hiện / Cả hai)
  const showRegs = query.role !== 'follower';
  const inPeriod = (day: string) => day >= cols[0]!.from && day < cols[cols.length - 1]!.to;
  const signups = showRegs ? shown.filter((task) => task.registrantIds.length && memberWorkDays(task).some(inPeriod)) : [];

  // số lần mỗi người mỗi cột, lượt đăng kí; nhiều việc lên trước, rồi nhiều lượt đăng kí, rồi theo tên
  const rows = members
    .map((user) => {
      const mine = works.filter((work) => hasWorkRole(work.task, user.id, query.role));
      const cells = cols.map((col) => mine.filter((work) => work.day >= col.from && work.day < col.to).length);
      const regs = signups.filter((task) => task.registrantIds.includes(user.id)).length;
      return { user: { id: user.id, name: user.name }, cells, total: cells.reduce((sum, count) => sum + count, 0), regs };
    })
    .sort((first, second) => second.total - first.total || second.regs - first.regs || first.user.name.localeCompare(second.user.name, 'vi'));

  // chữ của kì, đơn vị của ô
  const { from, to } = periodRange(query.view, query.date);
  const last = addDays(to, -1);
  const period =
    query.view === 'year' ? `năm ${from.slice(0, 4)}` : query.view === 'week' ? `tuần ${dayMonth(from)} – ${dayMonth(last)}/${last.slice(0, 4)}` : `tháng ${Number(from.slice(5, 7))}/${from.slice(0, 4)}`;
  const unit = query.view === 'year' ? 'tháng' : query.view === 'month' && !query.byDay ? 'tuần' : 'ngày';
  return { names, picks, period, unit, cols, showRegs, rows };
}
