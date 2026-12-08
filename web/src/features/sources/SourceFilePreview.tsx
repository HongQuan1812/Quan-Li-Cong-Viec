/* Trình xem tệp gốc của một nguồn (Trình Preview): kèm bảng Đoạn trích của mọi việc mình xem được; transcript nếu là ghi âm
   (người sửa được nguồn thì dán, sửa, xóa; lưu ngay). */
import type { SourceDetail } from '@qlcv/shared';
import { useRemoveTranscript, useSaveTranscript } from '../../api/sources';
import { FilePreview } from '../file-preview/FilePreview';

/**
 * Trình xem tệp gốc.
 * @param source   nguồn; đóng: null
 * @param onClose  đóng trình xem
 * @returns        trình xem (portal) hoặc không gì cả
 */
export function SourceFilePreview({ source, onClose }: { source: SourceDetail | null; onClose: () => void }) {
  const saveTranscript = useSaveTranscript();
  const removeTranscript = useRemoveTranscript();
  return (
    <FilePreview
      file={source && source.file}
      cites={{}}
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
