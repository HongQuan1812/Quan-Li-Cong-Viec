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

/* Nhắc trước (khung Nhắc hạn chót): mỗi lần nhắc là số phút trước hạn chót / hạn đăng kí.
   Dùng cho thông báo trên thiết bị (Sắp tới hạn chót, Hạn đăng kí sắp đóng) và sự kiện trên Google Calendar. */

/** Nhiều nhất 3 lần nhắc. */
export const REMIND_MAX_COUNT = 3;

/** Mỗi lần nhắc: sớm nhất 7 ngày trước, muộn nhất 5 phút trước. */
export const REMIND_MIN_MINUTES = 5;
export const REMIND_MAX_MINUTES = 7 * 24 * 60;

/** Đơn vị nhập một lần nhắc, lớn trước. */
export const REMIND_UNITS = [
  { label: 'ngày', minutes: 24 * 60 },
  { label: 'giờ', minutes: 60 },
  { label: 'phút', minutes: 1 },
] as const;

/**
 * Tách số phút thành số và đơn vị lớn nhất chia hết, để hiện và để sửa.
 * @param minutes  số phút trước hạn
 * @returns        vd 1440 → { amount: 1, unit: 1440 }, 90 → { amount: 90, unit: 1 }
 */
export function remindAmountOf(minutes: number): { amount: number; unit: number } {
  const unit = REMIND_UNITS.find((option) => minutes % option.minutes === 0)?.minutes ?? 1;
  return { amount: minutes / unit, unit };
}

/**
 * Chữ của một lần nhắc.
 * @param minutes  số phút trước hạn
 * @returns        vd 1440 → '1 ngày trước', 90 → '90 phút trước'
 */
export function remindLabel(minutes: number): string {
  const { amount, unit } = remindAmountOf(minutes);
  return `${amount} ${REMIND_UNITS.find((option) => option.minutes === unit)?.label ?? 'phút'} trước`;
}

/**
 * Sắp các lần nhắc: bỏ trùng, sớm trước (nhiều phút trước).
 * @param remind  các lần nhắc
 * @returns       vd [60, 1440, 60] → [1440, 60]
 */
export function sortRemind(remind: readonly number[]): number[] {
  return [...new Set(remind)].sort((a, b) => b - a);
}

/** Cấu hình thông báo của một người. */
export interface NotifySettings {
  /** nhắc trước hạn chót, hạn đăng kí: các lần nhắc tính bằng phút trước hạn, sớm trước (thiết bị, Google Calendar) */
  remind: number[];
  /** loại tin nào đi kênh nào */
  types: Record<NotifyType, NotifyChannelChoice>;
  /** giờ yên lặng: from, to dạng 'HH:mm' (to < from = qua đêm); weekend = cả ngày thứ Bảy, Chủ nhật; overdue = tin Đã quá hạn vẫn gửi ngay */
  quiet: { on: boolean; from: string; to: string; weekend: boolean; overdue: boolean };
  /** gom nhiều tin trong 10 phút thành một thông báo */
  batch: boolean;
}

/**
 * Cấu hình mặc định (người chưa đổi gì).
 * @returns  cấu hình mới, sửa thoải mái không ảnh hưởng lần gọi khác
 */
export function defaultNotifySettings(): NotifySettings {
  return {
    remind: [24 * 60, 60],
    types: Object.fromEntries(NOTIFY_TYPES.map((type) => [type, { ...NOTIFY_TYPE_INFO[type].defaults }])) as NotifySettings['types'],
    quiet: { on: true, from: '18:00', to: '07:30', weekend: true, overdue: false },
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
