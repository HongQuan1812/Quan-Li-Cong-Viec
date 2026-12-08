/* Hook gọi API đoạn trích (Trình Preview, docs 06): đoạn trích trong một tệp gom theo việc, thêm, sửa chữ, xóa.
   Lưu ngay, không chờ 10 giây (docs 09). Hiện máy chủ chỉ có API demo dev-cites (ghi tạm trong bộ nhớ). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { citePath, fileCitesPath, taskCitesPath, type Cite, type CreateCiteRequest, type FileCitesResponse } from '@qlcv/shared';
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
  const queryText = query.toString();
  return useQuery({
    queryKey: [...CITES_KEY, 'file', fileId, queryText] as const,
    queryFn: () => apiFetch<FileCitesResponse>(`${fileCitesPath(fileId)}${queryText ? `?${queryText}` : ''}`),
    enabled,
  });
}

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
