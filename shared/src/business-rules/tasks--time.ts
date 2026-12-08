/* Khung thời gian của việc (schedule.js, task-time-field.js của bản mẫu): lặp lại, các lần diễn ra, cách ghi bằng chữ ở dòng việc, trang việc.
   Ngày tính theo lịch, không theo múi giờ: 'YYYY-MM-DD' đổi sang Date UTC để cộng ngày, lấy thứ. */
import type { TaskRepeat } from '../api-contract/tasks';
import { formatDate, formatDateTime } from './lists--display-text';

/** Tên thứ, Thứ Hai trước (DOW của bản mẫu). */
export const WEEKDAY_NAMES = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'] as const;

/** Một ngày tính bằng mili giây. */
const DAY_MS = 86_400_000;

/**
 * Ngày lịch của một thời điểm, dạng Date UTC 00:00.
 * @param isoDateTime  'YYYY-MM-DD…'
 * @returns            Date
 */
const calendarDay = (isoDateTime: string) => new Date(`${isoDateTime.slice(0, 10)}T00:00:00Z`);

/**
 * Ngày lịch sang 'YYYY-MM-DD'.
 * @param day  Date UTC 00:00
 * @returns    'YYYY-MM-DD'
 */
const isoDay = (day: Date) => day.toISOString().slice(0, 10);

/**
 * Thứ trong tuần của một ngày (dowOf của bản mẫu).
 * @param isoDateTime  'YYYY-MM-DD…'
 * @returns            0 = Thứ Hai … 6 = Chủ nhật
 */
export function weekdayOf(isoDateTime: string): number {
  return (calendarDay(isoDateTime).getUTCDay() + 6) % 7;
}

/**
 * Tuần thứ mấy của tháng (1–5) của một ngày (nthOfMonth của bản mẫu).
 * @param isoDateTime  'YYYY-MM-DD…'
 * @returns            1–5
 */
export function weekOfMonth(isoDateTime: string): number {
  return Math.ceil(calendarDay(isoDateTime).getUTCDate() / 7);
}

/**
 * Ngày có nằm trong 7 ngày cuối tháng không (lastWeekOfMonth của bản mẫu).
 * @param isoDateTime  'YYYY-MM-DD…'
 * @returns            true: tuần cuối của tháng
 */
export function inLastWeekOfMonth(isoDateTime: string): boolean {
  const day = calendarDay(isoDateTime);
  return new Date(day.getTime() + 7 * DAY_MS).getUTCMonth() !== day.getUTCMonth();
}

/** Cách lặp ở ô Lặp lại: '' = không lặp lại. */
export type TaskRepeatKind = '' | 'daily' | 'weekly' | 'monthly' | 'yearly';

/**
 * Cách lặp của kiểu lặp: đủ 7 thứ là hằng ngày.
 * @param repeat  kiểu lặp; null: không lặp lại
 * @returns       cách lặp
 */
export function repeatKindOf(repeat: TaskRepeat | null): TaskRepeatKind {
  if (!repeat) return '';
  if ('year' in repeat) return 'yearly';
  if ('month' in repeat) return 'monthly';
  return repeat.days.length === 7 ? 'daily' : 'weekly';
}

/**
 * Ngày có phải một lần lặp không (repeatHits của bản mẫu).
 * @param repeat  kiểu lặp
 * @param day     ngày xét 'YYYY-MM-DD'
 * @param anchor  ngày bắt đầu 'YYYY-MM-DD' (mốc của lặp tháng, năm)
 * @returns       true: ngày lặp
 */
function repeatHits(repeat: TaskRepeat, day: string, anchor: string): boolean {
  if ('days' in repeat) return repeat.days.includes(weekdayOf(day));
  if ('year' in repeat) return day.slice(5, 10) === anchor.slice(5, 10);
  if (repeat.month === 'date') return day.slice(8, 10) === anchor.slice(8, 10);
  if (weekdayOf(day) !== weekdayOf(anchor)) return false;
  return repeat.month === 'last' ? inLastWeekOfMonth(day) : weekOfMonth(day) === weekOfMonth(anchor);
}

/** Một lần diễn ra: lúc bắt đầu, lúc kết thúc 'YYYY-MM-DDTHH:mm'. */
export interface TaskOccurrence {
  start: string;
  end: string;
}

