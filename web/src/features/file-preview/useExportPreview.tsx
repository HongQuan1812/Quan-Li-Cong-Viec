/* Xuất Excel rồi xem trước trong trình xem tệp (bản mẫu: xuất xong mở trình xem, nút Tải về lấy đúng file vừa tạo).
   Dùng ở thẻ Thành viên: Danh sách thành viên, Công việc theo thành viên. */
import { useState } from 'react';
import type { DownloadedFile } from '../../api/client';
import { useToast } from '../../components/Toast';
import { FilePreview, type PreviewFile } from './FilePreview';

/** Ghi chú sau cỡ tệp khi xem file vừa xuất (như bản mẫu). */
const EXPORT_PREVIEW_NOTE = 'Xem trước gần đúng, chỉ hiện chữ trong ô';

/**
 * Xuất file rồi mở trình xem.
 * @param fallbackError  câu báo khi lỗi không có câu của máy chủ
 * @returns              exporting: đang xuất · exportFile(tải file): xuất rồi mở trình xem · preview: trình xem (đặt trong khung)
 */
export function useExportPreview(fallbackError: string) {
  const toast = useToast();
  const [exporting, setExporting] = useState(false);
  const [file, setFile] = useState<PreviewFile | null>(null);

  /**
   * Xuất: tải file từ máy chủ rồi mở trình xem; lỗi thì báo.
   * @param fetchExport  gọi API xuất
   */
  async function exportFile(fetchExport: () => Promise<DownloadedFile>) {
    setExporting(true);
    try {
      const { content, fileName } = await fetchExport();
      setFile({ name: fileName, size: content.size, content, note: EXPORT_PREVIEW_NOTE });
    } catch (error) {
      toast(error instanceof Error ? error.message : fallbackError, 'error');
    } finally {
      setExporting(false);
    }
  }

  return { exporting, exportFile, preview: <FilePreview file={file} onClose={() => setFile(null)} /> };
}
