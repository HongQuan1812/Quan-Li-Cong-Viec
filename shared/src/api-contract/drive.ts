/* HỢP ĐỒNG nhóm API Google Drive (docs 06, mục Tệp gốc từ Google Drive, Trang Tôi; docs 10, mục Bảo mật): tài khoản Drive đã kết nối của mình,
   kết nối thêm tài khoản, ngắt kết nối. Chép từ nơi lưu Google Drive ở trang Sao lưu của Cổng xử lí đơn.
   Mỗi người kết nối được nhiều tài khoản Google, không cần trùng email đăng nhập; máy chủ ghi theo mã tài khoản Google (sub), giữ refresh token đã mã hóa,
   giao diện chỉ thấy email. Chưa có ở đây: chọn tệp, đọc tệp (7b), đếm nguồn, Ngừng chia sẻ (7d). */
import { z } from 'zod';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const DRIVE_ENDPOINTS = {
  /** GET → DriveAccountsResponse: các tài khoản Drive mình đã kết nối (theo lúc kết nối), kèm cách kết nối của máy chủ */
  accounts: '/drive/accounts',
  /** POST ConnectDriveRequest → ConnectDriveResponse: kết nối thêm một tài khoản, lưu ngay.
      Bản giả (dev-google-drive): trả ngay 'connected' với email gửi kèm. Bản thật: trả 'redirect', giao diện mở đường dẫn trong cửa sổ popup sang Google;
      Google gọi về /drive/callback, trang đó gửi DriveConnectMessage cho cửa sổ của app rồi tự đóng */
  connect: '/drive/connect',
  /** GET: Google chuyển về (trong popup) sau khi chọn tài khoản, Cho phép hoặc Hủy → trang nhỏ gửi DriveConnectMessage rồi tự đóng. Không gọi từ giao diện */
  callback: '/drive/callback',
  /** DELETE → 204: ngắt kết nối một tài khoản của mình (bản thật: thu hồi token ở Google rồi xóa); không phải của mình: 404 */
  account: '/drive/accounts/:accountId',
} as const;

/**
 * Đường dẫn API của một tài khoản Drive đã kết nối.
 * @param accountId  id tài khoản Drive
 * @returns          vd '/drive/accounts/da-3f2c…'
 */
export function driveAccountPath(accountId: string): string {
  return DRIVE_ENDPOINTS.account.replace(':accountId', encodeURIComponent(accountId));
}

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Một tài khoản Google Drive đã kết nối. */
export const DriveAccountSchema = z.object({
  id: z.string(),
  /** email tài khoản Google, viết thường */
  email: z.string(),
});
export type DriveAccount = z.infer<typeof DriveAccountSchema>;

/** Cách máy chủ kết nối tài khoản: google = cửa sổ đăng nhập Google (popup) · demo = gõ email (bản giả dev-google-drive) · unavailable = chưa cấu hình Google. */
export const DRIVE_CONNECT_MODES = ['google', 'demo', 'unavailable'] as const;
export type DriveConnectMode = (typeof DRIVE_CONNECT_MODES)[number];

/** Trả về từ GET /drive/accounts. */
export const DriveAccountsResponseSchema = z.object({
  accounts: z.array(DriveAccountSchema),
  connectMode: z.enum(DRIVE_CONNECT_MODES),
});
export type DriveAccountsResponse = z.infer<typeof DriveAccountsResponseSchema>;

/** Email hợp lệ (như bản mẫu). */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Body của POST /drive/connect. */
export const ConnectDriveRequestSchema = z.object({
  /* JUST FOR DEMO: START · chỉ bản giả dev-google-drive dùng (gõ email thay cho cửa sổ đăng nhập Google); bản thật bỏ qua */
  /** email tài khoản Google muốn kết nối */
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(EMAIL_PATTERN, { error: () => DRIVE_MESSAGES.invalidEmail })
    .optional(),
  /* JUST FOR DEMO: END */
});
export type ConnectDriveRequest = z.infer<typeof ConnectDriveRequestSchema>;

/** Trả về từ POST /drive/connect: đã kết nối (bản giả), hoặc đường dẫn sang Google để mở trong popup (bản thật). */
export const ConnectDriveResponseSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('connected'), account: DriveAccountSchema }),
  z.object({ kind: z.literal('redirect'), url: z.string() }),
]);
export type ConnectDriveResponse = z.infer<typeof ConnectDriveResponseSchema>;

/** Lỗi khi kết nối Drive: denied = bấm Hủy ở Google, failed = hết hạn, sai state, Google từ chối, không có refresh token. */
export const DRIVE_CONNECT_ERRORS = ['denied', 'failed'] as const;
export type DriveConnectError = (typeof DRIVE_CONNECT_ERRORS)[number];

/** Kết nối Drive xong hoặc lỗi (bản thật): trang callback trong popup gửi tin cho cửa sổ mở nó rồi tự đóng.
    Gửi hai đường: postMessage cho window.opener, và BroadcastChannel DRIVE_CONNECT_CHANNEL (phòng khi trình duyệt cắt opener sau khi qua trang Google). */
export const DRIVE_CONNECT_MESSAGE_TYPE = 'qlcv-drive-connect';
export const DRIVE_CONNECT_CHANNEL = 'qlcv-drive-connect';

/** Tin trang callback gửi về: kết nối được (tài khoản) hoặc lỗi. */
export const DriveConnectMessageSchema = z.discriminatedUnion('ok', [
  z.object({ type: z.literal(DRIVE_CONNECT_MESSAGE_TYPE), ok: z.literal(true), account: DriveAccountSchema }),
  z.object({ type: z.literal(DRIVE_CONNECT_MESSAGE_TYPE), ok: z.literal(false), error: z.enum(DRIVE_CONNECT_ERRORS) }),
]);
export type DriveConnectMessage = z.infer<typeof DriveConnectMessageSchema>;

/* ---------- Câu thông báo ---------- */

export const DRIVE_MESSAGES = {
  /** Kết nối xong (toast) */
  connected: (email: string) => `Đã kết nối Google Drive ${email}`,
  /** Ngắt kết nối xong (toast) */
  disconnected: (email: string) => `Đã ngắt kết nối Google Drive ${email}`,
  /** Bản giả: email sai dạng (422, lỗi dưới ô) */
  invalidEmail: 'Email không hợp lệ.',
  /** Bản giả: tài khoản này đã kết nối (409, lỗi dưới ô) */
  alreadyConnected: 'Đã kết nối tài khoản này.',
  /** Máy chủ chưa cấu hình GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (503) */
  notConfigured: 'Ứng dụng chưa bật Google Drive. Hãy báo quản trị viên.',
  /** Ngắt kết nối tài khoản không có, không phải của mình (404) */
  accountNotFound: 'Không có tài khoản Drive này.',
  /** Trình duyệt chặn cửa sổ popup */
  popupBlocked: 'Trình duyệt đã chặn cửa sổ đăng nhập Google. Cho phép cửa sổ bật lên rồi thử lại.',
  /** Đóng popup trước khi xong */
  popupClosed: 'Chưa kết nối: cửa sổ Google đã đóng.',
  /** Lỗi khi kết nối (tin từ trang callback trong popup) */
  connectError: {
    denied: 'Bạn chưa cho phép ứng dụng đọc Google Drive.',
    failed: 'Không kết nối được Google Drive, thử lại.',
  } satisfies Record<DriveConnectError, string>,
} as const;
