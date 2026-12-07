/* Chớp sáng rồi tắt (như flash.js của bản mẫu): đánh dấu chỗ vừa đổi / vừa hoàn tác để mắt tìm thấy ngay, không giữ lại.
   Gọi flash(['tai-khoan:u3']) sau khi lưu xong; chỗ hiện dữ liệu đó dùng useFlashing('tai-khoan:u3') để thêm lớp FLASH_CLASS (global.css). */
import { useSyncExternalStore } from 'react';

/** Thời gian chớp (ms), khớp hiệu ứng flashFade / flashCell trong global.css. */
const FLASH_MS = 1600;

/** Lớp CSS chạy hiệu ứng chớp (global.css): khối thường có lớp phủ, dòng bảng tô từng ô. */
export const FLASH_CLASS = 'isFlash';

/** Các khóa đang chớp. */
let flashingKeys: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();

/**
 * Đổi tập khóa đang chớp rồi báo cho các chỗ đang nghe.
 * @param nextKeys  tập mới
 */
function setFlashingKeys(nextKeys: ReadonlySet<string>): void {
  flashingKeys = nextKeys;
  listeners.forEach((listener) => listener());
}

/**
 * Chớp các chỗ ứng với các khóa; hết FLASH_MS thì tắt (tắt theo giờ, không chờ animationend: máy tắt hiệu ứng thì không có sự kiện đó).
 * @param keys  khóa, vd ['tai-khoan:u3']
 */
export function flash(keys: readonly string[]): void {
  if (keys.length === 0) return;
  setFlashingKeys(new Set([...flashingKeys, ...keys]));
  setTimeout(() => setFlashingKeys(new Set([...flashingKeys].filter((key) => !keys.includes(key)))), FLASH_MS);
}

/**
 * Chỗ ứng với khóa có đang chớp không.
 * @param key  khóa, vd 'tai-khoan:u3'
 * @returns    true trong FLASH_MS sau khi flash([key])
 */
export function useFlashing(key: string): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => flashingKeys.has(key),
  );
}
