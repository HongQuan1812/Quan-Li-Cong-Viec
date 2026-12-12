/* Nút phóng to / thu nhỏ ở thanh trên Trình Preview, ngay cạnh tên tệp (docs 06): − 100% +.
   Mỗi lần ZOOM_STEP, từ ZOOM_MIN đến ZOOM_MAX; bấm số % thì về vừa khung (1). */
import styles from './FilePreview.module.css';

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 3;
const ZOOM_STEP = 0.25;

/**
 * @param zoom      cỡ đang xem (1 = vừa khung)
 * @param onChange  đổi cỡ
 * @returns         nhóm nút − % +
 */
export function ZoomButtons({ zoom, onChange }: { zoom: number; onChange: (zoom: number) => void }) {
  const step = (direction: 1 | -1) => onChange(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom + direction * ZOOM_STEP)));
  return (
    <span className={styles.zoom} role="group" aria-label="Cỡ xem">
      <button type="button" className={styles.zoomButton} aria-label="Thu nhỏ" title="Thu nhỏ" disabled={zoom <= ZOOM_MIN} onClick={() => step(-1)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M5 12h14" />
        </svg>
      </button>
      <button type="button" className={styles.zoomValue} title="Về vừa khung" disabled={zoom === 1} onClick={() => onChange(1)}>
        {Math.round(zoom * 100)}%
      </button>
      <button type="button" className={styles.zoomButton} aria-label="Phóng to" title="Phóng to" disabled={zoom >= ZOOM_MAX} onClick={() => step(1)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M5 12h14M12 5v14" />
        </svg>
      </button>
    </span>
  );
}
