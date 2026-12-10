/* LUẬT lịch Công việc (docs 12, mục Kênh Google Calendar, Kênh Link iCal): mỗi người đã kết nối có lịch "Công việc" riêng, máy chủ giữ cho lịch
   đúng bằng các sự kiện tính ra ở đây (thiếu thì thêm, khác thì sửa, thừa thì xóa); link iCal trả đúng các sự kiện này.
   - Việc Đã giao / Đang làm mình làm (chưa báo xong) hoặc theo dõi, việc mở đăng kí mình đã đăng kí:
     khung thời gian → một sự kiện đúng giờ bắt đầu, kết thúc (lặp lại: sự kiện lặp của Google) · loại tin "Việc có khung thời gian, buổi đã đăng kí";
     hạn chót → sự kiện "Hạn chót: <tên việc>" bắt đầu đúng hạn chót, dài 30 phút (Cả ngày: sự kiện cả ngày) · loại tin "Sắp tới hạn chót".
   - Việc đang mở đăng kí trong nhóm mình mà mình chưa đăng kí, chưa tới hạn đăng kí → "Hạn đăng kí: <tên việc>" lúc hạn đăng kí · "Hạn đăng kí sắp đóng";
     các buổi cùng đầu việc, cùng hạn đăng kí gộp một sự kiện "Hạn đăng kí: <đầu việc> (N buổi)".
   - Loại tin bỏ tích ở cột Lịch thì không ghi. Mọi sự kiện nhắc theo Nhắc trước (phút trước giờ bắt đầu).
   - Việc hoàn thành, bị xóa, đổi người, mình rời nhóm: sự kiện bị xóa. Giờ là giờ Việt Nam 'YYYY-MM-DDTHH:mm'. */
import type { TaskRepeat } from '../api-contract/tasks';
import type { TaskStoredStatus } from '../aux-schema/tasks--status';
import type { NotifySettings, NotifyType } from './notify';
import { shiftVietnamTime } from './notify--reminders';
import { taskOccurrences, weekOfMonth, weekdayOf } from './tasks--time';

/** Tên lịch riêng máy chủ tạo trong Google Calendar của mỗi người. */
export const CALENDAR_NAME = 'Công việc';

/** Múi giờ của lịch, sự kiện. */
export const CALENDAR_TIME_ZONE = 'Asia/Ho_Chi_Minh';

/** Sự kiện hạn chót, hạn đăng kí dài ngần này phút (bắt đầu đúng hạn để Nhắc trước tính từ hạn). */
export const CALENDAR_DEADLINE_MINUTES = 30;

/** Mình là gì của việc: working = người thực hiện chưa báo xong / người theo dõi · registered = đã đăng kí · member = thành viên nhóm chưa đăng kí. */
export type CalendarTaskRole = 'working' | 'registered' | 'member';

/** Một việc liên quan tới người đã kết nối lịch, kèm vai của người đó. */
export interface CalendarTaskInput {
  id: number;
  teamId: string;
  title: string;
  /** đầu việc (mỗi buổi một việc); không có: null */
  series: string | null;
  status: TaskStoredStatus;
  /** hạn chót đã chuẩn hóa (Cả ngày: 23:59); không có: null */
  due: string | null;
  start: string | null;
  end: string | null;
  allDay: boolean;
  repeat: TaskRepeat | null;
  closeAt: string | null;
  role: CalendarTaskRole;
}

/** Một sự kiện cần có trên lịch Công việc. */
export interface CalendarEventDraft {
  /** khóa riêng theo việc: 'task:45' (khung thời gian / hạn chót) · 'close:45' (hạn đăng kí; các buổi gộp: id buổi nhỏ nhất) */
  key: string;
  /** việc mở khi bấm (các buổi gộp: buổi đầu) */
  taskId: number;
  type: Extract<NotifyType, 'dueSoon' | 'timeWindow' | 'signupClose'>;
  summary: string;
  /** lần đầu: bắt đầu, kết thúc 'YYYY-MM-DDTHH:mm'; Cả ngày: kết thúc là ngày cuối (ghi lên Google thì cộng một ngày) */
  start: string;
  end: string;
  allDay: boolean;
  /** lặp lại: các dòng RRULE của Google; không lặp: [] */
  recurrence: string[];
  /** Nhắc trước: phút trước giờ bắt đầu, sớm trước */
  remind: number[];
}

/** Mã thứ của RRULE, theo weekdayOf (0 = Thứ Hai). */
const RRULE_DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const;

/**
 * Giờ Việt Nam sang dạng UTC của RRULE.
 * @param vietnamTime  'YYYY-MM-DDTHH:mm'
 * @returns            vd '20261210T010000Z'
 */
function rruleUtc(vietnamTime: string): string {
  return `${shiftVietnamTime(vietnamTime, -7 * 60).replace(/[-:]/g, '')}00Z`;
}

