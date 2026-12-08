/* Xem ảnh (.jpg, .jpeg, .png): hiện trực tiếp; đoạn trích là khung theo % của ảnh (Trình Preview). */
import { type CiteHits, hitStyle } from './citeHits';
import { useObjectUrl } from './useObjectUrl';
import styles from './FilePreview.module.css';

/**
 * @param blob      nội dung ảnh
 * @param fileName  tên tệp, làm chữ thay thế cho ảnh
 * @param citeHits  đoạn trích khoanh trên ảnh; không có: không khoanh
 * @returns         ảnh kèm các khung
 */
export function ImageView({ blob, fileName, citeHits }: { blob: Blob; fileName: string; citeHits?: CiteHits }) {
  const imageUrl = useObjectUrl(blob);
  if (!imageUrl) return null;
  return (
    <div className={styles.imageFrame}>
      <img src={imageUrl} alt={fileName} />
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
    </div>
  );
}
