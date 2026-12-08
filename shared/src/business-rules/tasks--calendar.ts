/* Luật vẽ cách xem Lịch của danh sách việc (calendar-*.js, schedule.js của bản mẫu; docs 05, mục Lịch): việc nào lên ô nào, xếp làn, khoảng giờ.
   Khác bản mẫu: việc hạn chót cũng lên lịch (hạn chót cả ngày: ô cả ngày; có giờ: hạn chót ± 30 phút). Giờ là giờ Việt Nam 'YYYY-MM-DDTHH:mm'. */
import type { TaskRepeat } from '../api-contract/tasks';
import { addDays, monthStart, periodRange, weekStart, type PeriodView } from './periods';
import { taskOccurrences } from './tasks--time';

/** Việc hạn chót có giờ vẽ từ hạn chót lùi ngần này phút tới hạn chót thêm ngần này phút. */
export const CALENDAR_DUE_HALF_MINUTES = 30;

/** Khung giờ mặc định của lịch tuần; có việc sớm / muộn hơn thì kéo dài. */
export const CALENDAR_DAY_HOURS = { from: 7, to: 18 } as const;

/** Lịch tháng: mỗi tuần tối đa ngần này làn, thừa thì "+N việc". */
export const CALENDAR_MONTH_LANES = 3;

/** Phần thời gian của việc cần để vẽ lên lịch. */
export interface CalendarTaskTime {
  id: number;
  due: string | null;
  start: string | null;
  end: string | null;
  allDay: boolean;
  repeat: TaskRepeat | null;
}

/** Một ô trên lịch: một lần diễn ra của việc (việc lặp tách thành từng lần). */
export interface CalendarItem<Task extends CalendarTaskTime> {
  task: Task;
  /** khóa riêng của lần này, vd '45@2026-12-10T08:00' */
  key: string;
  start: string;
  end: string;
  allDay: boolean;
  /** hạn chót 'YYYY-MM-DDTHH:mm' nếu ô vẽ từ hạn chót (việc không có khung thời gian), không thì null */
  due: string | null;
}

/**
 * Cộng / trừ phút vào một thời điểm.
 * @param moment   'YYYY-MM-DDTHH:mm'
 * @param minutes  số phút (âm: lùi)
 * @returns        'YYYY-MM-DDTHH:mm'
 */
function shiftMinutes(moment: string, minutes: number): string {
  return new Date(Date.parse(`${moment}:00Z`) + minutes * 60_000).toISOString().slice(0, 16);
}

/**
 * Các ô của một việc trên lịch: khung thời gian thì mỗi lần diễn ra một ô; hạn chót cả ngày thì ô cả ngày; hạn chót có giờ thì hạn chót ± 30 phút.
 * @param task  việc
 * @returns     các ô; việc không có thời gian: không có ô nào
 */
export function taskCalendarItems<Task extends CalendarTaskTime>(task: Task): CalendarItem<Task>[] {
  const item = (start: string, end: string, allDay: boolean, due: string | null = null): CalendarItem<Task> => ({ task, key: `${task.id}@${start}`, start, end, allDay, due });
  if (task.start && task.end) return taskOccurrences({ start: task.start, end: task.end, repeat: task.repeat }).map((once) => item(once.start, once.end, task.allDay));
  if (!task.due) return [];
  if (task.allDay) return [item(`${task.due.slice(0, 10)}T00:00`, `${task.due.slice(0, 10)}T23:59`, true, task.due)];
  return [item(shiftMinutes(task.due, -CALENDAR_DUE_HALF_MINUTES), shiftMinutes(task.due, CALENDAR_DUE_HALF_MINUTES), false, task.due)];
}

/**
 * Các ô diễn ra (một phần) trong khoảng ngày [from, to), sớm trước (calTasks của bản mẫu).
 * @param tasks  các việc
 * @param from   ngày đầu 'YYYY-MM-DD'
 * @param to     ngày sau ngày cuối
 * @returns      các ô
 */
