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

/**
 * Nhãn Mất tệp (đỏ) hoặc Tệp đã sửa (vàng) của tệp tải lên; bình thường: không có.
 * @param file  tệp
 * @returns     <span> hoặc null
 */
export function FileStateBadge({ file }: { file: Pick<FileRowFile, 'missing' | 'changedAt'> }) {
  if (file.missing) {
    return (
      <span className={styles.lost} title="Không còn tệp trên máy chủ.">
        Mất tệp
      </span>
    );
  }
  if (file.changedAt) {
    return (
      <span className={styles.edited} title={`Tệp đã sửa trên máy chủ lúc ${formatDateTime(file.changedAt)}, sau khi thêm. Đoạn trích có thể lệch.`}>
        Tệp đã sửa
      </span>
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
