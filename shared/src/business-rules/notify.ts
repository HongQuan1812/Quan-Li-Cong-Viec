/* LUẬT thông báo (docs 12): các loại tin, kênh nhận, cấu hình mặc định của mỗi người.
   Mọi tin vẫn luôn có trong app; cấu hình chỉ chọn tin nào được nhắc thêm ra ngoài (Google Calendar, thiết bị). */

/** Mã các loại tin, theo thứ tự trong bảng "Nhận tin gì, qua kênh nào". */
export const NOTIFY_TYPES = ['assigned', 'approve', 'returned', 'reported', 'dueSoon', 'overdue', 'timeWindow', 'signupClose', 'news'] as const;
export type NotifyType = (typeof NOTIFY_TYPES)[number];

/** Hai kênh nhắc ra ngoài app. */
export const NOTIFY_CHANNELS = ['calendar', 'push'] as const;
export type NotifyChannel = (typeof NOTIFY_CHANNELS)[number];

/** Loại tin nhận qua từng kênh. */
export type NotifyChannelChoice = Record<NotifyChannel, boolean>;

/** Tên, mô tả, có mốc giờ không (chỉ loại có mốc giờ mới ghi được lên Google Calendar), mặc định của từng kênh. */
export const NOTIFY_TYPE_INFO: Record<NotifyType, { label: string; description: string; timed: boolean; defaults: NotifyChannelChoice }> = {
  assigned: { label: 'Được giao việc', description: 'Có người giao việc cho bạn, hoặc thêm bạn làm người theo dõi', timed: false, defaults: { calendar: false, push: true } },
  approve: { label: 'Có việc chờ bạn duyệt', description: 'Thành viên thêm việc, AI đề xuất việc trong nhóm bạn có quyền duyệt', timed: false, defaults: { calendar: false, push: true } },
  returned: { label: 'Việc bị đổi người hoặc trả lại', description: 'Bạn không còn làm việc đó, hoặc việc được giao lại', timed: false, defaults: { calendar: false, push: true } },
  reported: { label: 'Người thực hiện báo xong', description: 'Việc bạn theo dõi: có người báo xong phần việc, chờ bạn xác nhận', timed: false, defaults: { calendar: false, push: true } },
  dueSoon: { label: 'Sắp tới hạn chót', description: 'Việc bạn làm hoặc theo dõi sắp tới hạn', timed: true, defaults: { calendar: true, push: true } },
  overdue: { label: 'Đã quá hạn', description: 'Việc bạn làm hoặc theo dõi đã quá hạn mà chưa xong', timed: false, defaults: { calendar: false, push: true } },
  timeWindow: { label: 'Việc có khung thời gian, buổi đã đăng kí', description: 'Ghi lên lịch đúng giờ bắt đầu, kết thúc', timed: true, defaults: { calendar: true, push: false } },
  signupClose: { label: 'Hạn đăng kí sắp đóng', description: 'Việc tự đăng kí bạn chưa đăng kí', timed: true, defaults: { calendar: false, push: true } },
  news: { label: 'Tin mới trong nhóm', description: 'Bài đăng mới ở Tin tức của các nhóm bạn ở', timed: false, defaults: { calendar: false, push: false } },
};

/** Nhắc trước bao lâu (sự kiện trên Google Calendar). */
export const CALENDAR_REMINDS = ['15m', '1h', '1d', '1d1h'] as const;
export type CalendarRemind = (typeof CALENDAR_REMINDS)[number];

/** Chữ hiện của từng mức nhắc trước. */
export const CALENDAR_REMIND_LABEL: Record<CalendarRemind, string> = {
  '15m': '15 phút trước',
  '1h': '1 giờ trước',
  '1d': '1 ngày trước',
  '1d1h': '1 ngày và 1 giờ trước',
};

/** Cấu hình thông báo của một người. */
export interface NotifySettings {
  /** nhắc trước (Google Calendar) */
  remind: CalendarRemind;
  /** loại tin nào đi kênh nào */
  types: Record<NotifyType, NotifyChannelChoice>;
  /** giờ yên lặng: from, to dạng 'HH:mm' (to < from = qua đêm); weekend = cả ngày thứ Bảy, Chủ nhật */
  quiet: { on: boolean; from: string; to: string; weekend: boolean };
  /** gom nhiều tin trong 10 phút thành một thông báo */
  batch: boolean;
}

/**
 * Cấu hình mặc định (người chưa đổi gì).
 * @returns  cấu hình mới, sửa thoải mái không ảnh hưởng lần gọi khác
 */
export function defaultNotifySettings(): NotifySettings {
  return {
    remind: '1d1h',
    types: Object.fromEntries(NOTIFY_TYPES.map((type) => [type, { ...NOTIFY_TYPE_INFO[type].defaults }])) as NotifySettings['types'],
    quiet: { on: true, from: '18:00', to: '07:30', weekend: true },
    batch: true,
  };
}

/* Đường dẫn các trang mà thông báo bấm vào mở; web dùng chung làm đường dẫn trang (web/src/app/paths.ts). */

/** Trang Cấu hình › Thông báo (thông báo thử bấm vào mở trang này). */
export const NOTIFY_PAGE_PATH = '/cau-hinh/thong-bao';

/** Trang Việc của tôi (thông báo gộp nhiều việc mở trang này). */
export const MY_TASKS_PAGE_PATH = '/viec-cua-toi';

/** Trang Tin của tôi (thông báo tin mới mở trang này). */
export const MY_NEWS_PAGE_PATH = '/tin-cua-toi';

/**
 * Đường dẫn trang một việc.
 * @param taskId  id việc
 * @returns       vd '/viec/5'
 */
export function taskPagePath(taskId: number): string {
  return `/viec/${taskId}`;
}

/** Nội dung một thông báo đẩy lên thiết bị; service worker (web/public/sw.js) đọc để hiện, bấm thì mở `url`. */
export interface PushMessage {
  /** dòng đậm, vd 'Bạn được giao việc mới' */
  title: string;
  /** dòng dưới, vd tên việc và hạn */
  body: string;
  /** trang trong app mở khi bấm, vd '/cau-hinh/thong-bao' (app dùng hash router: service worker mở /#<url>) */
  url: string;
  /** cùng tag thì thông báo sau thay thông báo trước trên thiết bị */
  tag: string;
}

/** Thông báo của nút Gửi thử. */
export const TEST_PUSH_MESSAGE: PushMessage = {
  title: 'Thông báo thử',
  body: 'Máy này đã nhận được thông báo của Quản lí công việc. Bấm để mở trang Thông báo.',
  url: NOTIFY_PAGE_PATH,
  tag: 'qlcv-test',
};