export function calendarItemsIn<Task extends CalendarTaskTime>(tasks: readonly Task[], from: string, to: string): CalendarItem<Task>[] {
  return tasks
    .flatMap(taskCalendarItems)
    .filter((item) => item.start.slice(0, 10) < to && item.end.slice(0, 10) >= from)
    .sort((first, second) => first.start.localeCompare(second.start) || first.task.id - second.task.id);
}

/**
 * Khoảng ngày lịch cần đọc của kì đang xem: lịch tháng đọc đủ các tuần của lưới (kể cả ngày của tháng trước / sau).
 * @param view  kiểu xem
 * @param date  ngày mốc 'YYYY-MM-DD'
 * @returns     from (gồm), to (không gồm)
 */
export function calendarRange(view: PeriodView, date: string): { from: string; to: string } {
  if (view !== 'month') return periodRange(view, date);
  return { from: weekStart(monthStart(date)), to: addDays(weekStart(addDays(monthStart(date, 1), -1)), 7) };
}

/**
 * Ô qua nhiều ngày.
 * @param item  ô
 * @returns     true nếu ngày kết thúc sau ngày bắt đầu
 */
export const isMultiDayItem = (item: { start: string; end: string }) => item.end.slice(0, 10) > item.start.slice(0, 10);

/**
 * Ô nằm ở dải Cả ngày của lịch tuần (inStrip của bản mẫu): cả ngày, hoặc qua nhiều ngày.
 * @param item  ô
 * @returns     true nếu nằm ở dải
 */
export const isStripItem = (item: { start: string; end: string; allDay: boolean }) => item.allDay || isMultiDayItem(item);

/**
 * Giờ của ô bằng chữ (timeRange của bản mẫu): 'HH:mm–HH:mm' · 'Cả ngày' · qua nhiều ngày 'DD/MM HH:mm – DD/MM HH:mm' (cả ngày: 'DD/MM – DD/MM') · ô vẽ từ hạn chót: 'Hạn HH:mm' / 'Hạn chót' (cả ngày).
 * @param item  ô
 * @returns     chữ
 */
export function calendarTimeText(item: { start: string; end: string; allDay: boolean; due?: string | null }): string {
  if (item.due) return item.allDay ? 'Hạn chót' : `Hạn ${item.due.slice(11)}`;
  const dayMonthOf = (moment: string) => `${moment.slice(8, 10)}/${moment.slice(5, 7)}`;
  if (item.allDay) return isMultiDayItem(item) ? `${dayMonthOf(item.start)} – ${dayMonthOf(item.end)}` : 'Cả ngày';
  if (isMultiDayItem(item)) return `${dayMonthOf(item.start)} ${item.start.slice(11)} – ${dayMonthOf(item.end)} ${item.end.slice(11)}`;
  return `${item.start.slice(11)}–${item.end.slice(11)}`;
}

/**
 * Phút trong ngày của một thời điểm.
 * @param moment  'YYYY-MM-DDTHH:mm'
 * @returns       0–1439
 */
export const minutesOfDay = (moment: string) => Number(moment.slice(11, 13)) * 60 + Number(moment.slice(14, 16));

/** Một ô trong một ngày của lịch tuần, kèm làn: ô trùng giờ đứng cạnh nhau. */
export interface CalendarDaySlot<Item> {
  item: Item;
  /** làn của ô (0 trước) */
  lane: number;
  /** số làn của cụm ô chồng nhau chứa ô này */
  lanes: number;
}

/**
 * Xếp các ô trùng giờ trong một ngày thành làn đứng cạnh nhau (dayLanes của bản mẫu).
 * @param items  ô của ngày, sắp theo giờ bắt đầu
 * @returns      ô kèm làn
 */
