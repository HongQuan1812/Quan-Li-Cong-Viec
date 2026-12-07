/* Bản soạn của phân công, thời gian (nhóm Phân công, Thời gian của form Thêm việc; khung Phân công của việc Chờ duyệt):
   giá trị các ô đang nhập, đổi sang TaskPlan để gửi, dựng lại từ việc đã lưu. */
import { ALL_DAY_DUE_TIME, repeatKindOf, type TaskAssignMode, type TaskMonthBy, type TaskPlan, type TaskRepeat, type TaskRepeatKind, type TaskSplitMode, type TaskSummary, type TaskTimeKind } from '@qlcv/shared';
import { DEFAULT_TIME, dateTimeOf, dateTimeValueOf, type DateTimeValue } from '../../components/DateTimeInput';
import { isIsoDate } from '../../lib/format';

/** Giờ điền sẵn của ô Từ (Khung thời gian), như bản mẫu; ô Đến dùng DEFAULT_TIME (17:00). */
export const SPAN_START_TIME = '08:00';

/** Số người cần điền sẵn khi chọn Cho thành viên tự đăng kí (như bản mẫu). */
const DEFAULT_NEED = '2';

/** Giá trị các ô phân công, thời gian đang nhập. */
export interface TaskPlanDraft {
  assignMode: TaskAssignMode;
  followerId: string;
  doerIds: string[];
  /** số người cần, chữ đang gõ */
  need: string;
  closeAt: DateTimeValue;
  timeKind: TaskTimeKind;
  due: DateTimeValue;
  start: DateTimeValue;
  end: DateTimeValue;
  allDay: boolean;
  /** ô Lặp lại: '' = không lặp lại */
  repeatKind: TaskRepeatKind;
  /** lặp các thứ trong tuần: thứ đã chọn (0 = Thứ Hai) */
  repeatDays: number[];
  /** lặp hằng tháng: Vào */
  monthBy: TaskMonthBy;
  /** việc mới lặp lại: Tạo thành một việc / mỗi buổi một việc */
  split: TaskSplitMode;
}

/** Mọi thứ trong tuần (lặp hằng ngày). */
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/**
 * Bản soạn trống của form Thêm việc: giao cho người, hạn chót.
 * @param followerId  người theo dõi chọn sẵn ('' = chưa chọn)
 * @returns           bản soạn
 */
export function emptyTaskPlanDraft(followerId: string): TaskPlanDraft {
  return {
    assignMode: 'assign',
    followerId,
    doerIds: [],
    need: DEFAULT_NEED,
    closeAt: dateTimeValueOf(''),
    timeKind: 'due',
    due: dateTimeValueOf(''),
    start: dateTimeValueOf('', SPAN_START_TIME),
    end: dateTimeValueOf(''),
    allDay: false,
    repeatKind: '',
    repeatDays: [],
    monthBy: 'date',
    split: 'one',
  };
}

/**
 * Bản soạn dựng từ việc đã lưu (khung Phân công). Cả ngày: ô giờ để giờ điền sẵn (đang ẩn), như bản mẫu.
 * @param task  việc
 * @returns     bản soạn
 */
export function taskPlanDraftOf(task: TaskSummary): TaskPlanDraft {
  const spanValue = (moment: string | null, defaultTime: string) => (task.allDay ? dateTimeValueOf((moment ?? '').slice(0, 10), defaultTime) : dateTimeValueOf(moment ?? '', defaultTime));
  return {
    assignMode: task.need !== null ? 'signup' : 'assign',
    followerId: task.follower?.id ?? '',
    doerIds: task.doers.map((doer) => doer.user.id),
    need: String(task.need ?? DEFAULT_NEED),
    closeAt: dateTimeValueOf(task.closeAt ?? ''),
    timeKind: task.start ? 'span' : 'due',
    due: task.start ? dateTimeValueOf('') : spanValue(task.due, DEFAULT_TIME),
    start: spanValue(task.start, SPAN_START_TIME),
    end: spanValue(task.end, DEFAULT_TIME),
    allDay: task.allDay,
    repeatKind: repeatKindOf(task.repeat),
    repeatDays: task.repeat && 'days' in task.repeat && task.repeat.days.length < EVERY_DAY.length ? task.repeat.days : [],
    monthBy: task.repeat && 'month' in task.repeat ? task.repeat.month : 'date',
    split: 'one',
  };
}

/**
 * Kiểu lặp từ ô Lặp lại, Vào, chọn thứ (readTaskTime của bản mẫu).
 * @param draft  bản soạn
 * @returns      kiểu lặp; không lặp lại: null
 */
function repeatOf(draft: TaskPlanDraft): TaskRepeat | null {
  switch (draft.repeatKind) {
    case 'daily':
      return { days: EVERY_DAY };
    case 'weekly':
      return { days: draft.repeatDays };
    case 'monthly':
      return { month: draft.monthBy };
    case 'yearly':
      return { year: true };
    default:
      return null;
  }
}

/**
 * Đổi bản soạn sang dữ liệu gửi máy chủ. Cả ngày: bắt đầu 00:00, kết thúc 23:59, hạn chót 23:59 (readTaskTime của bản mẫu).
 * @param draft  bản soạn
 * @returns      phân công, thời gian
 */
export function taskPlanOf(draft: TaskPlanDraft): TaskPlan {
  const allDayMoment = (value: DateTimeValue, time: string) => (isIsoDate(value.date) ? `${value.date}T${time}` : value.date.trim());
  return {
    assignMode: draft.assignMode,
    followerId: draft.followerId,
    doerIds: draft.doerIds,
    need: /^\d+$/.test(draft.need.trim()) ? Number(draft.need.trim()) : null,
    closeAt: dateTimeOf(draft.closeAt),
    timeKind: draft.timeKind,
    due: draft.allDay ? allDayMoment(draft.due, ALL_DAY_DUE_TIME) : dateTimeOf(draft.due),
    start: draft.allDay ? allDayMoment(draft.start, '00:00') : dateTimeOf(draft.start, SPAN_START_TIME),
    end: draft.allDay ? allDayMoment(draft.end, '23:59') : dateTimeOf(draft.end),
    allDay: draft.allDay,
    repeat: draft.timeKind === 'span' ? repeatOf(draft) : null,
  };
}

/**
 * Ngày trước một ngày, vd '2026-12-10' → '2026-12-09'.
 * @param isoDate  'YYYY-MM-DD'
 * @returns        'YYYY-MM-DD'
 */
export function dayBefore(isoDate: string): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}
