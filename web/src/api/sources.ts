/* Hook gọi API Nguồn (docs 06): Nguồn của tôi, Kho nguồn của nhóm, thẻ Dung lượng nguồn, trang nguồn, thêm, sửa nguồn (multipart), chia sẻ, các nhóm chia sẻ được,
   chủ thể ban hành gợi ý, transcript của ghi âm, video, nguồn chọn được ở ô Nguồn của form việc. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ENDPOINTS,
  SOURCE_FORM_PARTS,
  sourcePath,
  sourceSharesPath,
  sourceTranscriptPath,
  teamSourcesPath,
  type CreateSourceRequest,
  type EditSourceRequest,
  type SourceDetail,
  type SourceIssuersResponse,
  type SourcePageResponse,
  type SourcePickResponse,
  type SourceShareTeamsResponse,
  type SourceStorageResponse,
  type SourceSummary,
} from '@qlcv/shared';
import { apiFetch } from './client';
import { listPath, toListPage, type ListSource } from './lists';

/** Khóa lưu tạm mọi thứ của nguồn trong TanStack Query (thêm, sửa nguồn thì tải lại cả). */
export const SOURCES_KEY = ['sources'] as const;

/**
 * Nguồn danh sách nguồn.
 * @param path      đường dẫn API danh sách
 * @param queryKey  khóa lưu tạm
 * @returns         nguồn cho useServerTable
 */
const sourceListSource = (path: string, queryKey: readonly unknown[]): ListSource<SourceSummary> => ({
  queryKey,
  fetchPage: async (listQuery) => {
    const { sources, ...pageMeta } = await apiFetch<SourcePageResponse>(listPath(path, listQuery));
    return toListPage(sources, pageMeta);
  },
});

/** Bảng Nguồn của tôi. */
export const MY_SOURCES_SOURCE = sourceListSource(ENDPOINTS.sources.mine, [...SOURCES_KEY, 'mine']);

/**
 * Bảng Kho nguồn của một nhóm.
 * @param teamId  id nhóm
 * @returns       nguồn cho useServerTable
 */
export const teamSourcesSource = (teamId: string) => sourceListSource(teamSourcesPath(teamId), [...SOURCES_KEY, 'team', teamId]);

/**
 * Thẻ Dung lượng nguồn.
 * @param path  đường dẫn API (ENDPOINTS.sources.mineStorage, teamSourcesStoragePath)
 * @returns     kết quả useQuery
 */
export function useSourceStorage(path: string) {
  return useQuery({ queryKey: [...SOURCES_KEY, 'storage', path], queryFn: () => apiFetch<SourceStorageResponse>(path) });
}

/**
 * Trang một nguồn.
 * @param sourceId  id nguồn
 * @param enabled   true: tải (Trình Preview mở từ trang việc: chỉ khi đang mở)
 * @returns         kết quả useQuery
 */
export function useSource(sourceId: string, enabled = true) {
  return useQuery({ queryKey: [...SOURCES_KEY, 'one', sourceId], queryFn: () => apiFetch<SourceDetail>(sourcePath(sourceId)), enabled });
}

/**
 * Ô Nguồn của form việc: nguồn chọn được ở nhóm của việc, có được xem / thêm nguồn ở nhóm đó không.
 * @param teamId  nhóm của việc; việc cá nhân: null
 * @returns       kết quả useQuery
 */
export function useSourcePick(teamId: string | null) {
  return useQuery({
    queryKey: [...SOURCES_KEY, 'pick', teamId],
    queryFn: () => apiFetch<SourcePickResponse>(teamId ? `${ENDPOINTS.sources.pick}?${new URLSearchParams({ teamId })}` : ENDPOINTS.sources.pick),
  });
}

/**
 * Chủ thể ban hành gợi ý (ô Chủ thể ban hành).
 * @param enabled  true = tải (form đang mở)
 * @returns        kết quả useQuery; data = các chủ thể
 */
export function useSourceIssuers(enabled: boolean) {
  return useQuery({
    queryKey: [...SOURCES_KEY, 'issuers'],
    queryFn: () => apiFetch<SourceIssuersResponse>(ENDPOINTS.sources.issuers),
    select: (response) => response.issuers,
    enabled,
  });
}

