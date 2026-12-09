/* LUẬT gửi tin theo sự việc (docs 12, mục Gửi tin): nội dung thông báo của từng loại tin, giờ yên lặng, gom tin.
   Máy chủ ghi tin chờ gửi (bảng Notification) khi có sự việc, rồi gửi lên thiết bị theo cấu hình của người nhận. */
import { MY_NEWS_PAGE_PATH, MY_TASKS_PAGE_PATH, taskPagePath, type NotifySettings, type NotifyType, type PushMessage } from './notify';

/** Gom tin: đã gửi một thông báo thì các tin tới trong 10 phút sau chờ, hết 10 phút gửi chung một thông báo. */
export const NOTIFY_BATCH_MINUTES = 10;

/** Loại tin vẫn gửi trong giờ yên lặng. */
export const NOTIFY_QUIET_BYPASS: readonly NotifyType[] = ['overdue'];

/** Việc nhắc trong thông báo. */
export interface NotifyTask {
  id: number;
  title: string;
  /** hạn chót giờ Việt Nam 'YYYY-MM-DDTHH:mm'; chưa có: null */
  due: string | null;
  allDay: boolean;
}

/** Một sự việc cần báo cho một người (type là loại tin ở bảng "Nhận tin gì, qua kênh nào"). */
export type NotifyEvent =
  /** được giao việc: làm người thực hiện (do) hoặc người theo dõi (follow); sessions = số buổi tạo cùng lúc (mỗi buổi một việc) */
  | { type: 'assigned'; role: 'do' | 'follow'; task: NotifyTask; sessions: number }
  /** việc chờ mình duyệt: thành viên thêm việc (new), hoặc việc về Chờ duyệt vì byName rời nhóm (regive) */
  | { type: 'approve'; reason: 'new' | 'regive'; task: NotifyTask; byName: string; sessions: number }
  /** mình không còn làm việc (removed: byName đổi người), hoặc việc về Chờ duyệt để giao lại vì byName rời nhóm (sentBack) */
  | { type: 'returned'; reason: 'removed' | 'sentBack'; task: NotifyTask; byName: string }
  /** người thực hiện báo xong phần việc mình theo dõi; allFinished = mọi người đã báo xong, chờ mình xác nhận */
  | { type: 'reported'; task: NotifyTask; byName: string; allFinished: boolean }
  /** nhắc định kì: việc mình làm / theo dõi sắp tới hạn chót, đã quá hạn */
  | { type: 'dueSoon' | 'overdue'; task: NotifyTask }
  /** nhắc định kì: việc tự đăng kí mình chưa đăng kí sắp đóng đăng kí; closeAt giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  | { type: 'signupClose'; task: NotifyTask; closeAt: string }
  /** tin mới ở Tin tức của nhóm mình ở */
  | { type: 'news'; postId: string; teamName: string; byName: string; text: string; fileCount: number };

/** Thông báo của một tin, kèm tên ngắn (tên việc, tên nhóm) để gộp nhiều tin vào một thông báo. */
export interface NotifyContent extends PushMessage {
  subject: string;
}

/** Chữ của tin mới dài quá thì cắt (thông báo hiện được vài dòng). */
const NEWS_TEXT_MAX = 120;

/**
 * Ngày ngắn, vd "10/12".
 * @param vietnamTime  'YYYY-MM-DD…'
 * @returns            'DD/MM'
 */
const shortDay = (vietnamTime: string) => vietnamTime.slice(0, 10).split('-').reverse().slice(0, 2).join('/');

/**
 * Ngày giờ ngắn, vd "10/12 17:00".
 * @param vietnamTime  'YYYY-MM-DDTHH:mm'
 * @returns            'DD/MM HH:mm'
 */
const shortTime = (vietnamTime: string) => `${shortDay(vietnamTime)} ${vietnamTime.slice(11, 16)}`;

/**
 * Hạn chót ngắn cho thông báo, vd "10/12 17:00" · Cả ngày "10/12".
 * @param task  việc
 * @returns     chữ, chưa có hạn: ''
 */
function shortDue(task: NotifyTask): string {
  if (!task.due) return '';
  return task.allDay ? shortDay(task.due) : shortTime(task.due);
}

