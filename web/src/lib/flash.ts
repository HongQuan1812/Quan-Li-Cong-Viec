/* Chớp sáng rồi tắt (như flash.js của bản mẫu): đánh dấu chỗ vừa đổi / vừa hoàn tác để mắt tìm thấy ngay, không giữ lại.
   Gọi flash(['tai-khoan:u3']) sau khi lưu xong; chỗ hiện dữ liệu đó dùng useFlashing('tai-khoan:u3') để thêm lớp FLASH_CLASS (global.css). */
import { useEffect, type RefObject } from 'react';
import { createKeyStore } from './keyStore';

/** Thời gian chớp (ms), khớp hiệu ứng flashFade / flashCell trong global.css. */
const FLASH_MS = 1600;

/** Lớp CSS chạy hiệu ứng chớp (global.css): khối thường có lớp phủ, dòng bảng tô từng ô. */
export const FLASH_CLASS = 'isFlash';

/** Các khóa đang chớp. */
const flashing = createKeyStore();
/** Khóa có chỗ cần cuộn tới khi chớp (chỗ đầu tiên vẽ ra cuộn rồi xóa), null: không cuộn. */
let scrollKey: string | null = null;

/**
 * Chớp các chỗ ứng với các khóa; hết FLASH_MS thì tắt (tắt theo giờ, không chờ animationend: máy tắt hiệu ứng thì không có sự kiện đó).
 * @param keys    khóa, vd ['tai-khoan:u3']
 * @param scroll  cuộn tới chỗ của khóa đầu tiên (khi vừa chuyển trang), như flashTasks(ids, true) của bản mẫu
 */
export function flash(keys: readonly string[], scroll = false): void {
  if (keys.length === 0) return;
  if (scroll) scrollKey = keys[0] ?? null;
  flashing.add(keys);
  setTimeout(() => {
    if (scrollKey && keys.includes(scrollKey)) scrollKey = null;
    flashing.remove(keys);
  }, FLASH_MS);
}

/**
 * Chỗ ứng với khóa có đang chớp không; có ref và flash(…, true) thì cuộn tới chỗ đó.
 * @param key        khóa, vd 'tai-khoan:u3'
 * @param scrollRef  khối để cuộn tới (không có: chỗ này không cuộn)
 * @returns          true trong FLASH_MS sau khi flash([key])
 */
export function useFlashing(key: string, scrollRef?: RefObject<HTMLElement | null>): boolean {
  const isFlashing = flashing.useHas(key);

  // Cuộn tới chỗ đầu tiên của khóa cần cuộn rồi thôi
  useEffect(() => {
    if (!isFlashing || scrollKey !== key || !scrollRef?.current) return;
    scrollRef.current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    scrollKey = null;
  }, [isFlashing, key, scrollRef]);
  return isFlashing;
}