/**
 * Các nhóm chia sẻ được (ô Chia sẻ cho, hộp Chia sẻ cho nhóm khác): nhóm mình ở và nhóm công khai, theo tên.
 * @param enabled  true = tải (hộp đang mở)
 * @returns        kết quả useQuery; data = các nhóm
 */
export function useSourceShareTeams(enabled: boolean) {
  return useQuery({
    queryKey: [...SOURCES_KEY, 'share-teams'],
    queryFn: () => apiFetch<SourceShareTeamsResponse>(ENDPOINTS.sources.shareTeams),
    select: (response) => response.teams,
    enabled,
  });
}

/**
 * Body multipart của thêm / sửa nguồn.
 * @param sourceInput  các ô
 * @param file         tệp gốc; sửa mà không đổi tệp: null
 * @returns            FormData
 */
function sourceFormData(sourceInput: CreateSourceRequest | EditSourceRequest, file: File | null): FormData {
  const body = new FormData();
  body.append(SOURCE_FORM_PARTS.source, JSON.stringify(sourceInput));
  if (file) body.append(SOURCE_FORM_PARTS.file, file);
  return body;
}

/**
 * Gọi một API ghi nguồn, xong thì tải lại mọi danh sách, trang nguồn.
 * @param request  gọi API
 * @returns        useMutation
 */
function useSourceMutation<Variables>(request: (variables: Variables) => Promise<SourceDetail>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: request, onSuccess: () => queryClient.invalidateQueries({ queryKey: SOURCES_KEY }) });
}

/** Thêm nguồn. */
export const useCreateSource = () =>
  useSourceMutation(({ sourceInput, file }: { sourceInput: CreateSourceRequest; file: File | null }) =>
    apiFetch<SourceDetail>(ENDPOINTS.sources.create, { method: 'POST', body: sourceFormData(sourceInput, file) }),
  );

/** Sửa nguồn; có tệp thì thay tệp gốc. */
export const useUpdateSource = () =>
  useSourceMutation(({ sourceId, sourceInput, file }: { sourceId: string; sourceInput: EditSourceRequest; file: File | null }) =>
    apiFetch<SourceDetail>(sourcePath(sourceId), { method: 'PUT', body: sourceFormData(sourceInput, file) }),
  );

/** Lưu danh sách nhóm được chia sẻ. */
export const useShareSource = () =>
  useSourceMutation(({ sourceId, teamIds }: { sourceId: string; teamIds: string[] }) =>
    apiFetch<SourceDetail>(sourceSharesPath(sourceId), { method: 'PUT', body: JSON.stringify({ teamIds }) }),
  );

/** Thêm / sửa transcript của ghi âm, video (trình xem tệp; lưu ngay). */
export const useSaveTranscript = () =>
  useSourceMutation(({ sourceId, transcript }: { sourceId: string; transcript: string }) =>
    apiFetch<SourceDetail>(sourceTranscriptPath(sourceId), { method: 'PUT', body: JSON.stringify({ transcript }) }),
  );

/** Xóa transcript của ghi âm, video (trình xem tệp; xóa ngay, dòng báo có Hoàn tác). */
/**
 * Xóa nguồn: mutateAsync(sourceId). Tải lại mọi thứ của nguồn; trang của nguồn vừa xóa giữ dữ liệu cũ tới khi rời trang (như xóa việc).
 * @returns  kết quả useMutation
 */
export function useDeleteSource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sourceId: string) => apiFetch<void>(sourcePath(sourceId), { method: 'DELETE' }),
    onSuccess: (_, sourceId) =>
      queryClient.invalidateQueries({ queryKey: SOURCES_KEY, predicate: (query) => !(query.queryKey[1] === 'one' && query.queryKey[2] === sourceId) }),
  });
}

export const useRemoveTranscript = () =>
  useSourceMutation((sourceId: string) => apiFetch<SourceDetail>(sourceTranscriptPath(sourceId), { method: 'DELETE' }));
