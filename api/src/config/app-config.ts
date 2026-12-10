/* Biến môi trường của backend: đọc một lần lúc khởi động, kiểm tra bằng Zod. Thiếu hoặc sai thì dừng ngay.
   Thêm biến mới ở bước cần tới, như Cổng xử lí đơn. */
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { DEMO_APIS, usesDemoApi, type DemoApi } from './demo-apis';

/**
 * Biến chứa một địa chỉ URL, không có hoặc để trống thì dùng giá trị mặc định.
 * @param fallbackUrl  địa chỉ dùng khi bỏ trống, vd 'https://localhost'
 * @returns            schema Zod trả về địa chỉ đã kiểm tra
 */
function urlOrDefault(fallbackUrl: string) {
  return z
    .union([z.literal(''), z.url()])
    .default('')
    .transform((configuredUrl) => configuredUrl || fallbackUrl);
}

/** Thư mục tệp tải lên khi không đặt biến (tương đối với thư mục chạy api). */
export const DEFAULT_UPLOAD_DIR = 'uploads';

/** Thư mục sao lưu khi không đặt biến (tương đối với thư mục chạy api). */
export const DEFAULT_BACKUP_DIR = 'backups';

/** Các biến backend cần. */
const AppEnvSchema = z.object({
  // Môi trường: dev (Swagger, WEB_BASE_URL_DEV, cookie không secure) · bỏ trống: bản thật
  APP_ENV: z.enum(['dev', '']).default(''),
  // Bản giả của API: true: API nào có bản giả thì dùng bản giả, trừ các API trong ALWAYS_REAL_APIS · false / bỏ trống: bản thật
  ENABLE_DEMO_APIS: z.enum(['true', 'false', '']).default(''),
  // Khi bật bản giả: các API vẫn dùng bản thật, cách nhau bằng dấu phẩy · tên phải có trong DEMO_APIS (config/demo-apis.ts)
  ALWAYS_REAL_APIS: z
    .string()
    .default('')
    .transform((value) => value.split(',').map((name) => name.trim()).filter(Boolean))
    .pipe(z.array(z.enum(DEMO_APIS, `chỉ nhận tên trong DEMO_APIS: ${DEMO_APIS.join(', ')}`))),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().startsWith('postgresql://'),
  // Thư mục lưu tệp tải lên trên ổ đĩa máy chủ (tương đối với thư mục chạy backend, hoặc đường dẫn tuyệt đối)
  UPLOAD_DIR: z.string().min(1).default(DEFAULT_UPLOAD_DIR),
  // Thư mục sao lưu (trang Sao lưu, docs 13): mỗi nơi lưu kiểu "Thư mục trên máy chủ" là một thư mục con
  BACKUP_DIR: z.string().min(1).default(DEFAULT_BACKUP_DIR),
  // Địa chỉ gốc của app (giao diện): APP_ENV=dev dùng bản dev, còn lại dùng bản production
  WEB_BASE_URL_DEV: urlOrDefault('https://localhost:5174'),
  WEB_BASE_URL_PRODUCTION: urlOrDefault('https://localhost'),
  // OAuth client (loại Web application) tạo ở Google Cloud Console cá nhân; bỏ trống: chưa bật đăng nhập Google (ENABLE_DEMO_APIS=true vẫn đăng nhập thử được)
  GOOGLE_CLIENT_ID: z.string().trim().default(''),
  GOOGLE_CLIENT_SECRET: z.string().trim().default(''),
  // API key (cùng project với OAuth client) cho Google Picker: chọn tệp trên Drive; bỏ trống: chưa chọn được tệp Drive
  GOOGLE_PICKER_API_KEY: z.string().trim().default(''),
  // Khóa VAPID của Web Push (thông báo trên thiết bị), tạo bằng `npx web-push generate-vapid-keys`; đổi khóa thì mọi thiết bị phải bật lại
  // Bỏ trống: APP_ENV=dev tự tạo, lưu ở api/.vapid-dev.json · bản thật: chưa bật thông báo trên thiết bị
  VAPID_PUBLIC_KEY: z.string().trim().default(''),
  VAPID_PRIVATE_KEY: z.string().trim().default(''),
  // Liên hệ của chủ máy chủ gửi kèm mỗi thông báo (dịch vụ thông báo của trình duyệt báo khi có sự cố), vd mailto:ban@gmail.com; bỏ trống: địa chỉ của app
  VAPID_SUBJECT: z.union([z.literal(''), z.string().regex(/^(mailto:|https:\/\/)/, 'phải bắt đầu bằng mailto: hoặc https://')]).default(''),
});

/** OAuth client của Google. */
export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  /** Địa chỉ Google chuyển về sau khi chọn tài khoản; phải khai báo y hệt ở mục Authorized redirect URIs của OAuth client */
  redirectUri: string;
  /** Địa chỉ Google chuyển về sau khi kết nối Google Drive (popup); cũng phải khai báo trong OAuth client */
  driveRedirectUri: string;
  /** Địa chỉ Google chuyển về sau khi kết nối Google Calendar (popup); cũng phải khai báo trong OAuth client */
  calendarRedirectUri: string;
  /** Địa chỉ Google chuyển về sau khi kết nối Google Drive cho nơi lưu của trang Sao lưu (popup); cũng phải khai báo trong OAuth client */
  backupDriveRedirectUri: string;
  /** API key của Google Picker; chưa có: '' */
  pickerApiKey: string;
}

