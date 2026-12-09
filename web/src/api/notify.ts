/* Hook gọi API cấu hình thông báo của mình (docs 12). Đổi gì lưu ngay, không chờ 10 giây. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ENDPOINTS, NOTIFY_MESSAGES, type NotifySettings } from '@qlcv/shared';
import { useToast } from '../components/Toast';
import { apiFetch } from './client';

/** Khóa lưu tạm cấu hình thông báo trong TanStack Query. */
export const NOTIFY_SETTINGS_KEY = ['notify', 'settings'] as const;

/**
 * Cấu hình thông báo của mình (chưa đổi gì: mặc định).
 * @returns  kết quả useQuery
 */
export function useNotifySettings() {
  return useQuery({ queryKey: NOTIFY_SETTINGS_KEY, queryFn: () => apiFetch<NotifySettings>(ENDPOINTS.notify.settings) });
}

/** Khóa của lệnh lưu cấu hình (để biết còn lệnh lưu nào đang chờ). */
const SAVE_NOTIFY_KEY = ['notify', 'save'] as const;

/**
 * Lưu cả cấu hình: đổi ngay trên trang (trước khi gửi, để ô tích không bị nảy lại), máy chủ trả thì lấy theo máy chủ
 * (còn lệnh lưu sau đang chờ thì giữ cái mới nhất); lỗi thì trả lại như trước lần đổi đó và báo.
 * @returns  hàm lưu: nhận cấu hình mới
 */
export function useSaveNotifySettings() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationKey: SAVE_NOTIFY_KEY,
    mutationFn: ({ settings }: { settings: NotifySettings; previous: NotifySettings | undefined }) =>
      apiFetch<NotifySettings>(ENDPOINTS.notify.settings, { method: 'PUT', body: JSON.stringify(settings) }),
    onSuccess: (saved) => {
      if (queryClient.isMutating({ mutationKey: SAVE_NOTIFY_KEY }) <= 1) queryClient.setQueryData(NOTIFY_SETTINGS_KEY, saved);
    },
    onError: (_error, { previous }) => {
      queryClient.setQueryData(NOTIFY_SETTINGS_KEY, previous);
      toast(NOTIFY_MESSAGES.saveFailed, 'error');
    },
  });

  return (settings: NotifySettings) => {
    const previous = queryClient.getQueryData<NotifySettings>(NOTIFY_SETTINGS_KEY);
    queryClient.setQueryData(NOTIFY_SETTINGS_KEY, settings);
    mutation.mutate({ settings, previous });
  };
}
