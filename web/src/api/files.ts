/* Hook gọi API tệp (files.ts của Cổng xử lí đơn): nội dung tệp đã lưu ở máy chủ, để xem trong trình xem, tải về; Đã kiểm tra tệp đã sửa.
   Tệp mới gửi cùng thứ chứa nó lúc bấm lưu (multipartBody), không có lệnh tải lên riêng. */
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { fileCheckPath, type FileCheckState, type SourceFile } from '@qlcv/shared';
import { apiFetch, fetchFile } from './client';
import { SOURCES_KEY } from './sources';
import { TASKS_KEY } from './tasks';

/**
 * Nội dung một tệp để xem: tệp đã lưu (đọc qua máy chủ, kể cả tệp trên Drive), hoặc tệp vừa chọn trên Drive ở form. Chỉ tải khi trình xem đang mở.
 * @param path     đường dẫn API nội dung (fileContentPath, driveFilePath)
 * @param enabled  true: tải (trình xem đang mở)
 * @returns        kết quả useQuery; data = nội dung tệp (Blob)
 */
export function useFileContent(path: string, enabled: boolean) {
  return useQuery(fileContentQuery(path, enabled));
}

/**
 * Tải sẵn nội dung các tệp sắp xem (vd các trang tệp kề bên ở trình xem nhiều tệp), để chuyển sang là hiện ngay, không nhảy.
 * Giữ trong lúc còn gọi hook này; không gọi nữa thì bỏ như useFileContent.
 * @param paths  đường dẫn API nội dung các tệp
 */
export function usePrefetchFileContents(paths: string[]) {
  useQueries({ queries: paths.map((path) => fileContentQuery(path, true)) });
}

/**
 * Cấu hình tải nội dung một tệp, dùng chung cho useFileContent, usePrefetchFileContents (cùng khóa nên tải sẵn rồi thì không tải lại).
 * @param path     đường dẫn API nội dung
 * @param enabled  true: tải
 * @returns        tham số cho useQuery
 */
function fileContentQuery(path: string, enabled: boolean) {
  return {
    queryKey: ['files', 'content', path] as const,
    queryFn: async () => (await fetchFile(path)).content,
    enabled,
    gcTime: 0, // không giữ nội dung tệp (có thể lớn) sau khi đóng trình xem
  };
}

/**
 * Bấm được Đã kiểm tra tệp đã sửa không (sửa được nguồn / tổ hợp chứa tệp). Chỉ hỏi khi trình xem mở một tệp đã sửa.
 * @param fileId   id tệp
 * @param enabled  true: hỏi
 * @returns        kết quả useQuery; data = { canCheck }
 */
export function useFileCheckState(fileId: string, enabled: boolean) {
  return useQuery({ queryKey: ['files', 'check', fileId] as const, queryFn: () => apiFetch<FileCheckState>(fileCheckPath(fileId)), enabled });
}

/** Đã kiểm tra tệp đã sửa: bỏ cảnh báo (lưu ngay); xong thì tải lại nguồn, tổ hợp, việc để nhãn Tệp đã sửa mất ở mọi chỗ. */
export function useMarkFileChecked() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fileId: string) => apiFetch<SourceFile>(fileCheckPath(fileId), { method: 'PUT' }),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: SOURCES_KEY }), queryClient.invalidateQueries({ queryKey: TASKS_KEY })]),
  });
}
