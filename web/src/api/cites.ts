/* Hook gọi API đoạn trích (Trình Preview, docs 06): đoạn trích trong một tệp gom theo việc, đoạn trích của một việc, thêm, sửa chữ, xóa,
   lưu đoạn trích của form việc. Lưu ngay, không chờ 10 giây (docs 09). Hiện máy chủ chỉ có API demo dev-cites (ghi tạm trong bộ nhớ). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { citePath, fileCitesPath, taskCitesPath, type Cite, type CreateCiteRequest, type FileCitesResponse, type SaveTaskCitesRequest, type TaskCitesResponse } from '@qlcv/shared';
import { apiFetch } from './client';
import { SOURCES_KEY } from './sources';
import { TASKS_KEY } from './tasks';

/** Khóa chung của mọi truy vấn đoạn trích. */
const CITES_KEY = ['cites'] as const;

/** Giới hạn nhóm của Trình Preview. */
export interface CiteScope {
  /** việc đang mở: nhóm của việc, việc đó lên đầu */
  taskId?: number;
  /** nhóm đang xem (không mở từ việc) */
  teamId?: string;
  /** tổ hợp đang xem (Trình Preview của tổ hợp): các tệp là tệp gốc của mọi nguồn rồi tệp riêng */
  groupId?: string;
}

/**
 * Đoạn trích trong một tệp, gom theo việc.
 * @param fileId   id tệp
 * @param scope    giới hạn nhóm
 * @param enabled  true: tải (Trình Preview đang mở tệp của nguồn)
 * @returns        kết quả useQuery; data theo FileCitesResponseSchema
 */
export function useFileCites(fileId: string, scope: CiteScope, enabled: boolean) {
  const query = new URLSearchParams();
  if (scope.taskId) query.set('taskId', String(scope.taskId));
  if (scope.teamId) query.set('teamId', scope.teamId);
  if (scope.groupId) query.set('groupId', scope.groupId);
  const queryText = query.toString();
  return useQuery({
    queryKey: [...CITES_KEY, 'file', fileId, queryText] as const,
    queryFn: () => apiFetch<FileCitesResponse>(`${fileCitesPath(fileId)}${queryText ? `?${queryText}` : ''}`),
    enabled,
  });
}

/**
 * Đoạn trích của một việc (mục Nguồn ở trang việc, form sửa việc).
 * @param taskId   id việc
 * @param enabled  true: tải
 * @returns        kết quả useQuery; data theo TaskCitesResponseSchema
 */
export function useTaskCites(taskId: number, enabled = true) {
  return useQuery({ queryKey: [...CITES_KEY, 'task', taskId] as const, queryFn: () => apiFetch<TaskCitesResponse>(taskCitesPath(taskId)), enabled });
}

/**
 * Lưu đoạn trích của form việc (gọi sau khi lưu việc): mọi đoạn trích việc sẽ có.
 * @returns  useMutation; biến: id việc và body
 */
export const useSaveTaskCites = () =>
  useCiteMutation(({ taskId, body }: { taskId: number; body: SaveTaskCitesRequest }) =>
    apiFetch<TaskCitesResponse>(taskCitesPath(taskId), { method: 'PUT', body: JSON.stringify(body) }),
  );

/**
 * Mutation đoạn trích: xong thì tải lại các truy vấn đoạn trích.
 * @param request  gọi API
 * @returns        useMutation
 */
function useCiteMutation<Variables, Response>(request: (variables: Variables) => Promise<Response>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: request, onSuccess: () => queryClient.invalidateQueries({ queryKey: CITES_KEY }) });
}

/**
 * Thêm đoạn trích vào việc; việc chưa gắn nguồn chứa tệp thì máy chủ gắn luôn, nên tải lại cả việc, nguồn.
 * @returns  useMutation; biến: id việc nhận và body
 */
export function useAddCite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, body }: { taskId: number; body: CreateCiteRequest }) =>
      apiFetch<Cite>(taskCitesPath(taskId), { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => Promise.all([CITES_KEY, TASKS_KEY, SOURCES_KEY].map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}

/** Sửa chữ của đoạn trích. */
export const useEditCite = () =>
  useCiteMutation(({ citeId, text }: { citeId: string; text: string }) => apiFetch<Cite>(citePath(citeId), { method: 'PUT', body: JSON.stringify({ text }) }));

/** Xóa đoạn trích. */
export const useRemoveCite = () => useCiteMutation((citeId: string) => apiFetch<void>(citePath(citeId), { method: 'DELETE' }));
