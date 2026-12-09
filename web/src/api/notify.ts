/* Hook gọi API thông báo của mình (docs 12): cấu hình (đổi gì lưu ngay, không chờ 10 giây), thiết bị nhận thông báo đẩy, gửi thử. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ENDPOINTS, NOTIFY_MESSAGES, type NotifySettings, type PushDeviceBody, type PushKeyResponse } from '@qlcv/shared';
import { useToast } from '../components/Toast';
import { subscribeThisDevice, thisDeviceEndpoint } from '../features/notify/pushDevice';
import { ApiError, apiFetch } from './client';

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

/** Khóa lưu tạm đăng kí của thiết bị này với máy chủ. */
export const PUSH_DEVICE_KEY = ['notify', 'push-device'] as const;

/**
 * Thiết bị này nhận thông báo của người đang đăng nhập: lấy khóa VAPID, đăng kí với trình duyệt, báo máy chủ.
 * Chạy mỗi lần mở app khi quyền thông báo đã bật (máy đổi người đăng nhập, máy chủ mất đăng kí thì đăng kí lại).
 * @param enabled  quyền thông báo của trình duyệt đã bật và trình duyệt hỗ trợ Web Push
 * @returns        kết quả useQuery; data = địa chỉ nhận của thiết bị này
 */
export function usePushDevice(enabled: boolean) {
  return useQuery({
    queryKey: PUSH_DEVICE_KEY,
    enabled,
    retry: false,
    staleTime: Infinity,
    queryFn: async () => {
      const { publicKey } = await apiFetch<PushKeyResponse>(ENDPOINTS.notify.pushKey);
      const subscription = await subscribeThisDevice(publicKey);
      await apiFetch<void>(ENDPOINTS.notify.pushDevices, { method: 'PUT', body: JSON.stringify(subscription) });
      return subscription.endpoint!;
    },
  });
}

/**
 * Gửi thử từ máy chủ tới thiết bị này. Máy chủ không còn đăng kí của thiết bị (404 / 410) thì đăng kí lại để lần sau gửi được.
 * @returns  kết quả useMutation; mutate(endpoint)
 */
export function useSendTestPush() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (endpoint: string) => apiFetch<void>(ENDPOINTS.notify.pushTest, { method: 'POST', body: JSON.stringify({ endpoint } satisfies PushDeviceBody) }),
    onError: (error) => {
      if (error instanceof ApiError && (error.status === 404 || error.status === 410)) void queryClient.invalidateQueries({ queryKey: PUSH_DEVICE_KEY });
    },
  });
}

/** Đăng xuất: thiết bị này thôi nhận thông báo của người đang đăng nhập (lỗi thì bỏ qua, vẫn đăng xuất). */
export async function forgetThisDevicePush(): Promise<void> {
  try {
    const endpoint = await thisDeviceEndpoint();
    if (endpoint) await apiFetch<void>(ENDPOINTS.notify.pushDevices, { method: 'DELETE', body: JSON.stringify({ endpoint } satisfies PushDeviceBody) });
  } catch {
    // Không xóa được thì máy chủ xóa khi dịch vụ thông báo báo hết hạn, hoặc người khác đăng nhập máy này
  }
}
