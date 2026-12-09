/* Hook gọi API tệp (files.ts của Cổng xử lí đơn): nội dung tệp đã lưu ở máy chủ, để xem trong trình xem, tải về; tải lên tệp của trường kiểu Tệp. */
import { useMutation, useQuery } from '@tanstack/react-query';
import { ENDPOINTS, type SourceFile } from '@qlcv/shared';
import { apiFetch, fetchFile } from './client';

/**
 * Nội dung một tệp để xem: tệp đã lưu (đọc qua máy chủ, kể cả tệp trên Drive), hoặc tệp vừa chọn trên Drive ở form. Chỉ tải khi trình xem đang mở.
 * @param path     đường dẫn API nội dung (fileContentPath, driveFilePath)
 * @param enabled  true: tải (trình xem đang mở)
 * @returns        kết quả useQuery; data = nội dung tệp (Blob)
 */
export function useFileContent(path: string, enabled: boolean) {
  return useQuery({
    queryKey: ['files', 'content', path] as const,
    queryFn: async () => (await fetchFile(path)).content,
    enabled,
    gcTime: 0, // không giữ nội dung tệp (có thể lớn) sau khi đóng trình xem
  });
}

/** Tải lên một tệp cho trường kiểu Tệp (trang Tôi, điền thông tin cho nhóm); lưu giá trị / câu trả lời thì gửi id tệp. */
export const useUploadInfoFile = () =>
  useMutation({
    mutationFn: (file: File) => {
      const body = new FormData();
      body.append('file', file);
      return apiFetch<SourceFile>(ENDPOINTS.files.infoUpload, { method: 'POST', body });
    },
  });
