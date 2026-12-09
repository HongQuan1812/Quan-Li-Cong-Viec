/* Dòng tệp (fileRow của bản mẫu): nhãn đuôi tệp, tên (bấm để mở trình xem tệp), cỡ, nhãn Mất tệp / Tệp đã sửa, nút gỡ (form).
   Dùng ở trang nguồn (mục Tệp gốc) và form Thêm / sửa nguồn. */
import type { ReactNode } from 'react';
import { fileExtLabel, formatDateTime, formatFileSize } from '@qlcv/shared';
import { CloseIcon } from '../../components/CloseIcon';
import styles from './FileRow.module.css';

/** Một tệp để hiện. */
export interface FileRowFile {
  name: string;
  size: number;
  missing?: boolean;
  changedAt?: string | null;
}

/**
 * Danh sách tệp.
 * @param label     tên danh sách cho trình đọc màn hình
 * @param children  các FileRow
 * @returns         <ul>
 */
export function FileList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul className={styles.list} aria-label={label}>
      {children}
    </ul>
  );
}

/** Lí do khi di chuột lên nhãn Mất tệp / Tệp đã sửa của một tệp tải lên. */
const LOST_REASON = 'Không còn tệp trên máy chủ.';
const editedReason = (changedAt: string) => `Tệp đã sửa trên máy chủ lúc ${formatDateTime(changedAt)}, sau khi thêm. Đoạn trích có thể lệch.`;

/**
 * Nhãn tình trạng tệp: Mất tệp đỏ, Tệp đã sửa vàng (lostBadge, editedBadge của bản mẫu).
 * @param kind      mất / đã sửa
 * @param children  chữ, vd "Mất tệp", "Mất 1 tệp riêng, 2 nguồn mất tệp"
 * @param title     lí do khi di chuột
 * @returns         <span>
 */
export function FileStateLabel({ kind, children, title }: { kind: 'lost' | 'edited'; children: ReactNode; title: string }) {
  return (
    <span className={styles[kind]} title={title}>
      {children}
    </span>
  );
}

/**
 * Lí do khi di chuột lên nhãn của một tệp.
 * @param file  tệp mất / đã sửa
 * @returns     câu lí do
 */
export function fileStateReason(file: Pick<FileRowFile, 'missing' | 'changedAt'>): string {
  return file.missing || !file.changedAt ? LOST_REASON : editedReason(file.changedAt);
}

/**
 * Nhãn Mất tệp (đỏ) hoặc Tệp đã sửa (vàng) của tệp tải lên; bình thường: không có.
 * @param file  tệp
 * @returns     <span> hoặc null
 */
export function FileStateBadge({ file }: { file: Pick<FileRowFile, 'missing' | 'changedAt'> }) {
  if (file.missing) {
    return (
      <FileStateLabel kind="lost" title={LOST_REASON}>
        Mất tệp
      </FileStateLabel>
    );
  }
  if (file.changedAt) {
    return (
      <FileStateLabel kind="edited" title={editedReason(file.changedAt)}>
        Tệp đã sửa
      </FileStateLabel>
    );
  }
  return null;
}

/**
 * Một dòng tệp.
 * @param file      tệp
 * @param onOpen    bấm tên tệp: mở trình xem
 * @param onRemove  bấm gỡ (form); không có thì không có nút
 * @returns         <li>
 */
export function FileRow({ file, onOpen, onRemove }: { file: FileRowFile; onOpen: () => void; onRemove?: () => void }) {
  return (
    <li className={styles.row}>
      <FileTypeLabel name={file.name} />
      <button type="button" className={styles.name} title={`Xem trước ${file.name}`} aria-label={`Xem trước tệp ${file.name}`} onClick={onOpen}>
        {file.name}
      </button>
      <span className={styles.size}>{formatFileSize(file.size)}</span>
      <FileStateBadge file={file} />
      {onRemove && (
        <button type="button" className={styles.remove} aria-label={`Gỡ tệp ${file.name}`} title="Gỡ tệp" onClick={onRemove}>
          <CloseIcon size={18} strokeWidth={1.8} />
        </button>
      )}
    </li>
  );
}

/**
 * Nhãn loại tệp (PDF, DOCX, XLSX…).
 * @param name  tên tệp
 * @returns     <span>
 */
export function FileTypeLabel({ name }: { name: string }) {
  return <span className={styles.type}>{fileExtLabel(name)}</span>;
}
