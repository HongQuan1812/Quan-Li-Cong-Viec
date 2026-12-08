/* Đoạn trích dưới nguồn (mục Nguồn ở trang việc; srcQuotes của bản mẫu): mỗi đoạn là nút mở Trình Preview đúng chỗ, × xóa khi sửa được đoạn trích.
   Nút + Thêm đoạn trích (trang việc, form việc): Mất tệp thì khóa, lí do ở title. */
import { CITE_MESSAGES, citePlaceText, type Cite } from '@qlcv/shared';
import { CloseIcon } from '../../components/CloseIcon';
import styles from './SourceCites.module.css';

/**
 * Các đoạn trích của việc trong một tệp.
 * @param cites     đoạn trích
 * @param onOpen    bấm một đoạn: mở Trình Preview chọn sẵn đoạn đó
 * @param onRemove  bấm ×; không sửa được đoạn trích: bỏ trống (không có ×)
 * @returns         danh sách, hoặc null khi không có đoạn nào
 */
export function SourceCiteList({ cites, onOpen, onRemove }: { cites: readonly Cite[]; onOpen: (cite: Cite) => void; onRemove?: (cite: Cite) => void }) {
  if (!cites.length) return null;
  return (
    <div className={styles.quotes}>
      {cites.map((cite) => {
        const button = (
          <button key={cite.id} type="button" className={styles.cite} title="Mở đúng chỗ trong tệp" onClick={() => onOpen(cite)}>
            <span className={styles.where}>{citePlaceText(cite.place)}</span>
            <span className={styles.quote}>“{cite.text}”</span>
          </button>
        );
        return onRemove ? (
          <div key={cite.id} className={styles.row}>
            {button}
            <button type="button" className={styles.remove} aria-label="Xóa đoạn trích" title="Xóa đoạn trích" onClick={() => onRemove(cite)}>
              <CloseIcon size={16} strokeWidth={1.8} />
            </button>
          </div>
        ) : (
          button
        );
      })}
    </div>
  );
}

/**
 * Nút + Thêm đoạn trích.
 * @param missing    tệp gốc đã mất: khóa
 * @param label      tên cho trình đọc màn hình, vd "Thêm đoạn trích từ <nguồn>"
 * @param className  lớp thêm (chỗ đặt nút)
 * @param onClick    mở Trình Preview ở chế độ Thêm
 * @returns          <button>
 */
export function AddCiteButton({ missing, label, className = '', onClick }: { missing: boolean; label?: string; className?: string; onClick: () => void }) {
  return (
    <button type="button" className={`${styles.add} ${className}`} aria-label={label} disabled={missing} title={missing ? CITE_MESSAGES.fileLost : undefined} onClick={onClick}>
      + Thêm đoạn trích
    </button>
  );
}

/**
 * Số đoạn trích dưới nút + Thêm đoạn trích (ô Nguồn của form việc).
 * @param count  số đoạn trích nháp trong tệp
 * @returns      chữ "N đoạn trích", hoặc null khi chưa có
 */
export function CiteCount({ count }: { count: number }) {
  return count ? <span className={styles.count}>{count} đoạn trích</span> : null;
}
