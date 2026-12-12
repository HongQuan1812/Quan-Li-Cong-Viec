/* Khung [x, y, rộng, cao] theo % trên hình (docs 06): kéo khung để chọn ở chế độ Thêm, vẽ khung của đoạn trích.
   Dùng chung cho ảnh và khung hình của video; phần tử chứa phải position: relative và vừa khít hình. */
import { useState, type PointerEvent as ReactPointerEvent } from 'react';
import { hitStyle, type CiteHit } from './citeHits';
import styles from './FilePreview.module.css';

/** Khung nhỏ hơn mức này (% mỗi chiều) thì coi như bấm nhầm, bỏ chọn. */
const MIN_BOX_PERCENT = 2;

/** Khung [x, y, rộng, cao] theo % của hình. */
export type Box = [number, number, number, number];

/**
 * Kéo khung trên hình.
 * @param onBox  thả ra thì báo khung vừa kéo; bấm mà không kéo: null
 * @returns      khung đang kéo (không kéo: null), hàm gắn vào onPointerDown của phần tử chứa hình
 */
export function useBoxDrag(onBox: (box: Box | null) => void) {
  const [draggingBox, setDraggingBox] = useState<Box | null>(null);

  /**
   * Nhấn trên hình: kéo tới đâu khung theo tới đó; thả ra thì báo khung đã chọn.
   * @param event  sự kiện con trỏ
   */
  const startBox = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    // Bỏ chữ đang bôi ở lời thoại (video): còn bôi thì thả chuột ra lại thành chọn chữ đó, mất khung vừa kéo
    window.getSelection()?.removeAllRanges();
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
      onBox(box && box[2] >= MIN_BOX_PERCENT && box[3] >= MIN_BOX_PERCENT ? box : null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  return { draggingBox, startBox };
}

/** Vị trí, cỡ của một khung (style của phần tử). */
const boxStyle = ([left, top, width, height]: Box) => ({
  left: `${left}%`,
  top: `${top}%`,
  width: `${width}%`,
  height: `${height}%`,
});

/**
 * Các khung vẽ trên hình: khung của đoạn trích (màu theo việc), khung đang chọn (viền đứt).
 * @param hits       đoạn trích cần vẽ (đoạn không có khung thì bỏ qua)
 * @param currentId  đoạn đang chọn; chưa chọn: null
 * @param pickedBox  khung đang kéo / đã chọn ở chế độ Thêm; không có: null
 * @returns          các phần tử khung
 */
export function BoxMarks({ hits, currentId, pickedBox }: { hits: readonly CiteHit[]; currentId: string | null; pickedBox: Box | null }) {
  return (
    <>
      {hits.map(
        (hit) =>
          'box' in hit.place && (
            <div
              key={hit.id}
              data-cite-id={hit.id}
              className={`${styles.hit} ${styles.boxHit} ${hit.id === currentId ? styles.hitCurrent : ''}`}
              style={{ ...hitStyle(hit), ...boxStyle(hit.place.box) }}
            />
          ),
      )}
      {pickedBox && <div className={styles.pickBox} style={boxStyle(pickedBox)} />}
    </>
  );
}
