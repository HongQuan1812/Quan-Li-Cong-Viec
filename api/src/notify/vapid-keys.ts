/* Khóa VAPID của Web Push: lấy từ biến môi trường; bỏ trống thì môi trường dev tự tạo một lần, lưu ở api/.vapid-dev.json
   (không lên git), để restart không đổi khóa (đổi khóa thì mọi thiết bị phải bật lại). Bản thật bỏ trống: chưa bật thông báo trên thiết bị. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Logger } from '@nestjs/common';
import { generateVAPIDKeys } from 'web-push';
import type { AppConfig } from '../config/app-config';

/** Tệp lưu khóa tự tạo khi dev (tương đối với thư mục chạy api). */
const DEV_KEYS_FILE = '.vapid-dev.json';

/** Khóa VAPID dùng để kí mỗi thông báo gửi đi. */
export interface VapidKeys {
  /** khóa công khai (base64url), trình duyệt dùng khi đăng kí */
  publicKey: string;
  /** khóa riêng (base64url), chỉ ở máy chủ */
  privateKey: string;
  /** liên hệ của chủ máy chủ: mailto: hoặc https:// */
  subject: string;
}

/**
 * Khóa VAPID của máy chủ.
 * @param config  cấu hình của backend
 * @returns       khóa; bản thật chưa đặt biến: null
 * @throws        chỉ đặt một trong hai biến VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY
 */
export function resolveVapidKeys(config: AppConfig): VapidKeys | null {
  const { publicKey, privateKey, subject } = config.vapid;
  if (publicKey && privateKey) return { publicKey, privateKey, subject };
  if (publicKey || privateKey) throw new Error('Biến môi trường không hợp lệ: VAPID_PUBLIC_KEY và VAPID_PRIVATE_KEY phải đặt cả hai hoặc bỏ trống cả hai');
  if (!config.isDev) return null;

  // Dev: đọc khóa đã tạo, chưa có thì tạo rồi lưu
  const file = resolve(DEV_KEYS_FILE);
  if (existsSync(file)) return { ...(JSON.parse(readFileSync(file, 'utf8')) as Omit<VapidKeys, 'subject'>), subject };
  const generated = generateVAPIDKeys();
  writeFileSync(file, JSON.stringify(generated, null, 2));
  new Logger('VapidKeys').log(`Chưa đặt VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY: đã tạo khóa dev, lưu ở ${file}`);
  return { ...generated, subject };
}
