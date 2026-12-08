/* Đoạn trích của một việc trong tệp gốc của nguồn, dưới dòng việc ở trang nguồn (taskQuotes của bản mẫu):
   nút "› N đoạn trích" mở / đóng thẻ tệp (loại tệp, tên, số đoạn) với các đoạn trích; bấm một đoạn mở Trình Preview chọn sẵn đoạn đó. */
import { citePlaceText, type Cite, type SourceFile } from '@qlcv/shared';
import { FileTypeLabel } from '../files/FileRow';
import styles from './SourceTaskCites.module.css';

interface SourceTaskCitesProps {
  /** tệp gốc của nguồn */
  file: SourceFile;
  /** đoạn trích của việc trong tệp (có ít nhất một) */
  cites: readonly Cite[];
  /** đang mở */
  open: boolean;
  onToggle: () => void;
  /** bấm một đoạn */
  onOpenCite: (cite: Cite) => void;
}

/**
 * Nút và thẻ đoạn trích của một việc.
 * @param props  xem SourceTaskCitesProps
 * @returns      nút, kèm thẻ khi đang mở
 */
export function SourceTaskCites({ file, cites, open, onToggle, onOpenCite }: SourceTaskCitesProps) {
  return (
    <>
      <button type="button" className={`${styles.toggle} ${open ? styles.open : ''}`} aria-expanded={open} onClick={onToggle}>
        <span className={styles.chevron} aria-hidden="true">
          ›
        </span>
        {cites.length} đoạn trích
      </button>
      {open && (
        <div className={styles.view}>
          <div className={styles.card}>
            <div className={styles.head}>
              <FileTypeLabel name={file.name} />
              <span className={styles.name}>{file.name}</span>
              <span className={styles.count}>{cites.length} đoạn trích</span>
            </div>
            {cites.map((cite) => (
              <button key={cite.id} type="button" className={styles.line} title="Mở đúng chỗ trong tệp" onClick={() => onOpenCite(cite)}>
                <span className={styles.where}>{citePlaceText(cite.place)}</span>
                <span className={styles.text}>“{cite.text}”</span>
                <span className={styles.go} aria-hidden="true">
                  ›
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
