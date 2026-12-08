/* Hook gọi API tệp (files.ts của Cổng xử lí đơn): nội dung tệp đã lưu ở máy chủ, để xem trong trình xem, tải về. */
import { useQuery } from '@tanstack/react-query';
import { fileContentPath } from '@qlcv/shared';
import { fetchFile } from './client';

/**
 * Nội dung một tệp đã lưu ở máy chủ. Chỉ tải khi trình xem đang mở.
 * @param fileId   id tệp ở máy chủ
 * @param enabled  true: tải (trình xem đang mở)
 * @returns        kết quả useQuery; data = nội dung tệp (Blob)
 */
export function useFileContent(fileId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['files', 'content', fileId] as const,
    queryFn: async () => (await fetchFile(fileContentPath(fileId))).content,
    enabled,
    gcTime: 0, // không giữ nội dung tệp (có thể lớn) sau khi đóng trình xem
  });
}
