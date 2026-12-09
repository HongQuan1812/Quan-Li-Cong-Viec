/* Tệp của trường kiểu Tệp, bấm để mở trình xem tệp (docs 08, mục Trường kiểu Tệp):
   InfoFileRow: dòng tệp (nhãn đuôi, tên, cỡ, nút gỡ nếu có) ở ô chọn tệp, hộp xem thông tin thành viên;
   InfoFileName: chỉ tên tệp như chữ của giá trị, ở dòng giá trị của trang Tôi. */
import { useState } from 'react';
import type { SourceFile } from '@qlcv/shared';
import { FileList, FileRow } from '../files/FileRow';
import { FilePreview } from '../file-preview/FilePreview';
import styles from './InfoFileView.module.css';

/**
 * Dòng tệp, bấm tên để xem.
 * @param file      tệp
 * @param onRemove  bấm gỡ (ô chọn tệp); không có thì không có nút
 * @returns         danh sách một dòng, trình xem tệp
 */
export function InfoFileRow({ file, onRemove }: { file: SourceFile; onRemove?: () => void }) {
  const [previewing, setPreviewing] = useState(false);
  return (
    <>
      <FileList label="Tệp">
        <FileRow file={file} onOpen={() => setPreviewing(true)} onRemove={onRemove} />
      </FileList>
      <FilePreview file={previewing ? file : null} onClose={() => setPreviewing(false)} />
    </>
  );
}

/**
 * Tên tệp như chữ của giá trị, bấm để xem.
 * @param file  tệp
 * @returns     nút tên tệp, trình xem tệp
 */
export function InfoFileName({ file }: { file: SourceFile }) {
  const [previewing, setPreviewing] = useState(false);
  return (
    <>
      <button type="button" className={styles.name} title={`Xem trước ${file.name}`} onClick={() => setPreviewing(true)}>
        {file.name}
      </button>
      <FilePreview file={previewing ? file : null} onClose={() => setPreviewing(false)} />
    </>
  );
}
