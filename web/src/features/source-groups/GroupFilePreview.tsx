/* Trình Preview của tổ hợp (docs 06): các tệp là tệp gốc của mọi nguồn trong tổ hợp rồi tệp riêng (nguồn ảo gf:<tổ hợp>:<tệp> của bản mẫu);
   bảng Đoạn trích gom đoạn trích của mọi tệp đó, dải tab tệp kèm số đoạn trích khi tổ hợp có từ 2 tệp; bấm tab hoặc chọn đoạn ở tệp khác thì chuyển sang tệp đó.
   Tổ hợp do chỗ mở đưa vào (tổ hợp đang xem, tổ hợp của việc), không theo đường dẫn. Việc nhận đoạn trích mới tính theo tệp đang xem (máy chủ quyết định):
   tệp riêng chỉ việc thuộc tổ hợp. Mở từ trang tổ hợp, trang việc, form việc (đoạn trích nháp ghi vào tệp đang xem). */
import { useState } from 'react';
import type { SourceFile, TaskSource } from '@qlcv/shared';
import { FilePreview } from '../file-preview/FilePreview';
import type { CitePreviewOptions } from '../file-preview/useCitePreview';

/** Mở tổ hợp nào ở tệp nào, mở thế nào. */
export interface GroupPreviewTarget {
  /** tổ hợp */
  groupId: string;
  /** các tệp của tổ hợp, theo thứ tự (groupPreviewFiles) */
  files: readonly SourceFile[];
  /** tệp mở trước */
  fileId: string;
  /** giới hạn nhóm, đoạn chọn sẵn, mở sẵn chế độ Thêm, đoạn trích nháp */
  cites: CitePreviewOptions;
}

/**
 * Các tệp của tổ hợp ở Trình Preview: tệp gốc của mọi nguồn (theo thứ tự nguồn), rồi tệp riêng.
 * @param sources  nguồn của tổ hợp
 * @param files    tệp riêng
 * @returns        các tệp
 */
export const groupPreviewFiles = (sources: readonly Pick<TaskSource, 'file'>[], files: readonly SourceFile[]): SourceFile[] => [...sources.map((source) => source.file), ...files];

/**
 * Trình Preview của tổ hợp.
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
        groupId: target.groupId,
        selectedCiteId: opened.citeId ?? undefined,
        draft: draft && { ...draft, fileId: opened.fileId },
        onOpenFile: (fileId, citeId) => setOpened({ fileId, citeId }),
      }}
      onClose={onClose}
    />
  );
}
