/* Hook gọi API Google Drive: tài khoản Drive đã kết nối của mình, kết nối thêm (bản thật: cửa sổ popup sang Google, googlePopup.ts;
   bản giả dev-google-drive: gõ email), ngắt kết nối, Ngừng chia sẻ với một nhóm, mở Google Picker. Kết nối, ngắt kết nối, Ngừng chia sẻ lưu ngay,
   không chờ hoàn tác (docs 09). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DRIVE_CONNECT_MESSAGE_TYPE,
  DRIVE_MESSAGES,
  DriveConnectMessageSchema,
  ENDPOINTS,
  driveAccountPath,
  drivePickerPath,
  driveTeamSharePath,
  sumDriveUses,
  type ConnectDriveRequest,
  type ConnectDriveResponse,
  type DriveAccount,
  type DriveAccountsResponse,
  type DrivePickerResponse,
  type DriveUseCount,
} from '@qlcv/shared';
import { apiFetch } from './client';
import { connectInPopup } from './googlePopup';
import { SOURCES_KEY } from './sources';
import { TASKS_KEY } from './tasks';

/** Khóa lưu tạm tài khoản Drive của mình trong TanStack Query. */
export const DRIVE_ACCOUNTS_KEY = ['drive', 'accounts'] as const;

/**
 * Tài khoản Drive mình đã kết nối, kèm cách kết nối của máy chủ (demo: gõ email · google: popup · unavailable: chưa bật).
 * @returns  kết quả useQuery
 */
export function useDriveAccounts() {
  return useQuery({ queryKey: DRIVE_ACCOUNTS_KEY, queryFn: () => apiFetch<DriveAccountsResponse>(ENDPOINTS.drive.accounts) });
}

/**
 * Số nguồn, tổ hợp của một nhóm đang đọc tệp từ Drive của mình (mọi tài khoản): hộp Rời nhóm báo trước.
 * @param teamId  nhóm
 * @returns       số nguồn, tổ hợp (chưa tải xong: 0)
 */
export function useMyDriveUsesIn(teamId: string): DriveUseCount {
  const accounts = useDriveAccounts().data?.accounts ?? [];
  return sumDriveUses(accounts.flatMap((account) => account.teams.filter((use) => use.teamId === teamId)));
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
      return response.kind === 'connected'
        ? response.account
        : connectInPopup(response.url, {
            windowName: 'qlcv-google-drive',
            messageType: DRIVE_CONNECT_MESSAGE_TYPE,
            messageSchema: DriveConnectMessageSchema,
            connectError: DRIVE_MESSAGES.connectError,
          });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: DRIVE_ACCOUNTS_KEY }),
  });
}

/**
 * Tải lại tài khoản Drive, nguồn, tổ hợp, việc (tệp Drive có thể vừa thành Mất tệp).
 * @param queryClient  TanStack Query
 * @returns            Promise xong khi đã đánh dấu cũ
 */
const refreshDriveUses = (queryClient: ReturnType<typeof useQueryClient>) =>
  Promise.all([DRIVE_ACCOUNTS_KEY, SOURCES_KEY, TASKS_KEY].map((queryKey) => queryClient.invalidateQueries({ queryKey })));

/**
 * Ngắt kết nối một tài khoản Drive của mình: tệp đọc từ tài khoản đó thành Mất tệp. Xong thì tải lại tài khoản, nguồn, việc.
 * @returns  kết quả useMutation; gọi mutateAsync(tài khoản)
 */
export function useDisconnectDrive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (account: DriveAccount) => apiFetch<void>(driveAccountPath(account.id), { method: 'DELETE' }),
    onSuccess: () => refreshDriveUses(queryClient),
  });
}

/**
 * Ngừng chia sẻ một tài khoản Drive của mình với một nhóm: nguồn, tổ hợp của nhóm đó đọc từ tài khoản này thành Mất tệp.
 * Xong thì tải lại tài khoản, nguồn, việc.
 * @returns  kết quả useMutation; gọi mutateAsync({ accountId, teamId })
 */
export function useStopDriveShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ accountId, teamId }: { accountId: string; teamId: string }) => apiFetch<void>(driveTeamSharePath(accountId, teamId), { method: 'DELETE' }),
    onSuccess: () => refreshDriveUses(queryClient),
  });
}

/**
 * Chia sẻ lại một tài khoản Drive của mình với một nhóm đã ngừng chia sẻ: tệp của nhóm đó đọc lại được.
 * Xong thì tải lại tài khoản, nguồn, việc.
 * @returns  kết quả useMutation; gọi mutateAsync({ accountId, teamId })
 */
export function useReshareDrive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ accountId, teamId }: { accountId: string; teamId: string }) => apiFetch<void>(driveTeamSharePath(accountId, teamId), { method: 'PUT' }),
    onSuccess: () => refreshDriveUses(queryClient),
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
