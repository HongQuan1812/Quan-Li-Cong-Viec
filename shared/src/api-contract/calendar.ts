/* HỢP ĐỒNG nhóm API Google Calendar (docs 12, mục Kênh Google Calendar): kết nối một tài khoản Google của mình (bản thật: popup Google, quyền
   calendar.app.created: chỉ đụng tới lịch do app tạo; bản giả dev-google-calendar: gõ email), ngắt kết nối.
   Kết nối xong máy chủ tạo lịch "Công việc" riêng, tự ghi / sửa / xóa sự kiện theo việc (luật: business-rules/notify--calendar.ts).
   Refresh token giữ ở máy chủ, mã hóa như Google Drive; giao diện chỉ thấy email. */
import { z } from 'zod';
import { GOOGLE_CONNECT_MODES, GOOGLE_CONNECT_MESSAGES, GoogleConnectRequestSchema, googleConnectMessageSchema, googleConnectResponseSchema, type GoogleConnectError } from './google-connect';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const CALENDAR_ENDPOINTS = {
  /** GET → CalendarStatusResponse: tài khoản đã kết nối (chưa: null), số sự kiện đã ghi, lần ghi gần nhất, cách kết nối của máy chủ.
      DELETE → 204: ngắt kết nối (bản thật: xóa lịch Công việc, thu hồi token ở Google rồi xóa); chưa kết nối: 404 */
  status: '/calendar',
  /** POST ConnectCalendarRequest → ConnectCalendarResponse: kết nối, lưu ngay. Bản giả (dev-google-calendar): trả ngay 'connected'.
      Bản thật: trả 'redirect', giao diện mở đường dẫn trong popup sang Google; Google gọi về /calendar/callback. Đã kết nối: 409 */
  connect: '/calendar/connect',
  /** GET: Google chuyển về (trong popup) → trang nhỏ gửi CalendarConnectMessage rồi tự đóng. Không gọi từ giao diện */
  callback: '/calendar/callback',
} as const;

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Tài khoản Google Calendar đã kết nối (giao diện chỉ thấy email). */
export const CalendarAccountSchema = z.object({
  /** email tài khoản Google, viết thường */
  email: z.string(),
});
export type CalendarAccount = z.infer<typeof CalendarAccountSchema>;

/** Vì sao máy chủ ngừng ghi lịch: revoked = Google thu hồi quyền / token hết hạn / đổi GOOGLE_CLIENT_SECRET (phải kết nối lại). */
export const CALENDAR_PROBLEMS = ['revoked'] as const;
export type CalendarProblem = (typeof CALENDAR_PROBLEMS)[number];

/** Trả về từ GET /calendar. */
export const CalendarStatusResponseSchema = z.object({
  connectMode: z.enum(GOOGLE_CONNECT_MODES),
  /** chưa kết nối: null */
  account: CalendarAccountSchema.extend({
    /** số sự kiện đang có trên lịch Công việc */
    events: z.number().int().min(0),
    /** lần ghi lịch gần nhất, giờ Việt Nam; chưa ghi lần nào: null */
    syncedAt: z.string().nullable(),
    /** máy chủ đang không ghi được lịch; ổn: null */
    problem: z.enum(CALENDAR_PROBLEMS).nullable(),
  }).nullable(),
});
export type CalendarStatusResponse = z.infer<typeof CalendarStatusResponseSchema>;

/** Body của POST /calendar/connect (bản giả dev-google-calendar: email; bản thật bỏ qua). */
export const ConnectCalendarRequestSchema = GoogleConnectRequestSchema;
export type ConnectCalendarRequest = z.infer<typeof ConnectCalendarRequestSchema>;

/** Trả về từ POST /calendar/connect. */
export const ConnectCalendarResponseSchema = googleConnectResponseSchema(CalendarAccountSchema);
export type ConnectCalendarResponse = z.infer<typeof ConnectCalendarResponseSchema>;

/** Tin trang callback gửi về cửa sổ của app (và BroadcastChannel cùng tên). */
export const CALENDAR_CONNECT_MESSAGE_TYPE = 'qlcv-calendar-connect';
export const CalendarConnectMessageSchema = googleConnectMessageSchema(CALENDAR_CONNECT_MESSAGE_TYPE, CalendarAccountSchema);
export type CalendarConnectMessage = z.infer<typeof CalendarConnectMessageSchema>;

/* ---------- Câu thông báo ---------- */

export const CALENDAR_MESSAGES = {
  /** Kết nối xong (toast, trang callback) */
  connected: (email: string) => `Đã kết nối Google Calendar ${email}`,
  /** Ngắt kết nối xong (toast) */
  disconnected: (email: string) => `Đã ngắt kết nối Google Calendar ${email}`,
  /** Bản giả: email sai dạng (422) */
  invalidEmail: GOOGLE_CONNECT_MESSAGES.invalidEmail,
  /** Kết nối khi đã kết nối (409) */
  alreadyConnected: 'Đã kết nối Google Calendar. Ngắt kết nối trước khi đổi tài khoản.',
  /** Ngắt kết nối khi chưa kết nối (404) */
  notConnected: 'Chưa kết nối Google Calendar.',
  /** Máy chủ chưa cấu hình GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (503) */
  notConfigured: 'Ứng dụng chưa bật Google Calendar. Hãy báo quản trị viên.',
  /** Khung Google Calendar khi máy chủ không ghi được lịch */
  revoked: 'Google đã thu hồi quyền ghi lịch hoặc quyền đã hết hạn. Ngắt kết nối rồi kết nối lại.',
  /** Lỗi khi kết nối (tin từ trang callback trong popup) */
  connectError: {
    denied: 'Bạn chưa cho phép ứng dụng ghi lịch Google Calendar.',
    failed: 'Không kết nối được Google Calendar, thử lại.',
  } satisfies Record<GoogleConnectError, string>,
} as const;
