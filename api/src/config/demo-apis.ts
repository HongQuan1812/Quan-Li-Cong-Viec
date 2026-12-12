/* API giả của backend. Quy ước: tên có tiền tố "dev-" là bản giả, vd dev-login
   (TypeScript báo lỗi nếu tên trong DEMO_APIS thiếu "dev-"). Code của bản giả bọc trong JUST FOR DEMO.
   ENABLE_DEMO_APIS=true thì dùng bản giả, trừ các API trong ALWAYS_REAL_APIS; ENABLE_DEMO_APIS=false thì mọi API dùng bản thật
   (cả hai biến nằm trong .env.dev / .env.prod, mỗi máy đặt riêng).
   Bản thật chưa được phát triển thì request gọi tới báo lỗi 501 (realApiNotBuilt); backend vẫn chạy bình thường. */
import { COMMON_MESSAGES } from '@qlcv/shared';
import { ApiException } from '../common/api-exception';

/** Mọi API giả. Thêm API giả mới thì thêm tên vào đây. */
export const DEMO_APIS = [
  /** đăng nhập thử theo người dùng mẫu (và danh sách tài khoản để chọn) · bản thật: đăng nhập Google (cần GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) */
  'dev-login',
  /** Google Drive (trang Tôi, nguồn; nơi lưu Google Drive của trang Sao lưu): kết nối tài khoản bằng gõ email (không qua Google, không có refresh token;
      sao lưu vào đó báo lỗi trong lịch sử) · bản thật: cửa sổ đăng nhập Google, quyền drive.file, refresh token mã hóa (cần GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) */
  'dev-google-drive',
  /** Google Calendar: kết nối bằng gõ email, không gọi Google; sự kiện chỉ ghi ở database, khung Google Calendar liệt kê để xem ·
      bản thật: cửa sổ đăng nhập Google, quyền calendar.app.created, ghi vào lịch Công việc riêng (cần GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) */
  'dev-google-calendar',
  /** Khôi phục dữ liệu mẫu (menu tài khoản): chạy lại seed dev ngay khi đang dùng, như restart api · bản thật: không có (404), chỉ chạy thêm khi APP_ENV=dev */
  'dev-reseed',
] as const satisfies readonly `dev-${string}`[];
export type DemoApi = (typeof DEMO_APIS)[number];

/**
 * Một API dùng bản giả hay bản thật.
 * @param demoApisEnabled  ENABLE_DEMO_APIS = "true"
 * @param api              tên API giả, vd 'dev-login'
 * @param alwaysRealApis   ALWAYS_REAL_APIS: các API luôn dùng bản thật, kể cả khi bật bản giả
 * @returns                true: dùng bản giả · false: dùng bản thật
 */
export function usesDemoApi(demoApisEnabled: boolean, api: DemoApi, alwaysRealApis: ReadonlySet<DemoApi>): boolean {
  return demoApisEnabled && !alwaysRealApis.has(api);
}

/**
 * Lỗi trả về khi phải dùng bản thật mà bản thật chưa được phát triển. Bản thật chưa làm thì chỉ cần `throw realApiNotBuilt('dev-…')`.
 * @param api  tên API giả, vd 'dev-login'
 * @returns    lỗi 501 kèm câu "API thật thay cho … chưa được phát triển."
 */
export function realApiNotBuilt(api: DemoApi): ApiException {
  return new ApiException(501, COMMON_MESSAGES.realApiNotBuilt(api));
}
