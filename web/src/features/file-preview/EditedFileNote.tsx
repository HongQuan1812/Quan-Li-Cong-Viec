/* Dải vàng Tệp đã sửa ở Trình Preview (fvEditNote của bản mẫu, docs 06 mục Mất tệp, tệp đã sửa): "Tệp đã sửa trên máy chủ / trên Google Drive lúc …,
   sau khi thêm. Đoạn trích có thể lệch." · nút Đã kiểm tra cho người sửa được nguồn / tổ hợp chứa tệp (máy chủ quyết định): lưu ngay (docs 09),
   bỏ cảnh báo, báo "Đã bỏ cảnh báo tệp đã sửa.". */
import { FILE_MESSAGES, type SourceFileCopied, type SourceFileDrive } from '@qlcv/shared';
import { useFileCheckState, useMarkFileChecked } from '../../api/files';
import { useToast } from '../../components/Toast';
import { fileStateReason } from '../files/FileRow';
import styles from './FilePreview.module.css';

/** Tệp đang xem, đủ để biết đã sửa không và vì sao. */
interface EditedFile {
  id: string;
  changedAt: string;
  drive?: SourceFileDrive | null;
  copiedFromDrive?: SourceFileCopied | null;
}

/**
 * Dải cảnh báo Tệp đã sửa.
 * @param file       tệp đã sửa (đã lưu ở máy chủ)
 * @param onChecked  bấm Đã kiểm tra xong (Trình Preview ẩn dải, kể cả khi quay lại tệp này ở dải tab của tổ hợp)
 * @returns          dải vàng
 */
export function EditedFileNote({ file, onChecked }: { file: EditedFile; onChecked: () => void }) {
  const toast = useToast();
  const canCheck = useFileCheckState(file.id, true).data?.canCheck ?? false;
  const markChecked = useMarkFileChecked();

  /** Đã kiểm tra: bỏ cảnh báo ở máy chủ, ẩn dải. */
  const check = () =>
    markChecked.mutate(file.id, {
      onSuccess: () => {
        onChecked();
        toast(FILE_MESSAGES.checked);
      },
      onError: (error) => toast(error instanceof Error ? error.message : FILE_MESSAGES.checkFailed, 'error'),
    });

  return (
    <div className={styles.editNote} role="status">
      <span>{fileStateReason({ ...file, missing: false })}</span>
      {canCheck && (
        <button type="button" className={styles.editNoteButton} title={FILE_MESSAGES.checkHint} disabled={markChecked.isPending} onClick={check}>
          Đã kiểm tra
        </button>
      )}
    </div>
  );
}