/** Khóa VAPID của Web Push đặt trong biến môi trường. */
export interface VapidEnv {
  /** VAPID_PUBLIC_KEY; chưa đặt: '' */
  publicKey: string;
  /** VAPID_PRIVATE_KEY; chưa đặt: '' */
  privateKey: string;
  /** VAPID_SUBJECT, bỏ trống thì địa chỉ của app */
  subject: string;
}

/** Đường dẫn (sau địa chỉ gốc của app) Google chuyển về; nginx / Vite chuyển /api sang backend. */
const GOOGLE_CALLBACK_PATH = '/api/auth/google/callback';
/** Đường dẫn Google chuyển về sau khi kết nối Google Drive. */
const DRIVE_CALLBACK_PATH = '/api/drive/callback';
/** Đường dẫn Google chuyển về sau khi kết nối Google Calendar. */
const CALENDAR_CALLBACK_PATH = '/api/calendar/callback';
/** Đường dẫn Google chuyển về sau khi kết nối Google Drive cho nơi lưu của trang Sao lưu. */
const BACKUP_DRIVE_CALLBACK_PATH = '/api/backups/google-drive/callback';

/** Cấu hình của backend, tiêm vào nơi cần dùng. */
@Injectable()
export class AppConfig {
  /** true khi APP_ENV = "dev": môi trường phát triển (Swagger, WEB_BASE_URL_DEV, cookie không secure). */
  readonly isDev: boolean;
  /** true khi ENABLE_DEMO_APIS = "true". Hỏi từng API bằng usesDemoApi(). */
  readonly demoApisEnabled: boolean;
  /** ALWAYS_REAL_APIS: các API luôn dùng bản thật, kể cả khi bật bản giả. */
  readonly alwaysRealApis: ReadonlySet<DemoApi>;
  /** Cổng backend nghe, vd 3000. */
  readonly port: number;
  /** Chuỗi kết nối PostgreSQL bằng user của dự án. */
  readonly databaseUrl: string;
  /** Thư mục lưu tệp tải lên, vd 'uploads'. */
  readonly uploadDir: string;
  /** Thư mục sao lưu, vd 'backups'. */
  readonly backupDir: string;
  /** Địa chỉ gốc của app theo môi trường. */
  readonly webBaseUrl: string;
  /** Đăng nhập Google, kết nối Google Drive (nguồn, nơi lưu sao lưu), Google Calendar; null khi chưa điền GOOGLE_CLIENT_ID hoặc GOOGLE_CLIENT_SECRET. */
  readonly google: GoogleOAuthConfig | null;
  /** Khóa VAPID của Web Push (chưa đặt thì dev tự tạo, xem notify/vapid-keys.ts). */
  readonly vapid: VapidEnv;

  /**
   * Đọc và kiểm tra biến môi trường.
   * Sai thì báo lỗi kèm tên biến, để ứng dụng không chạy với cấu hình hỏng.
   */
  constructor() {
    const parsed = AppEnvSchema.safeParse(process.env);
    if (!parsed.success) {
      const problems = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
      throw new Error(`Biến môi trường không hợp lệ (xem .env.dev.example, .env.prod.example): ${problems}`);
    }
    this.isDev = parsed.data.APP_ENV === 'dev';
    this.demoApisEnabled = parsed.data.ENABLE_DEMO_APIS === 'true';
    this.alwaysRealApis = new Set(parsed.data.ALWAYS_REAL_APIS);
    this.port = parsed.data.API_PORT;
    this.databaseUrl = parsed.data.DATABASE_URL;
    this.uploadDir = parsed.data.UPLOAD_DIR;
    this.backupDir = parsed.data.BACKUP_DIR;
    this.webBaseUrl = this.isDev ? parsed.data.WEB_BASE_URL_DEV : parsed.data.WEB_BASE_URL_PRODUCTION;
    this.google =
      parsed.data.GOOGLE_CLIENT_ID && parsed.data.GOOGLE_CLIENT_SECRET
        ? {
            clientId: parsed.data.GOOGLE_CLIENT_ID,
            clientSecret: parsed.data.GOOGLE_CLIENT_SECRET,
            redirectUri: new URL(GOOGLE_CALLBACK_PATH, this.webBaseUrl).toString(),
            driveRedirectUri: new URL(DRIVE_CALLBACK_PATH, this.webBaseUrl).toString(),
            calendarRedirectUri: new URL(CALENDAR_CALLBACK_PATH, this.webBaseUrl).toString(),
            backupDriveRedirectUri: new URL(BACKUP_DRIVE_CALLBACK_PATH, this.webBaseUrl).toString(),
            pickerApiKey: parsed.data.GOOGLE_PICKER_API_KEY,
          }
        : null;
    this.vapid = { publicKey: parsed.data.VAPID_PUBLIC_KEY, privateKey: parsed.data.VAPID_PRIVATE_KEY, subject: parsed.data.VAPID_SUBJECT || this.webBaseUrl };
  }

  /**
   * Một API dùng bản giả hay bản thật.
   * @param api  tên API giả trong DEMO_APIS, vd 'dev-login'
   * @returns    true: bản giả · false: bản thật
   */
  usesDemoApi(api: DemoApi): boolean {
    return usesDemoApi(this.demoApisEnabled, api, this.alwaysRealApis);
  }
}
