/* Trình Preview tệp riêng của tổ hợp (nguồn ảo gf:<tổ hợp>:<tệp> của bản mẫu; docs 06): bảng Đoạn trích gom đoạn trích của mọi tệp riêng,
   dải tab tệp riêng kèm số đoạn trích khi tổ hợp có nhiều tệp; bấm tab hoặc chọn đoạn ở tệp khác thì chuyển sang tệp đó.
   Chỉ việc thuộc tổ hợp nhận đoạn trích mới (máy chủ quyết định). Mở từ trang tổ hợp, trang việc, form việc (đoạn trích nháp ghi vào tệp đang xem). */
import { useState } from 'react';
import type { SourceFile } from '@qlcv/shared';
import { FilePreview } from '../file-preview/FilePreview';
import type { CitePreviewOptions } from '../file-preview/useCitePreview';

/** Mở tệp riêng nào, mở thế nào. */
export interface GroupPreviewTarget {
  /** mọi tệp riêng của tổ hợp, theo thứ tự (dải tab) */
  files: readonly SourceFile[];
  /** tệp mở trước */
  fileId: string;
  /** giới hạn nhóm, đoạn chọn sẵn, mở sẵn chế độ Thêm, đoạn trích nháp */
  cites: CitePreviewOptions;
}

/**
 * Trình Preview tệp riêng của tổ hợp.
 * @param target   tệp đang mở; đóng: null
 * @param onClose  đóng trình xem
 * @returns        trình xem (portal) hoặc không gì cả
 */
export function GroupFilePreview({ target, onClose }: { target: GroupPreviewTarget | null; onClose: () => void }) {
  return target ? <OpenGroupFilePreview key={`${target.fileId}:${target.cites.selectedCiteId ?? ''}`} target={target} onClose={onClose} /> : null;
}

/**
 * Trình Preview đang mở: nhớ tệp đang xem, đoạn chọn sẵn khi chuyển tệp.
 * @param target   tệp mở trước
 * @param onClose  đóng trình xem
 * @returns        trình xem
 */
function OpenGroupFilePreview({ target, onClose }: { target: GroupPreviewTarget; onClose: () => void }) {
  const [opened, setOpened] = useState({ fileId: target.fileId, citeId: target.cites.selectedCiteId ?? null });
  const file = target.files.find((one) => one.id === opened.fileId) ?? null;
  const { draft } = target.cites;
  return (
    <FilePreview
      file={file}
      cites={{
        ...target.cites,
        selectedCiteId: opened.citeId ?? undefined,
        draft: draft && { ...draft, fileId: opened.fileId },
        onOpenFile: (fileId, citeId) => setOpened({ fileId, citeId }),
      }}
      onClose={onClose}
    />
  );
}
