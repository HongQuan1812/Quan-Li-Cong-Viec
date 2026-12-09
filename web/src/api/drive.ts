/* Hook gọi API Google Drive: tài khoản Drive đã kết nối của mình, kết nối thêm (bản thật: cửa sổ popup sang Google, chép từ Sao lưu của Cổng xử lí đơn;
   bản giả dev-google-drive: gõ email), ngắt kết nối, mở Google Picker. Kết nối, ngắt kết nối lưu ngay, không chờ hoàn tác (docs 09). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DRIVE_CONNECT_CHANNEL,
  DRIVE_MESSAGES,
  DriveConnectMessageSchema,
  ENDPOINTS,
  driveAccountPath,
  drivePickerPath,
  type ConnectDriveRequest,
  type ConnectDriveResponse,
  type DriveAccount,
  type DriveAccountsResponse,
  type DrivePickerResponse,
} from '@qlcv/shared';
import { apiFetch } from './client';

/** Khóa lưu tạm tài khoản Drive của mình trong TanStack Query. */
export const DRIVE_ACCOUNTS_KEY = ['drive', 'accounts'] as const;

/**
 * Tài khoản Drive mình đã kết nối, kèm cách kết nối của máy chủ (demo: gõ email · google: popup · unavailable: chưa bật).
 * @returns  kết quả useQuery
 */
export function useDriveAccounts() {
  return useQuery({ queryKey: DRIVE_ACCOUNTS_KEY, queryFn: () => apiFetch<DriveAccountsResponse>(ENDPOINTS.drive.accounts) });
}

/** Popup đã đóng thì còn chờ tin muộn bao lâu (trang callback gửi tin rồi mới tự đóng), mili giây. */
const POPUP_CLOSED_GRACE_MS = 1000;

/**
 * Chờ cửa sổ popup sang Google báo kết quả (bản thật): trang callback gửi DriveConnectMessage (postMessage cho cửa sổ này
 * và BroadcastChannel) rồi tự đóng.
 * @param url  đường dẫn sang Google
 * @returns    tài khoản đã kết nối
 * @throws     trình duyệt chặn popup, bấm Hủy ở Google, kết nối lỗi, hoặc đóng popup trước khi xong
 */
function connectInPopup(url: string): Promise<DriveAccount> {
  return new Promise((resolve, reject) => {
    const popup = window.open(url, 'qlcv-google-drive', 'width=520,height=680');
    if (!popup) {
      reject(new Error(DRIVE_MESSAGES.popupBlocked));
      return;
    }
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(DRIVE_CONNECT_CHANNEL);
    let closedTimer: ReturnType<typeof setInterval> | undefined;
    let graceTimer: ReturnType<typeof setTimeout> | undefined;

    // Dọn dẹp khi đã có kết quả
    const finish = () => {
      window.removeEventListener('message', onWindowMessage);
      channel?.close();
      clearInterval(closedTimer);
      clearTimeout(graceTimer);
    };

    // Nhận tin (chỉ tin đúng dạng); lỗi thì báo câu theo loại lỗi
    const receive = (received: unknown) => {
      const parsed = DriveConnectMessageSchema.safeParse(received);
      if (!parsed.success) return;
      finish();
      if (parsed.data.ok) resolve(parsed.data.account);
      else reject(new Error(DRIVE_MESSAGES.connectError[parsed.data.error]));
    };
    const onWindowMessage = (event: MessageEvent) => {
      if (event.origin === window.location.origin) receive(event.data);
    };
    window.addEventListener('message', onWindowMessage);
    if (channel) channel.onmessage = (event: MessageEvent) => receive(event.data);

    // Popup đóng mà chưa có tin (chờ thêm một chút cho tin muộn) thì coi như bỏ
    closedTimer = setInterval(() => {
      if (!popup.closed) return;
      clearInterval(closedTimer);
      graceTimer = setTimeout(() => {
        finish();
        reject(new Error(DRIVE_MESSAGES.popupClosed));
      }, POPUP_CLOSED_GRACE_MS);
    }, 500);
  });
}

/**
 * Kết nối thêm một tài khoản Drive. Bản giả của máy chủ trả ngay tài khoản; bản thật trả đường dẫn sang Google, mở trong popup rồi chờ báo về.
 * Xong thì tải lại danh sách tài khoản.
 * @returns  kết quả useMutation; gọi mutateAsync({ email? }) → tài khoản vừa kết nối
 */
export function useConnectDrive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (connectInput: ConnectDriveRequest): Promise<DriveAccount> => {
      const response = await apiFetch<ConnectDriveResponse>(ENDPOINTS.drive.connect, { method: 'POST', body: JSON.stringify(connectInput) });
      return response.kind === 'connected' ? response.account : connectInPopup(response.url);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: DRIVE_ACCOUNTS_KEY }),
  });
}

/**
 * Ngắt kết nối một tài khoản Drive của mình. Xong thì tải lại danh sách tài khoản.
 * @returns  kết quả useMutation; gọi mutateAsync(tài khoản)
 */
export function useDisconnectDrive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (account: DriveAccount) => apiFetch<void>(driveAccountPath(account.id), { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: DRIVE_ACCOUNTS_KEY }),
  });
}

/**
 * Mở Picker cho một tài khoản: máy chủ trả access token ngắn hạn cho Google Picker (bản giả: tệp Drive mẫu). Gọi mỗi lần bấm Chọn tệp, không lưu tạm.
 * @param accountId  id tài khoản
 * @returns          DrivePickerResponse
 * @throws           ApiError 404 / 409 / 503
 */
export function fetchDrivePicker(accountId: string): Promise<DrivePickerResponse> {
  return apiFetch<DrivePickerResponse>(drivePickerPath(accountId));
}
