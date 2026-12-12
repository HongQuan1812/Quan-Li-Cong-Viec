/* LUẬT gửi tin theo sự việc (docs 12, mục Gửi tin): nội dung thông báo của từng loại tin, giờ yên lặng, gom tin.
   Máy chủ ghi tin chờ gửi (bảng Notification) khi có sự việc, rồi gửi lên thiết bị theo cấu hình của người nhận. */
import { shiftVietnamTime } from './notify--reminders';
import { MY_NEWS_PAGE_PATH, MY_TASKS_PAGE_PATH, MY_TEAMS_PAGE_PATH, TEAM_MEMBERS_SEGMENT, taskPagePath, teamPagePathOf, type NotifySettings, type NotifyType, type PushMessage } from './notify';

/** Gom tin: đã gửi một thông báo thì các tin tới trong 10 phút sau chờ, hết 10 phút gửi chung một thông báo. */
export const NOTIFY_BATCH_MINUTES = 10;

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
  | { type: 'news'; postId: string; teamName: string; byName: string; text: string; fileCount: number }
  /** lời mời, yêu cầu vào ra nhóm: mình được byName mời (invited) · byName xin vào / xin rời nhóm mình duyệt được (joinRequest, leaveRequest) ·
      yêu cầu vào của mình được byName duyệt (approved) / từ chối (rejected) */
  | { type: 'team'; kind: TeamNoticeKind; teamId: string; teamName: string; byName: string }
  /** thay đổi trong nhóm mình ở: tài khoản bị xóa · người rời làm tệp Drive thành Mất tệp · chốt bầu chủ nhóm */
  | { type: 'teamChange'; teamId: string; teamName: string; change: TeamChange };

/** Một thay đổi trong nhóm (loại tin Thay đổi trong nhóm). */
export type TeamChange =
  | ({ kind: 'accountDeleted'; name: string } & TeamChangeCounts)
  | { kind: 'left'; name: string; lostFileCount: number }
  | { kind: 'newOwner'; name: string };

/** Những gì xảy ra ở một nhóm khi xóa tài khoản (tin báo thành viên). */
export interface TeamChangeCounts {
  /** đang bầu chủ nhóm: giờ hết hạn (giờ Việt Nam 'YYYY-MM-DDTHH:mm') · không bầu: null */
  voteEndsAt: string | null;
  /** nhóm còn đúng một người: người đó làm chủ nhóm · không: null */
  newOwner: string | null;
  /** người tạm giữ quyền quản lí: vd 'Chủ nhóm Bùi Gia Bảo', đang bầu: 'Chủ nhóm mới' · không: null */
  tempManager: string | null;
  sentBackCount: number;
  lostFileCount: number;
  movedCount: number;
  unsharedCount: number;
}

/**
 * Các dòng của một nhóm khi xóa tài khoản, chỉ dòng có xảy ra (docs 08, mục Xóa tài khoản).
 * @param counts  những gì xảy ra ở nhóm
 * @returns       vd ['Đang bầu chủ nhóm mới (hết hạn 13/12 09:00)', '2 việc về Chờ duyệt']
 */
function teamChangeLines(counts: TeamChangeCounts): string[] {
  return [
    counts.voteEndsAt ? `Đang bầu chủ nhóm mới (hết hạn ${shortTime(counts.voteEndsAt)})` : '',
    counts.newOwner ? `${counts.newOwner} làm chủ nhóm` : '',
    counts.tempManager ? `${counts.tempManager} tạm giữ quyền quản lí` : '',
    counts.sentBackCount ? `${counts.sentBackCount} việc về Chờ duyệt` : '',
    counts.lostFileCount ? `${counts.lostFileCount} tệp Drive thành Mất tệp` : '',
    counts.movedCount ? `${counts.movedCount} nguồn, tổ hợp chuyển sang thuộc nhóm` : '',
    counts.unsharedCount ? `Bỏ ${counts.unsharedCount} nguồn, tổ hợp, tin được chia sẻ cho nhóm` : '',
  ].filter(Boolean);
}

/** Các sự việc của loại tin Lời mời và yêu cầu nhóm. */
export type TeamNoticeKind = 'invited' | 'joinRequest' | 'leaveRequest' | 'approved' | 'rejected';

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

  if (event.type === 'team') return teamNotifyContent(event);
  if (event.type === 'teamChange') return teamChangeContent(event);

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

