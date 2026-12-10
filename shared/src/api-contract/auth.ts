/* HỢP ĐỒNG nhóm API đăng nhập: đường dẫn, dữ liệu gửi / nhận, câu thông báo. Frontend và backend cùng theo file này. */
import { z } from 'zod';
import { APP_ROLE_IDS } from '../aux-schema/accounts--roles';

/* ---------- Đường dẫn (phần sau /api, vd '/auth/me' → GET /api/auth/me) ---------- */

export const AUTH_ENDPOINTS = {
  /** GET: phiên đăng nhập hiện tại → Session; chưa đăng nhập → 401 */
  me: '/auth/me',
  /** POST LoginRequest → LoginResponse: nút "Đăng nhập bằng Google", ô đổi người dùng (thử nghiệm) trong menu.
   *  Máy chủ quyết định đăng nhập cách nào: đăng nhập thử luôn (trả Session), hoặc trả đường dẫn sang Google */
  login: '/auth/login',
  /** GET: Google chuyển về đây sau khi chọn tài khoản → tạo phiên rồi chuyển về giao diện (lỗi thì về trang Đăng nhập kèm GOOGLE_LOGIN_ERROR_PARAM) */
  googleCallback: '/auth/google/callback',
  /* JUST FOR DEMO: START · bản thật không có danh sách này (đăng nhập Google) */
  /** GET → DemoUsersResponse: các tài khoản chọn được khi đăng nhập thử; máy chủ không đăng nhập thử thì danh sách trống */
  demoUsers: '/auth/demo-users',
  /* JUST FOR DEMO: END */
  /** POST: đăng xuất → 204 */
  logout: '/auth/logout',
} as const;

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Người đang đăng nhập. */
export const SessionUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
});
export type SessionUser = z.infer<typeof SessionUserSchema>;

/** Phiên đăng nhập: ai đang dùng, vai trò ứng dụng, đã bổ sung thông tin chưa. Trả về từ GET /auth/me, POST /auth/login. */
export const SessionSchema = z.object({
  user: SessionUserSchema,
  role: z.enum(APP_ROLE_IDS),
  /** false: chưa qua màn Bổ sung thông tin (docs 10), giao diện chỉ cho vào màn đó */
  profileCompleted: z.boolean(),
});
export type Session = z.infer<typeof SessionSchema>;

/** Câu báo khi body đăng nhập sai (tài khoản thử sai dạng). */
const LOGIN_INVALID_MESSAGE = 'Yêu cầu đăng nhập không hợp lệ.';

/** Body của POST /auth/login. */
export const LoginRequestSchema = z.object({
  /** trang trong giao diện cần mở sau khi đăng nhập Google, vd '/viec-cua-toi' */
  from: z.string().optional(),
  /* JUST FOR DEMO: START · chỉ dùng khi máy chủ đăng nhập thử; đăng nhập Google bỏ qua */
  /** id tài khoản muốn đăng nhập thử; bỏ trống = tài khoản mẫu mặc định */
  userId: z.string(LOGIN_INVALID_MESSAGE).min(1, LOGIN_INVALID_MESSAGE).optional(),
  /* JUST FOR DEMO: END */
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

/** Kết quả POST /auth/login: đã đăng nhập luôn (bản giả), hoặc phải chuyển trình duyệt sang Google. */
export const LoginResponseSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('session'), session: SessionSchema }),
  z.object({ kind: z.literal('redirect'), url: z.string() }),
]);
export type LoginResponse = z.infer<typeof LoginResponseSchema>;

/* ---------- Đăng nhập Google: lỗi báo về trang Đăng nhập qua tham số trên đường dẫn ---------- */

/** Tên tham số mang mã lỗi, vd #/dang-nhap?loginError=failed */
export const GOOGLE_LOGIN_ERROR_PARAM = 'loginError';

/** Mã lỗi đăng nhập Google: notConfigured: máy chủ chưa có GOOGLE_CLIENT_ID / SECRET · failed: bấm Hủy, hết thời gian, hoặc Google trả lỗi */
export const GOOGLE_LOGIN_ERRORS = ['notConfigured', 'failed'] as const;
export type GoogleLoginError = (typeof GOOGLE_LOGIN_ERRORS)[number];

/* JUST FOR DEMO: START · danh sách tài khoản để đăng nhập thử */
/** Một tài khoản chọn được khi đăng nhập thử. */
export const DemoUserSchema = SessionUserSchema.extend({ role: z.enum(APP_ROLE_IDS) });
export type DemoUser = z.infer<typeof DemoUserSchema>;

/** Trả về từ GET /auth/demo-users: xếp theo họ tên; máy chủ không đăng nhập thử thì trống. */
export const DemoUsersResponseSchema = z.object({ users: z.array(DemoUserSchema) });
export type DemoUsersResponse = z.infer<typeof DemoUsersResponseSchema>;
/* JUST FOR DEMO: END */

/* ---------- Câu thông báo ---------- */

export const AUTH_MESSAGES = {
  /** API cần đăng nhập mà chưa đăng nhập (401) */
  401: 'Bạn chưa đăng nhập.',
  /** POST /auth/login với body sai (422) */
  422: LOGIN_INVALID_MESSAGE,
  /** POST /auth/login khi đăng nhập thử (JUST FOR DEMO) mà không có tài khoản này (404) */
  noDemoAccount: 'Không có tài khoản này để đăng nhập thử.',
  /** Đăng nhập Google khi máy chủ chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET (POST /auth/login trả 503) */
  googleNotConfigured: 'Ứng dụng chưa bật đăng nhập bằng Google. Hãy báo quản trị viên.',
  /** Đăng nhập Google không thành công (bấm Hủy, quá lâu mới chọn tài khoản, Google báo lỗi) */
  googleFailed: 'Chưa đăng nhập được bằng Google. Hãy thử lại.',
  /** Bấm Đăng xuất mà không gửi được yêu cầu (mất mạng) */
  logoutFailed: 'Chưa đăng xuất được. Kiểm tra kết nối mạng rồi thử lại.',
  /** Đổi người dùng thử nghiệm mà không gửi được yêu cầu (mất mạng) */
  userSwitchFailed: 'Chưa đổi được người dùng. Kiểm tra kết nối mạng rồi thử lại.',
} as const;