/**
 * Dòng RRULE của Google cho kiểu lặp của app (khớp repeatHits: lặp tháng theo ngày, thứ mấy, thứ cuối cùng; lặp năm theo ngày tháng).
 * @param repeat     kiểu lặp
 * @param first      lần đầu (mốc của lặp tháng, năm)
 * @param lastStart  giờ bắt đầu của lần cuối (UNTIL)
 * @param allDay     Cả ngày (UNTIL ghi ngày)
 * @returns          vd 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20261231T010000Z'
 */
export function calendarRepeatRule(repeat: TaskRepeat, first: string, lastStart: string, allDay: boolean): string {
  const until = allDay ? lastStart.slice(0, 10).replace(/-/g, '') : rruleUtc(lastStart);
  const weekday = RRULE_DAYS[weekdayOf(first)];
  const rule =
    'days' in repeat
      ? `FREQ=WEEKLY;BYDAY=${repeat.days.map((day) => RRULE_DAYS[day]).join(',')}`
      : 'year' in repeat
        ? 'FREQ=YEARLY'
        : repeat.month === 'date'
          ? `FREQ=MONTHLY;BYMONTHDAY=${Number(first.slice(8, 10))}`
          : `FREQ=MONTHLY;BYDAY=${repeat.month === 'last' ? -1 : weekOfMonth(first)}${weekday}`;
  return `RRULE:${rule};UNTIL=${until}`;
}

/**
 * Sự kiện khung thời gian / hạn chót của một việc mình làm, theo dõi, đã đăng kí.
 * @param task    việc
 * @param remind  Nhắc trước
 * @returns       sự kiện; việc không có thời gian (hoặc lặp mà không có lần nào): null
 */
function taskEventOf(task: CalendarTaskInput, remind: number[]): CalendarEventDraft | null {
  const base = { key: `task:${task.id}`, taskId: task.id, allDay: task.allDay, remind };
  if (task.start && task.end) {
    const occurrences = taskOccurrences({ start: task.start, end: task.end, repeat: task.repeat });
    const first = occurrences[0];
    const last = occurrences.at(-1);
    if (!first || !last) return null;
    return {
      ...base,
      type: 'timeWindow',
      summary: task.title,
      start: first.start,
      end: first.end,
      recurrence: task.repeat ? [calendarRepeatRule(task.repeat, first.start, last.start, task.allDay)] : [],
    };
  }
  if (!task.due) return null;
  return {
    ...base,
    type: 'dueSoon',
    summary: `Hạn chót: ${task.title}`,
    start: task.allDay ? `${task.due.slice(0, 10)}T00:00` : task.due,
    end: task.allDay ? task.due : shiftVietnamTime(task.due, CALENDAR_DEADLINE_MINUTES),
    recurrence: [],
  };
}

/**
 * Các sự kiện cần có trên lịch Công việc của một người.
 * @param tasks     việc liên quan tới người đó, kèm vai (máy chủ chỉ đưa việc người đó thấy được)
 * @param settings  cấu hình thông báo của người đó (cột Lịch, Nhắc trước)
 * @param now       bây giờ, giờ Việt Nam (hạn đăng kí đã qua thì không ghi)
 * @returns         sự kiện, theo khóa
 */
export function calendarEventsOf(tasks: readonly CalendarTaskInput[], settings: NotifySettings, now: string): CalendarEventDraft[] {
  const remind = [...settings.remind].sort((a, b) => b - a);
  const drafts: CalendarEventDraft[] = [];
  for (const task of tasks) {
    // Việc mình làm, theo dõi, đã đăng kí: khung thời gian / hạn chót
    const working = task.role === 'working' && (task.status === 'assigned' || task.status === 'doing');
    const registered = task.role === 'registered' && task.status === 'signup';
    if (working || registered) {
      const event = taskEventOf(task, remind);
      if (event) drafts.push(event);
      continue;
    }

    // Việc mở đăng kí chưa đăng kí: hạn đăng kí; các buổi cùng đầu việc, cùng hạn đăng kí gộp một sự kiện
    if (task.role === 'member' && task.status === 'signup' && task.closeAt && task.closeAt > now) {
      const closeAt = task.closeAt;
      const sameGroup = (other: CalendarTaskInput) =>
        other.role === 'member' && other.status === 'signup' && other.teamId === task.teamId && other.closeAt === closeAt && task.series !== null && other.series === task.series;
      const group = tasks.filter(sameGroup);
      if (group.length > 1 && group.some((other) => other.id < task.id)) continue;
      drafts.push({
        key: `close:${task.id}`,
        taskId: task.id,
        type: 'signupClose',
        summary: group.length > 1 ? `Hạn đăng kí: ${task.series} (${group.length} buổi)` : `Hạn đăng kí: ${task.title}`,
        start: closeAt,
        end: shiftVietnamTime(closeAt, CALENDAR_DEADLINE_MINUTES),
        allDay: false,
        recurrence: [],
        remind,
      });
    }
  }
  return drafts.filter((draft) => settings.types[draft.type].calendar).sort((a, b) => a.key.localeCompare(b.key));
}