/**
 * Dòng dưới của tin về việc: tên việc, kèm các phần thêm (bỏ phần trống).
 * @param task   việc
 * @param extra  phần thêm sau tên việc
 * @returns      vd "Rà soát danh sách · hạn 10/12 17:00"
 */
const taskBody = (task: NotifyTask, ...extra: string[]) => [task.title, ...extra].filter(Boolean).join(' · ');

/**
 * Phần "hạn …" và "N buổi" của tin giao việc.
 * @param task      việc (buổi đầu)
 * @param sessions  số buổi tạo cùng lúc
 * @returns         các phần thêm
 */
const dueAndSessions = (task: NotifyTask, sessions: number) => [shortDue(task) && `hạn ${shortDue(task)}`, sessions > 1 ? `${sessions} buổi` : ''];

/**
 * Thông báo của một sự việc (như Xem mẫu: "Bạn được giao việc mới · Rà soát danh sách sinh viên dự thi · hạn 10/12 17:00").
 * Cùng một việc thì cùng tag: thông báo mới về việc đó thay thông báo cũ trên thiết bị.
 * @param event  sự việc
 * @returns      nội dung thông báo
 */
export function notifyContent(event: NotifyEvent): NotifyContent {
  if (event.type === 'news') {
    const text = event.text.replace(/\s+/g, ' ').trim();
    const shown = text.length > NEWS_TEXT_MAX ? `${text.slice(0, NEWS_TEXT_MAX - 1)}…` : text;
    const subject = `Tin mới ở ${event.teamName}`;
    return { title: subject, body: shown ? `${event.byName}: ${shown}` : `${event.byName} đăng ${event.fileCount} tệp`, url: MY_NEWS_PAGE_PATH, tag: `qlcv-news-${event.postId}`, subject };
  }

  const { task } = event;
  const about = { url: taskPagePath(task.id), tag: `qlcv-task-${task.id}`, subject: task.title };
  switch (event.type) {
    case 'assigned':
      return { title: event.role === 'do' ? 'Bạn được giao việc mới' : 'Bạn được giao theo dõi việc mới', body: taskBody(task, ...dueAndSessions(task, event.sessions)), ...about };
    case 'approve':
      return event.reason === 'new'
        ? { title: 'Có việc chờ bạn duyệt', body: taskBody(task, `${event.byName} thêm`, event.sessions > 1 ? `${event.sessions} buổi` : ''), ...about }
        : { title: 'Có việc cần giao lại', body: taskBody(task, `${event.byName} rời nhóm`), ...about };
    case 'returned':
      return event.reason === 'removed'
        ? { title: 'Bạn không còn làm việc này', body: taskBody(task, `${event.byName} đổi người`), ...about }
        : { title: 'Việc về Chờ duyệt để giao lại', body: taskBody(task, `${event.byName} rời nhóm`), ...about };
    case 'reported':
      return { title: `${event.byName} báo xong phần việc`, body: taskBody(task, event.allFinished ? 'chờ bạn xác nhận hoàn thành' : ''), ...about };
    case 'dueSoon':
      return { title: 'Việc sắp tới hạn chót', body: taskBody(task, `hạn ${shortDue(task)}`), ...about };
    case 'overdue':
      return { title: 'Việc đã quá hạn', body: taskBody(task, `hạn ${shortDue(task)}`), ...about };
    case 'signupClose':
      return { title: 'Sắp đóng đăng kí', body: taskBody(task, `đóng ${shortTime(event.closeAt)}`), ...about };
  }
}

/** Dòng đậm của thông báo gộp nhiều tin cùng loại. */
const BATCH_TITLE: Record<NotifyType, (count: number) => string> = {
  assigned: (count) => `${count} việc mới được giao cho bạn`,
  approve: (count) => `${count} việc chờ bạn duyệt`,
  returned: (count) => `${count} việc bị đổi người hoặc trả lại`,
  reported: (count) => `${count} lần báo xong phần việc`,
  dueSoon: (count) => `${count} việc sắp tới hạn chót`,
  overdue: (count) => `${count} việc đã quá hạn`,
  timeWindow: (count) => `${count} việc sắp bắt đầu`,
  signupClose: (count) => `${count} việc sắp đóng đăng kí`,
  news: (count) => `${count} tin mới trong nhóm`,
};

