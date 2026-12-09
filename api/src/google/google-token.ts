/* Refresh token của các dịch vụ Google đã kết nối (Google Drive, Google Calendar; chép từ Sao lưu của Cổng xử lí đơn):
   - mã hóa trước khi lưu vào database: AES-256-GCM, khóa băm từ GOOGLE_CLIENT_SECRET (nằm ở biến môi trường, ngoài database;
     docs 10, mục Bảo mật, điểm 6). Đổi bí mật thì token cũ không giải mã được, phải kết nối lại;
   - đổi lấy access token ngắn hạn; thu hồi ở Google khi ngắt kết nối. */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import type { GoogleOAuthConfig } from '../config/app-config';

/** Nơi đổi refresh token lấy access token, nơi thu hồi token của Google. */
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
/** Chờ Google trả lời tối đa, mili giây. */
const GOOGLE_TIMEOUT_MS = 15_000;

/**
 * Khóa mã hóa refresh token, băm từ bí mật của OAuth client.
 * @param clientSecret  GOOGLE_CLIENT_SECRET
 * @returns             32 byte
 */
function tokenKey(clientSecret: string): Buffer {
  // Nhãn 'google-drive:' giữ từ lúc chỉ có Drive, để token đã lưu vẫn giải mã được
  return createHash('sha256').update(`google-drive:${clientSecret}`).digest();
}

/**
 * Mã hóa refresh token để lưu vào database.
 * @param token         refresh token
 * @param clientSecret  GOOGLE_CLIENT_SECRET
 * @returns             'iv.tag.dữ liệu' (base64url)
 */
export function encryptToken(token: string, clientSecret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', tokenKey(clientSecret), iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString('base64url')).join('.');
}

/**
 * Giải mã refresh token đã lưu.
 * @param stored        chuỗi từ encryptToken
 * @param clientSecret  GOOGLE_CLIENT_SECRET
 * @returns             refresh token; sai khóa (đã đổi bí mật) hoặc hỏng thì null
 */
export function decryptToken(stored: string, clientSecret: string): string | null {
  try {
    const [iv, tag, encrypted] = stored.split('.').map((part) => Buffer.from(part, 'base64url'));
    const decipher = createDecipheriv('aes-256-gcm', tokenKey(clientSecret), iv!);
    decipher.setAuthTag(tag!);
    return Buffer.concat([decipher.update(encrypted!), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

/** Access token vừa đổi, kèm lúc hết hạn (mili giây). */
export interface GoogleAccessToken {
  token: string;
  expiresAt: number;
}

/**
 * Đổi refresh token đã mã hóa lấy access token.
 * @param google                 OAuth client; chưa cấu hình: null
 * @param encryptedRefreshToken  token đã mã hóa; không có (bản giả): null
 * @returns                      access token · 'revoked': không có token, đổi bí mật, Google từ chối (thu hồi quyền, hết hạn) · 'failed': không gọi được Google
 */
export async function refreshAccessToken(google: GoogleOAuthConfig | null, encryptedRefreshToken: string | null): Promise<GoogleAccessToken | 'revoked' | 'failed'> {
  const refreshToken = google && encryptedRefreshToken ? decryptToken(encryptedRefreshToken, google.clientSecret) : null;
  if (!google || !refreshToken) return 'revoked';
  let response: Response;
  try {
    response = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: google.clientId, client_secret: google.clientSecret, refresh_token: refreshToken, grant_type: 'refresh_token' }),
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
    });
  } catch {
    return 'failed';
  }
  if (response.status === 400 || response.status === 401) return 'revoked';
  if (!response.ok) return 'failed';
  const tokens = (await response.json()) as { access_token: string; expires_in?: number };
  return { token: tokens.access_token, expiresAt: Date.now() + (tokens.expires_in ?? 3600) * 1000 };
}

/**
 * Thu hồi refresh token ở Google (ngắt kết nối). Không có token (bản giả), chưa cấu hình Google, đổi bí mật: bỏ qua.
 * @param google                 OAuth client; chưa cấu hình: null
 * @param encryptedRefreshToken  token đã mã hóa; không có: null
 * @returns                      Google không thu hồi được: lí do để ghi log · xong / bỏ qua: null
 */
export async function revokeRefreshToken(google: GoogleOAuthConfig | null, encryptedRefreshToken: string | null): Promise<string | null> {
  const refreshToken = google && encryptedRefreshToken ? decryptToken(encryptedRefreshToken, google.clientSecret) : null;
  if (!refreshToken) return null;
  try {
    const response = await fetch(GOOGLE_REVOKE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: refreshToken }),
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
    });
    return response.ok ? null : `Google trả ${response.status}: ${await response.text()}`;
  } catch (error) {
    return `không gọi được Google: ${String(error)}`;
  }
}
