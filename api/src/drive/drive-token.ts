/* Mã hóa refresh token Google Drive trước khi lưu vào database (chép từ Sao lưu của Cổng xử lí đơn): AES-256-GCM, khóa băm từ GOOGLE_CLIENT_SECRET
   (nằm ở biến môi trường, ngoài database; docs 10, mục Bảo mật, điểm 6). Đổi bí mật thì token cũ không giải mã được, phải kết nối lại. */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/**
 * Khóa mã hóa refresh token, băm từ bí mật của OAuth client.
 * @param clientSecret  GOOGLE_CLIENT_SECRET
 * @returns             32 byte
 */
function tokenKey(clientSecret: string): Buffer {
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