/** Thông báo gộp kể tên tối đa 3 tin. */
const BATCH_SUBJECTS_SHOWN = 3;

/**
 * Gộp nhiều tin chờ gửi của một người thành một thông báo (gom tin, hết giờ yên lặng), vd "3 việc mới được giao cho bạn".
 * Bấm vào: cùng một trang thì mở trang đó, không thì Tin của tôi (chỉ có tin mới) hoặc Việc của tôi.
 * @param items  các tin, cũ trước (ít nhất 1; một tin thì giữ nguyên)
 * @returns      một thông báo
 */
export function batchNotifyMessage(items: readonly { type: NotifyType; content: NotifyContent }[]): PushMessage {
  const [first] = items;
  if (!first) throw new Error('batchNotifyMessage: không có tin');
  if (items.length === 1) return { title: first.content.title, body: first.content.body, url: first.content.url, tag: first.content.tag };

  // Dòng đậm: cùng loại thì theo loại, khác loại thì "N thông báo mới"
  const sameType = items.every((item) => item.type === first.type);
  const title = sameType ? BATCH_TITLE[first.type](items.length) : `${items.length} thông báo mới`;

  // Dòng dưới: tên các việc / tin, không lặp, tối đa 3
  const subjects = [...new Set(items.map((item) => item.content.subject))];
  const rest = subjects.length - BATCH_SUBJECTS_SHOWN;
  const body = [...subjects.slice(0, BATCH_SUBJECTS_SHOWN), ...(rest > 0 ? [`và ${rest} mục khác`] : [])].join(' · ');

  // Trang mở khi bấm
  const urls = new Set(items.map((item) => item.content.url));
  const url = urls.size === 1 ? first.content.url : items.every((item) => item.type === 'news') ? MY_NEWS_PAGE_PATH : MY_TASKS_PAGE_PATH;
  return { title, body, url, tag: 'qlcv-batch' };
}

/**
 * Thứ trong tuần của một ngày (0 = Chủ nhật … 6 = thứ Bảy).
 * @param vietnamTime  'YYYY-MM-DD…'
 * @returns            0–6
 */
function weekdayOf(vietnamTime: string): number {
  const [year = 0, month = 1, day = 1] = vietnamTime.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/**
 * Đang trong giờ yên lặng không (docs 12, mục Không làm phiền): từ Từ tới trước Đến (Đến nhỏ hơn Từ: qua đêm), và cả ngày thứ Bảy, Chủ nhật nếu chọn.
 * @param quiet        giờ yên lặng của người nhận
 * @param vietnamTime  bây giờ, giờ Việt Nam 'YYYY-MM-DDTHH:mm'
 * @returns            true nếu đang yên lặng
 */
export function isQuietTime(quiet: NotifySettings['quiet'], vietnamTime: string): boolean {
  if (!quiet.on) return false;
  const weekday = weekdayOf(vietnamTime);
  if (quiet.weekend && (weekday === 0 || weekday === 6)) return true;
  const clock = vietnamTime.slice(11, 16);
  return quiet.from < quiet.to ? clock >= quiet.from && clock < quiet.to : clock >= quiet.from || clock < quiet.to;
}

/**
 * Tin loại này gửi lúc này được không theo giờ yên lặng (tin quá hạn vẫn gửi).
 * @param type         loại tin
 * @param quiet        giờ yên lặng của người nhận
 * @param vietnamTime  bây giờ, giờ Việt Nam
 * @returns            true nếu gửi được
 */
export function canPushNow(type: NotifyType, quiet: NotifySettings['quiet'], vietnamTime: string): boolean {
  return NOTIFY_QUIET_BYPASS.includes(type) || !isQuietTime(quiet, vietnamTime);
}

/**
 * Gom tin: lúc sớm nhất được gửi thông báo tiếp theo.
 * @param batch       người nhận bật Gom tin
 * @param lastPushAt  lúc gửi thông báo gần nhất; chưa gửi lần nào: null
 * @returns           lúc được gửi; không phải chờ: null
 */
export function batchWaitUntil(batch: boolean, lastPushAt: Date | null): Date | null {
  if (!batch || !lastPushAt) return null;
  return new Date(lastPushAt.getTime() + NOTIFY_BATCH_MINUTES * 60_000);
}