/**
 * Các lần diễn ra của khung thời gian (occurrences của bản mẫu): không lặp là chính nó; lặp là mỗi ngày lặp một lần, từ giờ bắt đầu đến giờ kết thúc.
 * @param span  lúc bắt đầu, lúc kết thúc, kiểu lặp
 * @returns     các lần diễn ra, theo thứ tự ngày
 */
export function taskOccurrences(span: { start: string; end: string; repeat: TaskRepeat | null }): TaskOccurrence[] {
  if (!span.repeat) return [{ start: span.start, end: span.end }];
  const occurrences: TaskOccurrence[] = [];
  const lastDay = span.end.slice(0, 10);
  const anchor = span.start.slice(0, 10);
  for (let day = calendarDay(anchor); isoDay(day) <= lastDay; day = new Date(day.getTime() + DAY_MS)) {
    const dayText = isoDay(day);
    if (repeatHits(span.repeat, dayText, anchor)) occurrences.push({ start: dayText + span.start.slice(10), end: dayText + span.end.slice(10) });
  }
  return occurrences;
}

/**
 * Hạn chót của khung thời gian: lúc kết thúc; lặp lại thì lúc kết thúc của lần cuối (readTaskTime của bản mẫu).
 * @param span  lúc bắt đầu, lúc kết thúc, kiểu lặp
 * @returns     'YYYY-MM-DDTHH:mm'; lặp mà không có lần nào: lúc kết thúc
 */
export function taskSpanDue(span: { start: string; end: string; repeat: TaskRepeat | null }): string {
  return taskOccurrences(span).at(-1)?.end ?? span.end;
}

/** Giờ của hạn chót Cả ngày: hết ngày đó. */
export const ALL_DAY_DUE_TIME = '23:59';

/**
 * Hạn chót đã chuẩn hóa: Cả ngày thì giờ là hết ngày (23:59), không thì giữ nguyên.
 * @param due     hạn chót 'YYYY-MM-DDTHH:mm' (Cả ngày: giờ bỏ qua)
 * @param allDay  hạn chót Cả ngày
 * @returns       'YYYY-MM-DDTHH:mm'
 */
export function taskDueOf(due: string, allDay: boolean): string {
  return allDay ? `${due.slice(0, 10)}T${ALL_DAY_DUE_TIME}` : due;
}

/**
 * Tuần thứ mấy bằng chữ (nthText của bản mẫu).
 * @param week  1–5
 * @returns     'đầu tiên', 'thứ 2'…
 */
const weekText = (week: number) => (week === 1 ? 'đầu tiên' : `thứ ${week}`);

/**
 * Chữ của lựa chọn Hằng năm (repeatYearLabel của bản mẫu).
 * @param start  ngày bắt đầu 'YYYY-MM-DD…'; '' khi chưa nhập
 * @returns      'Hằng năm, ngày 05/12' hoặc 'Hằng năm'
 */
export function repeatYearLabel(start: string): string {
  return start ? `Hằng năm, ngày ${start.slice(8, 10)}/${start.slice(5, 7)}` : 'Hằng năm';
}

/** Lặp hằng tháng vào: cùng ngày · cùng thứ, cùng tuần thứ mấy · cùng thứ, tuần cuối. */
export type TaskMonthBy = 'date' | 'nth' | 'last';

/**
 * Các lựa chọn Vào của lặp hằng tháng, theo ngày bắt đầu (monthByOptions của bản mẫu).
 * @param start  ngày bắt đầu 'YYYY-MM-DD…'; '' khi chưa nhập
 * @returns      [giá trị, chữ]; tuần cuối chỉ có khi ngày bắt đầu nằm trong 7 ngày cuối tháng
 */
export function monthByOptions(start: string): [TaskMonthBy, string][] {
  if (!start) return [['date', 'Cùng ngày trong tháng'], ['nth', 'Cùng thứ trong tháng']];
  const weekday = WEEKDAY_NAMES[weekdayOf(start)];
  const options: [TaskMonthBy, string][] = [
    ['date', `Ngày ${calendarDay(start).getUTCDate()}`],
    ['nth', `${weekday} ${weekText(weekOfMonth(start))}`],
  ];
  if (inLastWeekOfMonth(start)) options.push(['last', `${weekday} cuối cùng`]);
  return options;
}

