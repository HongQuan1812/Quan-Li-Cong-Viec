/* Trình xem tệp gốc của một nguồn (Trình Preview, docs 06): kèm bảng Đoạn trích của mọi việc mình xem được; transcript nếu là ghi âm, video
   (người sửa được nguồn thì dán, sửa, xóa; lưu ngay). Mọi lối mở tệp gốc đều qua đây: trang nguồn, trang việc (bấm đoạn trích, + Thêm đoạn trích),
   form việc (đoạn trích nháp), dòng việc ở trang nguồn. Transcript đọc từ nguồn (không xem được trang nguồn: không có transcript). */
import type { SourceFile } from '@qlcv/shared';
import { useRemoveTranscript, useSaveTranscript, useSource } from '../../api/sources';
import { FilePreview } from '../file-preview/FilePreview';
import type { CitePreviewOptions } from '../file-preview/useCitePreview';

/** Mở tệp gốc nào, mở thế nào. */
export interface SourcePreviewTarget {
  /** id nguồn (đọc transcript) */
  sourceId: string;
  file: SourceFile;
  /** giới hạn nhóm, đoạn chọn sẵn, mở sẵn chế độ Thêm, đoạn trích nháp */
  cites: CitePreviewOptions;
}

/**
 * Trình xem tệp gốc.
 * @param target   tệp đang mở; đóng: null
 * @param onClose  đóng trình xem
 * @returns        trình xem (portal) hoặc không gì cả
 */
export function SourceFilePreview({ target, onClose }: { target: SourcePreviewTarget | null; onClose: () => void }) {
  const source = useSource(target?.sourceId ?? '', !!target).data;
  const saveTranscript = useSaveTranscript();
  const removeTranscript = useRemoveTranscript();
  return (
    <FilePreview
      file={target && target.file}
      cites={target?.cites}
      transcript={
        source
          ? {
              text: source.transcript,
              canEdit: source.canEdit,
              save: (transcript) => saveTranscript.mutateAsync({ sourceId: source.id, transcript }),
              remove: () => removeTranscript.mutateAsync(source.id),
            }
          : undefined
      }
      onClose={onClose}
    />
  );
}
