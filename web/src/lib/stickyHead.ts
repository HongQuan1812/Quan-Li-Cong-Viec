/* Đầu trang dính (detail-head.js của bản mẫu): ghi lên <html> hai dấu để CSS đổi đầu trang.
   - data-scrolled: đã cuộn xuống (đầu trang đang dính); quá 120px thì bật, về gần đầu trang (dưới 8px) mới tắt, khoảng giữa giữ nguyên để đầu trang không nháy khi đổi chiều cao
   - data-headmin: người dùng chọn thu gọn đầu trang; chọn một lần áp cho mọi trang có đầu trang dính, nhớ trên trình duyệt */
import { useEffect, useState } from 'react';

/** Khóa trong localStorage. */
const HEAD_MIN_STORAGE_KEY = 'qlcv.headMin';

/**
 * Đọc lựa chọn thu gọn đã lưu.
 * @returns  true nếu đã chọn thu gọn; không đọc được localStorage thì false
 */
function readHeadMin(): boolean {
  try {
    return localStorage.getItem(HEAD_MIN_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Đầu trang dính: theo dõi cuộn trang (khi trang có đầu trang dính đang mở) và lựa chọn thu gọn.
 * @returns        minimized: đang chọn thu gọn · toggleMinimized: bấm nút thu gọn / mở rộng
 */
export function useStickyHead() {
  const [minimized, setMinimized] = useState(readHeadMin);

  // Lựa chọn thu gọn ghi lên <html>
  useEffect(() => {
    document.documentElement.toggleAttribute('data-headmin', minimized);
  }, [minimized]);

  // Cuộn trang: bật / tắt data-scrolled; rời trang thì bỏ
  useEffect(() => {
    const root = document.documentElement;
    let frame = 0;
    const sync = () => {
      const scrolled = root.hasAttribute('data-scrolled') ? window.scrollY > 8 : window.scrollY > 120;
      root.toggleAttribute('data-scrolled', scrolled);
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
      root.removeAttribute('data-scrolled');
    };
  }, []);

  return {
    minimized,
    toggleMinimized: () => {
      const next = !minimized;
      setMinimized(next);
      try {
        localStorage.setItem(HEAD_MIN_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // trình duyệt chặn localStorage: vẫn thu gọn trong lần mở này
      }
    },
  };
}