/** Dòng đậm, việc của người gây ra (sau tên nhóm ở dòng dưới), trang mở khi bấm của từng sự việc về nhóm. */
const TEAM_NOTICE: Record<TeamNoticeKind, { title: string; action: string; url: (teamId: string) => string }> = {
  invited: { title: 'Bạn được mời vào nhóm', action: 'mời', url: () => MY_TEAMS_PAGE_PATH },
  joinRequest: { title: 'Có người xin vào nhóm', action: 'xin vào', url: (teamId) => teamPagePathOf(teamId, TEAM_MEMBERS_SEGMENT) },
  leaveRequest: { title: 'Có người xin rời nhóm', action: 'xin rời', url: (teamId) => teamPagePathOf(teamId, TEAM_MEMBERS_SEGMENT) },
  approved: { title: 'Bạn đã vào nhóm', action: 'duyệt', url: (teamId) => teamPagePathOf(teamId) },
  rejected: { title: 'Yêu cầu vào nhóm bị từ chối', action: 'từ chối', url: () => MY_TEAMS_PAGE_PATH },
};

/**
 * Thông báo của một sự việc về nhóm, vd "Bạn được mời vào nhóm · Phòng Đào tạo · Minh mời".
 * Cùng nhóm, cùng sự việc thì cùng tag (vd nhiều người xin vào liền nhau: thông báo sau thay thông báo trước; khung Chờ xử lí vẫn đủ).
 * @param event  sự việc
 * @returns      nội dung thông báo
 */
function teamNotifyContent(event: Extract<NotifyEvent, { type: 'team' }>): NotifyContent {
  const notice = TEAM_NOTICE[event.kind];
  return { title: notice.title, body: `${event.teamName} · ${event.byName} ${notice.action}`, url: notice.url(event.teamId), tag: `qlcv-team-${event.teamId}-${event.kind}`, subject: event.teamName };
}

/**
 * Thông báo của một thay đổi trong nhóm, vd "Tài khoản Lê Văn An đã bị xóa · Phòng Đào tạo · 2 việc về Chờ duyệt". Bấm mở trang nhóm.
 * @param event  sự việc
 * @returns      nội dung thông báo
 */
function teamChangeContent(event: Extract<NotifyEvent, { type: 'teamChange' }>): NotifyContent {
  const { change } = event;
  const [title, lines] =
    change.kind === 'accountDeleted'
      ? [`Tài khoản ${change.name} đã bị xóa`, teamChangeLines(change)]
      : change.kind === 'left'
        ? [`${change.name} đã rời nhóm`, [`${change.lostFileCount} tệp Drive thành Mất tệp`]]
        : [`${change.name} là chủ nhóm mới`, []];
  return { title, body: [event.teamName, ...lines].join(' · '), url: teamPagePathOf(event.teamId), tag: `qlcv-team-change-${event.teamId}`, subject: event.teamName };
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
  team: (count) => `${count} tin về nhóm`,
  teamChange: (count) => `${count} thay đổi trong nhóm`,
};

/** Thông báo gộp kể tên tối đa 3 tin. */
const BATCH_SUBJECTS_SHOWN = 3;

/**
 * Gộp nhiều tin chờ gửi của một người thành một thông báo (gom tin, hết giờ yên lặng), vd "3 việc mới được giao cho bạn".
 * Bấm vào: cùng một trang thì mở trang đó, không thì Tin của tôi (chỉ có tin mới), Nhóm của tôi (chỉ có tin về nhóm) hoặc Việc của tôi.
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
  const allOfType = (type: NotifyType) => items.every((item) => item.type === type);
  const url = urls.size === 1 ? first.content.url : allOfType('news') ? MY_NEWS_PAGE_PATH : allOfType('team') ? MY_TEAMS_PAGE_PATH : MY_TASKS_PAGE_PATH;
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
 * Tin loại này gửi lúc này được không theo giờ yên lặng (tin Đã quá hạn vẫn gửi nếu người nhận chọn "vẫn gửi ngay").
 * @param type         loại tin
 * @param quiet        giờ yên lặng của người nhận
 * @param vietnamTime  bây giờ, giờ Việt Nam
 * @returns            true nếu gửi được
 */
export function canPushNow(type: NotifyType, quiet: NotifySettings['quiet'], vietnamTime: string): boolean {
  return (type === 'overdue' && quiet.overdue) || !isQuietTime(quiet, vietnamTime);
}

/**
 * Tin loại này tới lúc này thì hiện trên thiết bị lúc nào (giờ yên lặng giữ lại tới khi hết giờ; ví dụ của khung Nhắc hạn chót).
 * @param type         loại tin
 * @param quiet        giờ yên lặng của người nhận
 * @param vietnamTime  lúc tin tới, giờ Việt Nam
 * @returns            lúc hiện; vd giờ yên lặng 18:00–07:30, tin tới 22:00 → 07:30 sáng hôm sau
 */
export function pushTimeOf(type: NotifyType, quiet: NotifySettings['quiet'], vietnamTime: string): string {
  let time = vietnamTime;
  // Giờ yên lặng dài nhất: từ tối thứ Sáu qua hết Chủ nhật tới sáng thứ Hai (dưới 4 ngày)
  for (let step = 0; step < 4 * 24 * 60 && !canPushNow(type, quiet, time); step++) time = shiftVietnamTime(time, 1);
  return time;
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