export function calendarDayLanes<Item extends { start: string; end: string }>(items: readonly Item[]): CalendarDaySlot<Item>[] {
  const slots: CalendarDaySlot<Item>[] = [];
  let cluster: CalendarDaySlot<Item>[] = [];
  let clusterEnd = '';
  let laneEnds: string[] = [];
  const closeCluster = () => {
    cluster.forEach((slot) => (slot.lanes = laneEnds.length));
    cluster = [];
    clusterEnd = '';
    laneEnds = [];
  };
  items.forEach((item) => {
    // không chạm cụm đang xét thì khép cụm đó lại
    if (cluster.length && item.start >= clusterEnd) closeCluster();

    // vào làn trống sớm nhất
    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= item.start);
    if (lane < 0) lane = laneEnds.length;
    laneEnds[lane] = item.end;
    const slot = { item, lane, lanes: 1 };
    cluster.push(slot);
    slots.push(slot);
    if (item.end > clusterEnd) clusterEnd = item.end;
  });
  closeCluster();
  return slots;
}

/**
 * Khung giờ của lịch tuần: 07:00–18:00, có ô sớm / muộn hơn thì kéo dài.
 * @param items  ô có giờ (không ở dải Cả ngày) của tuần
 * @returns      giờ đầu (gồm), giờ cuối (không gồm)
 */
export function calendarHourRange(items: readonly { start: string; end: string }[]): { from: number; to: number } {
  return {
    from: Math.min(CALENDAR_DAY_HOURS.from, ...items.map((item) => Math.floor(minutesOfDay(item.start) / 60))),
    to: Math.max(CALENDAR_DAY_HOURS.to, ...items.map((item) => Math.ceil(minutesOfDay(item.end) / 60))),
  };
}

/** Một thanh việc trong một tuần của lịch tháng / dải Cả ngày. */
export interface CalendarWeekBar<Item> {
  item: Item;
  /** cột đầu, cột cuối trong tuần (0 = Thứ Hai) */
  first: number;
  last: number;
  /** làn (0 trên cùng) */
  lane: number;
  /** bị cắt ở đầu / cuối tuần (việc kéo từ tuần trước / sang tuần sau) */
  cutStart: boolean;
  cutEnd: boolean;
}

/**
 * Các thanh việc của một tuần (calMonth của bản mẫu): mỗi ô một đoạn liền qua các ngày nó diễn ra trong tuần, xếp vào làn thấp nhất còn trống.
 * @param items   các ô
 * @param monday  ngày Thứ Hai 'YYYY-MM-DD'
 * @returns       các thanh (cả thanh ở làn bị ẩn)
 */
export function calendarWeekBars<Item extends { start: string; end: string }>(items: readonly Item[], monday: string): CalendarWeekBar<Item>[] {
  const sunday = addDays(monday, 6);
  const dayIndex = (day: string) => Math.round((Date.parse(day) - Date.parse(monday)) / 86_400_000);
  const bars = items
    .filter((item) => item.start.slice(0, 10) <= sunday && item.end.slice(0, 10) >= monday)
    .map((item) => {
      const startDay = item.start.slice(0, 10);
      const endDay = item.end.slice(0, 10);
      return { item, first: Math.max(0, dayIndex(startDay)), last: Math.min(6, dayIndex(endDay)), lane: 0, cutStart: startDay < monday, cutEnd: endDay > sunday };
    })
    .sort((first, second) => first.first - second.first || second.last - second.first - (first.last - first.first) || first.item.start.localeCompare(second.item.start));

  // xếp làn: mỗi thanh vào làn thấp nhất còn trống suốt các ngày của nó
  const used: boolean[][] = [];
  bars.forEach((bar) => {
    let lane = 0;
    while ((used[lane] ?? []).slice(bar.first, bar.last + 1).some(Boolean)) lane++;
    used[lane] ??= [];
    for (let column = bar.first; column <= bar.last; column++) used[lane]![column] = true;
    bar.lane = lane;
  });
  return bars;
}
