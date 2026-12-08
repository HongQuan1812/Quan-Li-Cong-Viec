/* Hook gọi API Nhóm công việc: danh sách kèm số việc (khung Theo nhóm công việc, ô chọn ở form việc), tạo, đổi tên, xóa; nhóm công việc của tôi của một việc.
   Khóa lưu tạm nằm dưới khóa việc: thêm / đổi / xóa việc thì số việc ở khung cũng tải lại. Đổi nhóm công việc thì tải lại mọi dữ liệu việc (tên mới hiện ở mọi dòng việc). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ENDPOINTS, myWorkGroupPath, taskMyWorkGroupPath, teamWorkGroupPath, teamWorkGroupsPath, type TaskDetail, type WorkGroup, type WorkGroupListResponse } from '@qlcv/shared';
import { apiFetch } from './client';
import { TASKS_KEY, type WorkGroupScope } from './tasks';

/**
 * Đường dẫn API danh sách nhóm công việc, một nhóm công việc.
 * @param scope  của nhóm nào; 'mine' = nhóm công việc của tôi
 * @returns      listPath; itemPath(id)
 */
function workGroupApi(scope: WorkGroupScope) {
  return scope === 'mine'
    ? { listPath: ENDPOINTS.workGroups.myWorkGroups, itemPath: myWorkGroupPath }
    : { listPath: teamWorkGroupsPath(scope.teamId), itemPath: (workGroupId: string) => teamWorkGroupPath(scope.teamId, workGroupId) };
}

/**
 * Khóa lưu tạm của một danh sách nhóm công việc.
 * @param scope  của nhóm nào; 'mine' = của tôi
 * @returns      khóa TanStack Query
 */
const workGroupsKey = (scope: WorkGroupScope) => [...TASKS_KEY, 'work-groups', scope === 'mine' ? scope : scope.teamId] as const;

/**
 * Nhóm công việc của một nhóm / của tôi, kèm số việc mình thấy được, sửa được không.
 * @param scope    của nhóm nào; 'mine' = của tôi
 * @param enabled  false: chưa tải
 * @returns        kết quả useQuery
 */
export function useWorkGroups(scope: WorkGroupScope, enabled = true) {
  const { listPath } = workGroupApi(scope);
  return useQuery({ queryKey: workGroupsKey(scope), queryFn: () => apiFetch<WorkGroupListResponse>(listPath), enabled });
}

/**
 * Tạo nhóm công việc: mutateAsync({ scope, name }) → nhóm công việc vừa tạo.
 * @returns  kết quả useMutation
 */
export function useCreateWorkGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ scope, name }: { scope: WorkGroupScope; name: string }) => apiFetch<WorkGroup>(workGroupApi(scope).listPath, { method: 'POST', body: JSON.stringify({ name }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TASKS_KEY }),
  });
}

/**
 * Đổi tên nhóm công việc: mutateAsync({ scope, workGroupId, name }) → nhóm công việc sau khi đổi.
 * @returns  kết quả useMutation
 */
export function useRenameWorkGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ scope, workGroupId, name }: { scope: WorkGroupScope; workGroupId: string; name: string }) =>
      apiFetch<WorkGroup>(workGroupApi(scope).itemPath(workGroupId), { method: 'PUT', body: JSON.stringify({ name }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TASKS_KEY }),
  });
}

/**
 * Xóa nhóm công việc (việc về Chưa có nhóm công việc): mutateAsync({ scope, workGroupId }).
 * @returns  kết quả useMutation
 */
export function useDeleteWorkGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ scope, workGroupId }: { scope: WorkGroupScope; workGroupId: string }) => apiFetch<void>(workGroupApi(scope).itemPath(workGroupId), { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TASKS_KEY }),
  });
}

/**
 * Gắn / bỏ nhóm công việc của tôi cho một việc: mutateAsync({ taskId, workGroupId }) → việc sau khi đổi.
 * @returns  kết quả useMutation
 */
export function useSetMyWorkGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, workGroupId }: { taskId: number; workGroupId: string | null }) =>
      apiFetch<TaskDetail>(taskMyWorkGroupPath(taskId), { method: 'PUT', body: JSON.stringify({ workGroupId }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TASKS_KEY }),
  });
}
