/* HỢP ĐỒNG chung của các lần kết nối dịch vụ Google bằng cửa sổ popup (Google Drive: docs 06; Google Calendar: docs 12):
   cách kết nối của máy chủ, lỗi khi kết nối, tin trang callback trong popup gửi về cửa sổ của app, câu báo của popup.
   Chép từ nơi lưu Google Drive ở trang Sao lưu của Cổng xử lí đơn. */
import { z } from 'zod';

/** Cách máy chủ kết nối: google = cửa sổ đăng nhập Google (popup) · demo = gõ email (bản giả dev-<tên>) · unavailable = chưa cấu hình Google. */
export const GOOGLE_CONNECT_MODES = ['google', 'demo', 'unavailable'] as const;
export type GoogleConnectMode = (typeof GOOGLE_CONNECT_MODES)[number];

/** Lỗi khi kết nối: denied = bấm Hủy ở Google, failed = hết hạn, sai state, Google từ chối, không có refresh token. */
export const GOOGLE_CONNECT_ERRORS = ['denied', 'failed'] as const;
export type GoogleConnectError = (typeof GOOGLE_CONNECT_ERRORS)[number];

/**
 * Tin trang callback gửi về (bản thật): kết nối được (tài khoản) hoặc lỗi. Gửi hai đường: postMessage cho window.opener,
 * và BroadcastChannel cùng tên với type (phòng khi trình duyệt cắt opener sau khi qua trang Google).
 * @param type     tên loại tin, cũng là tên BroadcastChannel, vd 'qlcv-drive-connect'
 * @param account  schema tài khoản trả về khi kết nối được
 * @returns        schema của tin
 */
export function googleConnectMessageSchema<Type extends string, Account extends z.ZodType>(type: Type, account: Account) {
  return z.discriminatedUnion('ok', [
    z.object({ type: z.literal(type), ok: z.literal(true), account }),
    z.object({ type: z.literal(type), ok: z.literal(false), error: z.enum(GOOGLE_CONNECT_ERRORS) }),
  ]);
}

/**
 * Trả về của POST …/connect: đã kết nối (bản giả), hoặc đường dẫn sang Google để mở trong popup (bản thật).
 * @param account  schema tài khoản
 * @returns        schema của response
 */
export function googleConnectResponseSchema<Account extends z.ZodType>(account: Account) {
  return z.discriminatedUnion('kind', [z.object({ kind: z.literal('connected'), account }), z.object({ kind: z.literal('redirect'), url: z.string() })]);
}

/** Email hợp lệ (như bản mẫu). */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* JUST FOR DEMO: START · chỉ bản giả dev-<tên> dùng (gõ email thay cho cửa sổ đăng nhập Google); bản thật bỏ qua */
/** Body của POST …/connect: email tài khoản Google muốn kết nối (bản giả); không gửi thì email đăng nhập. */
export const GoogleConnectRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(EMAIL_PATTERN, { error: () => GOOGLE_CONNECT_MESSAGES.invalidEmail })
    .optional(),
});
export type GoogleConnectRequest = z.infer<typeof GoogleConnectRequestSchema>;
/* JUST FOR DEMO: END */

/* ---------- Câu thông báo ---------- */

export const GOOGLE_CONNECT_MESSAGES = {
  /** Bản giả: email sai dạng (422, lỗi dưới ô) */
  invalidEmail: 'Email không hợp lệ.',
  /** Trình duyệt chặn cửa sổ popup */
  popupBlocked: 'Trình duyệt đã chặn cửa sổ đăng nhập Google. Cho phép cửa sổ bật lên rồi thử lại.',
  /** Đóng popup trước khi xong */
  popupClosed: 'Chưa kết nối: cửa sổ Google đã đóng.',
  /** Trang callback trong popup, dưới câu kết quả */
  willClose: 'Cửa sổ này sẽ tự đóng.',
} as const;
