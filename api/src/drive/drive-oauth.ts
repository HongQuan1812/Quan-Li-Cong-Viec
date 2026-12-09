/* Các hàm thuần của bước kết nối Google Drive (chép từ Sao lưu của Cổng xử lí đơn): đường dẫn sang Google xin quyền drive.file,
   cookie giữ state, mã PKCE và người đang kết nối từ lúc mở popup tới lúc Google chuyển về (docs 10, mục Bảo mật, điểm 5). */
import { randomBytes } from 'node:crypto';
import type { CookieOptions } from 'express';
import { GOOGLE_AUTHORIZE_URL, pkceChallengeOf } from '../auth/google-oauth';
import type { GoogleOAuthConfig } from '../config/app-config';

/** Quyền xin Google: biết tài khoản nào (openid email) và drive.file (chỉ đọc tệp người dùng chọn bằng Picker). */
export const DRIVE_SCOPES = 'openid email https://www.googleapis.com/auth/drive.file';
/** Cookie giữ state, mã PKCE, người đang kết nối. */
export const DRIVE_STATE_COOKIE_NAME = 'qlcv_drive_oauth';
/** Đường dẫn của cookie: chỉ gửi kèm request của callback. */
const DRIVE_STATE_COOKIE_PATH = '/api/drive/callback';
/** Chọn tài khoản Google quá thời gian này thì phải bắt đầu lại. */
const DRIVE_STATE_TTL_MS = 10 * 60 * 1000;

/** Những gì cần nhớ giữa lúc bấm Thêm tài khoản và lúc Google chuyển về. */
export interface DriveConnectState {
  /** chuỗi ngẫu nhiên, Google trả lại y nguyên */
  state: string;
  /** mã PKCE */
  codeVerifier: string;
  /** người bấm Thêm tài khoản (callback phải đúng người này đang đăng nhập) */
  userId: string;
}

/**
 * Tạo state, mã PKCE mới cho một lần kết nối.
 * @param userId  người bấm Thêm tài khoản
 * @returns       state, codeVerifier, userId
 */
export function createDriveConnectState(userId: string): DriveConnectState {
  return { state: randomBytes(24).toString('base64url'), codeVerifier: randomBytes(48).toString('base64url'), userId };
}

/**
 * Dựng đường dẫn sang Google xin quyền drive.file.
 * @param google        OAuth client
 * @param connectState  state, mã PKCE của lần kết nối này
 * @returns             URL đầy đủ để mở trong popup
 */
export function buildDriveAuthorizeUrl(google: GoogleOAuthConfig, connectState: DriveConnectState): string {
  const url = new URL(GOOGLE_AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: google.clientId,
    redirect_uri: google.driveRedirectUri,
    response_type: 'code',
    scope: DRIVE_SCOPES,
    state: connectState.state,
    code_challenge: pkceChallengeOf(connectState.codeVerifier),
    code_challenge_method: 'S256',
    // Xin refresh token để máy chủ đọc tệp cho cả nhóm khi người kết nối không mở app; consent để lần nào cũng nhận refresh token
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
export function encodeDriveState(connectState: DriveConnectState): string {
  return Buffer.from(JSON.stringify(connectState)).toString('base64url');
}

/**
 * Mở gói state đọc từ cookie.
 * @param cookieValue  giá trị cookie; không có thì null
 * @returns            state; hỏng hoặc thiếu trường thì null
 */
export function decodeDriveState(cookieValue: string | null): DriveConnectState | null {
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
 * @param isDev  APP_ENV = "dev" (không đặt secure)
 * @returns      thuộc tính cookie
 */
export function driveStateCookieOptions(isDev: boolean): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure: !isDev, path: DRIVE_STATE_COOKIE_PATH, maxAge: DRIVE_STATE_TTL_MS };
}
