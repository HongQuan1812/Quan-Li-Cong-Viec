/* Các hàm thuần của bước kết nối một dịch vụ Google bằng popup (Google Drive, Google Calendar; chép từ Sao lưu của Cổng xử lí đơn):
   đường dẫn sang Google xin quyền, cookie giữ state, mã PKCE và người đang kết nối từ lúc mở popup tới lúc Google chuyển về
   (docs 10, mục Bảo mật, điểm 5). Mỗi dịch vụ một GoogleConnectTarget: quyền xin, cookie, đường dẫn callback riêng. */
import { randomBytes } from 'node:crypto';
import type { CookieOptions } from 'express';
import { GOOGLE_AUTHORIZE_URL, pkceChallengeOf } from '../auth/google-oauth';
import type { GoogleOAuthConfig } from '../config/app-config';

/** Chọn tài khoản Google quá thời gian này thì phải bắt đầu lại. */
const CONNECT_STATE_TTL_MS = 10 * 60 * 1000;

/** Một dịch vụ Google kết nối bằng popup. */
export interface GoogleConnectTarget {
  /** quyền xin Google (luôn kèm openid email để biết tài khoản nào) */
  scopes: string;
  /** cookie giữ state, mã PKCE, người đang kết nối */
  cookieName: string;
  /** đường dẫn callback (sau địa chỉ gốc của app); cookie chỉ gửi kèm request tới đây */
  callbackPath: string;
  /** địa chỉ Google chuyển về, lấy từ cấu hình OAuth client */
  redirectUriOf: (google: GoogleOAuthConfig) => string;
}

/** Google Drive: drive.file (chỉ đọc tệp người dùng chọn bằng Picker). */
export const DRIVE_CONNECT: GoogleConnectTarget = {
  scopes: 'openid email https://www.googleapis.com/auth/drive.file',
  cookieName: 'qlcv_drive_oauth',
  callbackPath: '/api/drive/callback',
  redirectUriOf: (google) => google.driveRedirectUri,
};

/** Google Calendar: calendar.app.created (chỉ tạo lịch riêng, ghi sự kiện trên lịch do app tạo; không đọc lịch khác). */
export const CALENDAR_CONNECT: GoogleConnectTarget = {
  scopes: 'openid email https://www.googleapis.com/auth/calendar.app.created',
  cookieName: 'qlcv_calendar_oauth',
  callbackPath: '/api/calendar/callback',
  redirectUriOf: (google) => google.calendarRedirectUri,
};

/** Google Drive cho nơi lưu của trang Sao lưu (Admin): drive.file (chỉ thấy thư mục chọn bằng Picker, tệp sao lưu do app tạo).
    Tách khỏi DRIVE_CONNECT vì không lưu thành DriveAccount của người dùng (docs 13). */
export const BACKUP_DRIVE_CONNECT: GoogleConnectTarget = {
  scopes: 'openid email https://www.googleapis.com/auth/drive.file',
  cookieName: 'qlcv_backup_drive_oauth',
  callbackPath: '/api/backups/google-drive/callback',
  redirectUriOf: (google) => google.backupDriveRedirectUri,
};

/**
 * appId của Google Picker: số hiệu Google Cloud project, là phần đầu của client id ('<số hiệu>-<…>.apps.googleusercontent.com').
 * @param google  OAuth client
 * @returns       vd '123456789012'
 */
export function pickerAppIdOf(google: GoogleOAuthConfig): string {
  return google.clientId.split('-')[0] ?? '';
}

/** Những gì cần nhớ giữa lúc bấm Kết nối và lúc Google chuyển về. */
export interface GoogleConnectState {
  /** chuỗi ngẫu nhiên, Google trả lại y nguyên */
  state: string;
  /** mã PKCE */
  codeVerifier: string;
  /** người bấm Kết nối (callback phải đúng người này đang đăng nhập) */
  userId: string;
}

/**
 * Tạo state, mã PKCE mới cho một lần kết nối.
 * @param userId  người bấm Kết nối
 * @returns       state, codeVerifier, userId
 */
export function createConnectState(userId: string): GoogleConnectState {
  return { state: randomBytes(24).toString('base64url'), codeVerifier: randomBytes(48).toString('base64url'), userId };
}

/**
 * Dựng đường dẫn sang Google xin quyền của dịch vụ.
 * @param google        OAuth client
 * @param target        dịch vụ
 * @param connectState  state, mã PKCE của lần kết nối này
 * @returns             URL đầy đủ để mở trong popup
 */
export function buildConnectAuthorizeUrl(google: GoogleOAuthConfig, target: GoogleConnectTarget, connectState: GoogleConnectState): string {
  const url = new URL(GOOGLE_AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: google.clientId,
    redirect_uri: target.redirectUriOf(google),
    response_type: 'code',
    scope: target.scopes,
    state: connectState.state,
    code_challenge: pkceChallengeOf(connectState.codeVerifier),
    code_challenge_method: 'S256',
    // Xin refresh token để máy chủ làm việc khi người kết nối không mở app; consent để lần nào cũng nhận refresh token
    access_type: 'offline',
    prompt: 'consent select_account',
  }).toString();
  return url.toString();
}

/**
 * Đóng gói state để đặt vào cookie.
 * @param connectState  state, mã PKCE, người kết nối
 * @returns             chuỗi base64url
 */
export function encodeConnectState(connectState: GoogleConnectState): string {
  return Buffer.from(JSON.stringify(connectState)).toString('base64url');
}

/**
 * Mở gói state đọc từ cookie.
 * @param cookieValue  giá trị cookie; không có thì null
 * @returns            state; hỏng hoặc thiếu trường thì null
 */
export function decodeConnectState(cookieValue: string | null): GoogleConnectState | null {
  if (!cookieValue) return null;
  try {
    const parsed = JSON.parse(Buffer.from(cookieValue, 'base64url').toString('utf8')) as Record<string, unknown>;
    const { state, codeVerifier, userId } = parsed;
    if (typeof state !== 'string' || typeof codeVerifier !== 'string' || typeof userId !== 'string') return null;
    return { state, codeVerifier, userId };
  } catch {
    return null;
  }
}

/**
 * Thuộc tính cookie state: httpOnly, lax (vẫn gửi khi Google chuyển về), chỉ gửi kèm request của callback, sống 10 phút.
 * @param isDev   APP_ENV = "dev" (không đặt secure)
 * @param target  dịch vụ (đường dẫn callback)
 * @returns       thuộc tính cookie
 */
export function connectStateCookieOptions(isDev: boolean, target: GoogleConnectTarget): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure: !isDev, path: target.callbackPath, maxAge: CONNECT_STATE_TTL_MS };
}
