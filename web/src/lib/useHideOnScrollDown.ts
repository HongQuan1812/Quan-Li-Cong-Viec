/* Thanh dính tự ẩn: cuộn xuống thì trượt lên khuất, cuộn lên (lăn chuột, vuốt) một chút là hiện lại ngay.
   Chỉ ẩn khi thanh đang dính (đã cuộn qua chỗ của nó); còn ở chỗ cũ thì luôn hiện.
   Trượt bằng top (không dùng transform: Chrome giữ thanh ở lớp riêng sau khi trượt, chữ bị mờ tới khi bấm vào); chiều cao thật của thanh
   ghi vào biến CSS --bar-h để CSS đẩy top lên vừa khuất. */
import { useEffect, useRef, useState } from 'react';

/** Cuộn quá bao nhiêu px theo một chiều mới đổi ẩn / hiện (tránh nháy khi tay rung). */
const SCROLL_STEP_PX = 6;

/**
 * Theo dõi chiều cuộn trang để ẩn / hiện thanh dính.
 * @returns  markerRef: gắn vào thẻ rỗng ngay trước thanh (chỗ cũ của thanh, không bị dịch theo thanh) · stickRef: gắn vào thanh (đọc top của position:sticky) · hidden: đang ẩn
 */
export function useHideOnScrollDown<Bar extends HTMLElement>() {
  const markerRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef<Bar>(null);
  const [hidden, setHidden] = useState(false);

  // Chiều cao thật của thanh (đổi khi xuống dòng ở điện thoại)
  useEffect(() => {
    const bar = stickRef.current;
    if (!bar) return;
    const write = () => bar.style.setProperty('--bar-h', `${bar.offsetHeight}px`);
    write();
    const observer = new ResizeObserver(write);
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    // top khi dính của thanh: chỉ đọc lúc thanh đang hiện, không đang trượt (lúc ẩn / đang trượt top là số tạm)
    let restTop = 0;

    // Mỗi khung hình: thanh chưa dính thì hiện; đã dính thì cuộn xuống ẩn, cuộn lên hiện
    const sync = () => {
      const marker = markerRef.current;
      const bar = stickRef.current;
      if (!marker || !bar) return;
      if (bar.dataset.hidden !== 'true' && bar.getAnimations().length === 0) restTop = parseFloat(getComputedStyle(bar).top) || 0;
      const stuck = marker.getBoundingClientRect().top < restTop;
      const delta = window.scrollY - lastY;
      if (!stuck) {
        setHidden(false);
        lastY = window.scrollY;
      } else if (Math.abs(delta) >= SCROLL_STEP_PX) {
        setHidden(delta > 0);
        lastY = window.scrollY;
      }
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Ghi trạng thái lên thanh để lần đọc sau biết top đang là số tạm
  useEffect(() => {
    if (stickRef.current) stickRef.current.dataset.hidden = String(hidden);
  }, [hidden]);

  return { markerRef, stickRef, hidden };
}
