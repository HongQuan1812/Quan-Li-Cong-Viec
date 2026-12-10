/* Hook gọi API Sao lưu (docs 13, chỉ Admin; chép Cổng xử lí đơn): tổng quan, lịch sử theo trang, nơi lưu, kết nối Google Drive, lịch, sao lưu ngay, tải về. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ENDPOINTS,
  backupRunFilePath,
  backupSchedulePath,
  backupTargetPath,
  BACKUP_DRIVE_CONNECT_MESSAGE_TYPE,
  BACKUP_MESSAGES,
  BackupDriveConnectMessageSchema,
  type BackupDriveGrant,
  type BackupDrivePickerRequest,
  type BackupDrivePickerResponse,
  type BackupRun,
  type BackupRunsResponse,
  type BackupSchedule,
  type BackupTarget,
  type BackupTargetInput,
  type BackupsResponse,
  type ConnectBackupDriveRequest,
  type ConnectBackupDriveResponse,
} from '@qlcv/shared';
import { apiFetch, fetchFile, type DownloadedFile } from './client';
import { connectInPopup } from './googlePopup';
import { listPath, toListPage, type ListSource } from './lists';

/** Khóa lưu tạm tổng quan sao lưu trong TanStack Query; các trang lịch sử nằm dưới khóa này nên làm mới tổng quan là làm mới cả lịch sử. */
export const BACKUPS_KEY = ['backups'] as const;

/** Khóa gốc các trang lịch sử. */
export const BACKUP_RUNS_KEY = [...BACKUPS_KEY, 'runs'] as const;

/** Nguồn của bảng lịch sử (useServerTable): mỗi lần lấy một trang. */
export const BACKUP_RUNS_SOURCE: ListSource<BackupRun> = {
  queryKey: BACKUP_RUNS_KEY,
  fetchPage: async (listQuery) => {
    const { runs, ...pageMeta } = await apiFetch<BackupRunsResponse>(listPath(ENDPOINTS.backups.runs, listQuery));
    return toListPage(runs, pageMeta);
  },
};

/** Đang có bản sao lưu chạy thì tải lại sau chừng này mili giây để thấy lúc xong. */
const RUNNING_REFETCH_MS = 3000;

/**
 * Tổng quan trang Sao lưu; đang có bản chạy thì tự tải lại tới khi xong.
 * @returns  kết quả useQuery; data = { targets, schedules, nextScheduledAt, lastSuccessAt, running… }
 */
export function useBackups() {
  return useQuery({
    queryKey: BACKUPS_KEY,
    queryFn: () => apiFetch<BackupsResponse>(ENDPOINTS.backups.overview),
    refetchInterval: (query) => (query.state.data?.running ? RUNNING_REFETCH_MS : false),
  });
}

/**
 * Hàm dùng chung cho các lệnh của trang: xong thì tải lại tổng quan.
 * @param mutationFn  lệnh gọi API
 * @returns           kết quả useMutation
 */
function useBackupMutation<Input, Output>(mutationFn: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries({ queryKey: BACKUPS_KEY }) });
}

/**
 * Thêm hoặc sửa nơi lưu.
 * @returns  kết quả useMutation; gọi mutateAsync({ input, targetId? }) → nơi lưu sau khi lưu (không có targetId = thêm mới)
 */
export function useSaveBackupTarget() {
  return useBackupMutation(({ input, targetId }: { input: BackupTargetInput; targetId?: string }) =>
    apiFetch<BackupTarget>(targetId ? backupTargetPath(targetId) : ENDPOINTS.backups.targets, {
      method: targetId ? 'PUT' : 'POST',
      body: JSON.stringify(input),
    }),
  );
}

/**
 * Bỏ một nơi lưu.
 * @returns  kết quả useMutation; gọi mutateAsync(targetId)
 */
export function useRemoveBackupTarget() {
  return useBackupMutation((targetId: string) => apiFetch<void>(backupTargetPath(targetId), { method: 'DELETE' }));
}