/**
 * Kiểu lặp bằng chữ (repeatText của bản mẫu): 'Hằng ngày' · 'Thứ Hai, Thứ Tư hằng tuần' · 'Ngày 5 hằng tháng' · 'Thứ Bảy đầu tiên hằng tháng' · 'Ngày 05/12 hằng năm'.
 * @param repeat  kiểu lặp
 * @param start   ngày bắt đầu 'YYYY-MM-DD…' (mốc của lặp tháng, năm)
 * @returns       chữ
 */
export function repeatText(repeat: TaskRepeat, start: string): string {
  if ('days' in repeat) return repeat.days.length === 7 ? 'Hằng ngày' : `${repeat.days.map((day) => WEEKDAY_NAMES[day]).join(', ')} hằng tuần`;
  if ('year' in repeat) return `Ngày ${start.slice(8, 10)}/${start.slice(5, 7)} hằng năm`;
  if (repeat.month === 'date') return `Ngày ${calendarDay(start).getUTCDate()} hằng tháng`;
  return `${WEEKDAY_NAMES[weekdayOf(start)]} ${repeat.month === 'last' ? 'cuối cùng' : weekText(weekOfMonth(start))} hằng tháng`;
}

/** Thứ và ngày, vd "Thứ Năm 10/12/2026" (dayOnly của bản mẫu). */
const dayOnly = (moment: string) => `${WEEKDAY_NAMES[weekdayOf(moment)]} ${formatDate(moment)}`;

/** Thứ, ngày và giờ, vd "Thứ Năm 10/12/2026 08:00" (dayTime của bản mẫu). */
const dayTime = (moment: string) => `${dayOnly(moment)} ${moment.slice(11, 16)}`;

/**
 * Hạn chót bằng chữ: có giờ "17:00 · 10/12/2026" · Cả ngày "Thứ Năm 10/12/2026 · Cả ngày".
 * @param due     hạn chót 'YYYY-MM-DDTHH:mm'
 * @param allDay  hạn chót Cả ngày
 * @returns       chữ
 */
export function formatTaskDue(due: string, allDay: boolean): string {
  return allDay ? `${dayOnly(due)} · Cả ngày` : formatDateTime(due);
}

/**
 * Khung thời gian bằng chữ (calWhen của bản mẫu):
 * trong một ngày "Thứ Năm 10/12/2026 · 08:00–11:30" / "Thứ Năm 10/12/2026 · Cả ngày" · qua nhiều ngày "Thứ Năm 10/12/2026 08:00 → Thứ Sáu 11/12/2026 17:00" ·
 * lặp lại "Hằng ngày 08:00–11:30, từ 10/12/2026 đến 12/12/2026".
 * @param span  lúc bắt đầu, lúc kết thúc 'YYYY-MM-DDTHH:mm', Cả ngày, kiểu lặp
 * @returns     chữ
 */
export function formatTaskSpan(span: { start: string; end: string; allDay: boolean; repeat: TaskRepeat | null }): string {
  const hours = `${span.start.slice(11, 16)}–${span.end.slice(11, 16)}`;
  if (span.repeat) return `${repeatText(span.repeat, span.start)}${span.allDay ? '' : ` ${hours}`}, từ ${formatDate(span.start)} đến ${formatDate(span.end)}`;
  const multiDay = span.end.slice(0, 10) > span.start.slice(0, 10);
  if (span.allDay) return multiDay ? `${dayOnly(span.start)} → ${dayOnly(span.end)}` : `${dayOnly(span.start)} · Cả ngày`;
  return multiDay ? `${dayTime(span.start)} → ${dayTime(span.end)}` : `${dayOnly(span.start)} · ${hours}`;
}

/**
 * Thời gian của việc bằng chữ (cột Thời hạn ở danh sách, hộp Chốt người): khung thời gian (formatTaskSpan), hạn chót (formatTaskDue), không có: "Chưa có hạn".
 * @param task  việc
 * @returns     chữ
 */
export function formatTaskWhen(task: { due: string | null; start: string | null; end: string | null; allDay: boolean; repeat: TaskRepeat | null }): string {
  if (task.start && task.end) return formatTaskSpan({ start: task.start, end: task.end, allDay: task.allDay, repeat: task.repeat });
  return task.due ? formatTaskDue(task.due, task.allDay) : 'Chưa có hạn';
}
