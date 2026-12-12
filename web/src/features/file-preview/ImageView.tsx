/* Xem ảnh (.jpg, .jpeg, .png): hiện trực tiếp; đoạn trích là khung theo % của ảnh (Trình Preview).
   Cỡ xem (nút − 100% +): bề ngang vừa khung (không quá cỡ thật) nhân với biến CSS --zoom của khung.
   Chế độ Thêm: kéo khung trên ảnh; chữ trong khung chưa đọc được (AI đọc chữ: bước 11), người dùng gõ ở bước 2. */
import { useState, type PointerEvent as ReactPointerEvent } from 'react';
import { type CiteHits, hitStyle } from './citeHits';
import type { PickProps } from './citePick';
import { useObjectUrl } from './useObjectUrl';
import styles from './FilePreview.module.css';

/** Khung nhỏ hơn mức này (% mỗi chiều) thì coi như bấm nhầm, bỏ chọn. */
const MIN_BOX_PERCENT = 2;

/** Khung [x, y, rộng, cao] theo % của ảnh. */
type Box = [number, number, number, number];

/**
 * @param blob      nội dung ảnh
 * @param fileName  tên tệp, làm chữ thay thế cho ảnh
 * @param citeHits  đoạn trích khoanh trên ảnh; không có: không khoanh
 * @param pick      chế độ Thêm: kéo khung để chọn; không có: không chọn
 * @returns         ảnh kèm các khung
 */
export function ImageView({ blob, fileName, citeHits, pick }: { blob: Blob; fileName: string; citeHits?: CiteHits; pick?: PickProps }) {
  const imageUrl = useObjectUrl(blob);
  // Khung đang kéo; không kéo: null (khung đã chọn lấy từ pick.picked)
  const [draggingBox, setDraggingBox] = useState<Box | null>(null);
  // Bề ngang thật của ảnh (tải xong mới biết), để tính cỡ vừa khung
  const [naturalWidth, setNaturalWidth] = useState(0);

  /**
   * Nhấn trên ảnh: kéo tới đâu khung theo tới đó; thả ra thì báo khung đã chọn.
   * @param event  sự kiện con trỏ
   */
  const startBox = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pick || event.button !== 0) return;
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const percentAt = (clientX: number, clientY: number) => [
      Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)),
      Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100)),
    ];
    const [startX, startY] = percentAt(event.clientX, event.clientY) as [number, number];
    const round = (percent: number) => Math.round(percent * 2) / 2;
    let box: Box | null = null;

    const move = (moveEvent: PointerEvent) => {
      const [x, y] = percentAt(moveEvent.clientX, moveEvent.clientY) as [number, number];
      const left = round(Math.min(startX, x));
      const top = round(Math.min(startY, y));
      box = [left, top, Math.min(round(Math.abs(x - startX)), 100 - left), Math.min(round(Math.abs(y - startY)), 100 - top)];
      setDraggingBox(box);
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      setDraggingBox(null);
      if (!box || box[2] < MIN_BOX_PERCENT || box[3] < MIN_BOX_PERCENT) return pick.onPick(null);
      pick.onPick({ place: { box }, text: '' });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  if (!imageUrl) return null;
  const pickedBox = draggingBox ?? (pick?.picked && 'box' in pick.picked ? pick.picked.box : null);
  return (
    <div
      className={styles.imageFrame}
      style={naturalWidth ? { width: `calc(min(${naturalWidth}px, 100%) * var(--zoom, 1))`, maxWidth: 'none' } : undefined}
      onPointerDown={pick ? startBox : undefined}
    >
      <img src={imageUrl} alt={fileName} draggable={false} onLoad={(event) => setNaturalWidth(event.currentTarget.naturalWidth)} />
      {citeHits?.hits.flatMap((hit) => {
        if (!('box' in hit.place)) return [];
        const [left, top, width, height] = hit.place.box;
        return [
          <div
            key={hit.id}
            data-cite-id={hit.id}
            className={`${styles.hit} ${hit.id === citeHits.currentId ? styles.hitCurrent : ''}`}
            style={{ ...hitStyle(hit), left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}
          />,
        ];
      })}
      {pickedBox && (
        <div className={styles.pickBox} style={{ left: `${pickedBox[0]}%`, top: `${pickedBox[1]}%`, width: `${pickedBox[2]}%`, height: `${pickedBox[3]}%` }} />
      )}
    </div>
  );
}