/**
 * Kết nối một tài khoản Google Drive (từ hộp thêm / sửa nơi lưu, trước khi Lưu).
 * Bản giả của máy chủ trả ngay tài khoản; bản thật trả đường dẫn sang Google, mở trong popup rồi chờ báo về.
 * @returns  kết quả useMutation; gọi mutateAsync({ email? }) → { driveGrantId, email }
 */
export function useConnectBackupDrive() {
  return useMutation({
    mutationFn: async (connectRequest: ConnectBackupDriveRequest): Promise<BackupDriveGrant> => {
      const response = await apiFetch<ConnectBackupDriveResponse>(ENDPOINTS.backups.driveConnect, { method: 'POST', body: JSON.stringify(connectRequest) });
      return response.kind === 'connected'
        ? response.account
        : connectInPopup(response.url, {
            windowName: 'qlcv-backup-drive',
            messageType: BACKUP_DRIVE_CONNECT_MESSAGE_TYPE,
            messageSchema: BackupDriveConnectMessageSchema,
            connectError: BACKUP_MESSAGES.driveError,
          });
    },
  });
}

/**
 * Xin máy chủ quyền mở Google Picker chọn thư mục Drive (tài khoản vừa kết nối hoặc của nơi lưu đang sửa).
 * @returns  kết quả useMutation; gọi mutateAsync({ driveGrantId } | { targetId }) → 'google' kèm token, hoặc 'demo' (tài khoản kết nối bằng bản giả)
 */
export function useBackupDrivePicker() {
  return useMutation({
    mutationFn: (pickerRequest: BackupDrivePickerRequest) =>
      apiFetch<BackupDrivePickerResponse>(ENDPOINTS.backups.drivePicker, { method: 'POST', body: JSON.stringify(pickerRequest) }),
  });
}

/**
 * Thêm, sửa hoặc bỏ một lịch định kì. Xong thì thay tổng quan bằng bản máy chủ trả về.
 * @returns  kết quả useMutation; gọi mutateAsync({ schedule, scheduleId? }) để thêm / sửa, mutateAsync({ scheduleId, remove: true }) để bỏ
 */
export function useSaveBackupSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (change: { schedule: BackupSchedule; scheduleId?: string } | { scheduleId: string; remove: true }) => {
      if ('remove' in change) return apiFetch<BackupsResponse>(backupSchedulePath(change.scheduleId), { method: 'DELETE' });
      return apiFetch<BackupsResponse>(change.scheduleId ? backupSchedulePath(change.scheduleId) : ENDPOINTS.backups.schedules, {
        method: change.scheduleId ? 'PUT' : 'POST',
        body: JSON.stringify(change.schedule),
      });
    },
    onSuccess: (response) => queryClient.setQueryData(BACKUPS_KEY, response),
  });
}

/**
 * Sao lưu ngay vào các nơi đã chọn (chạy nền; tổng quan tự tải lại tới khi xong).
 * @returns  kết quả useMutation; gọi mutateAsync(targetIds) → các lần sao lưu vừa bắt đầu, mỗi nơi một dòng
 */
export function useRunBackup() {
  return useBackupMutation((targetIds: string[]) =>
    apiFetch<BackupRun[]>(ENDPOINTS.backups.run, { method: 'POST', body: JSON.stringify({ targetIds }) }),
  );
}

/**
 * Sao lưu rồi tải thẳng về máy.
 * @returns  kết quả useMutation; gọi mutateAsync() → tệp .tar.gz
 */
export function useDownloadBackup() {
  return useBackupMutation((_: void) => fetchFile(ENDPOINTS.backups.download, { method: 'POST' }));
}

/**
 * Tải về một bản đã lưu ở thư mục trên máy chủ.
 * @param runId  id lần sao lưu
 * @returns      tệp .tar.gz
 */
export function fetchBackupFile(runId: string): Promise<DownloadedFile> {
  return fetchFile(backupRunFilePath(runId));
}
