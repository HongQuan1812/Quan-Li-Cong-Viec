/* Xem ảnh (.jpg, .jpeg, .png): hiện trực tiếp; đoạn trích là khung theo % của ảnh (Trình Preview).
   Cỡ xem (nút − 100% +): bề ngang vừa khung (không quá cỡ thật) nhân với biến CSS --zoom của khung.
   Chế độ Thêm: kéo khung trên ảnh; chữ trong khung chưa đọc được (AI đọc chữ: bước 11), người dùng gõ ở bước 2. */
import { useState } from 'react';
import { BoxMarks, useBoxDrag } from './boxPick';
import type { CiteHits } from './citeHits';
import type { PickProps } from './citePick';
import { useObjectUrl } from './useObjectUrl';
import styles from './FilePreview.module.css';

/**
 * @param blob      nội dung ảnh
 * @param fileName  tên tệp, làm chữ thay thế cho ảnh
 * @param citeHits  đoạn trích khoanh trên ảnh; không có: không khoanh
 * @param pick      chế độ Thêm: kéo khung để chọn; không có: không chọn
 * @returns         ảnh kèm các khung
 */
export function ImageView({ blob, fileName, citeHits, pick }: { blob: Blob; fileName: string; citeHits?: CiteHits; pick?: PickProps }) {
  const imageUrl = useObjectUrl(blob);
  const { draggingBox, startBox } = useBoxDrag((box) => pick?.onPick(box && { place: { box }, text: '' }));
  // Bề ngang thật của ảnh (tải xong mới biết), để tính cỡ vừa khung
  const [naturalWidth, setNaturalWidth] = useState(0);

  if (!imageUrl) return null;
  return (
    <div
      className={styles.imageFrame}
      style={naturalWidth ? { width: `calc(min(${naturalWidth}px, 100%) * var(--zoom, 1))`, maxWidth: 'none' } : undefined}
      onPointerDown={pick ? startBox : undefined}
    >
      <img src={imageUrl} alt={fileName} draggable={false} onLoad={(event) => setNaturalWidth(event.currentTarget.naturalWidth)} />
      <BoxMarks
        hits={citeHits?.hits ?? []}
        currentId={citeHits?.currentId ?? null}
        pickedBox={draggingBox ?? (pick?.picked && 'box' in pick.picked ? pick.picked.box : null)}
      />
    </div>
  );
}
