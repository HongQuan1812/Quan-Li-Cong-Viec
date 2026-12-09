/* Hook gọi API Tổ hợp nguồn (docs 06, mục Tổ hợp): Tổ hợp nguồn của Nguồn của tôi, của Kho nguồn, tổ hợp chọn được ở form việc, trang tổ hợp, thêm, sửa
   (multipart, nhiều tệp riêng: tệp tải lên ở 'files', tệp chọn trên Drive ở group.driveFiles), xóa, chia sẻ.
   Lưu tạm dưới khóa của nguồn: ghi tổ hợp thì tải lại cả nguồn (thẻ Dung lượng, mục Tổ hợp ở trang nguồn) và ngược lại. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ENDPOINTS,
  SOURCE_GROUP_FORM_PARTS,
  sourceGroupPath,
  sourceGroupSharesPath,
  teamSourceGroupsPath,
  type CreateSourceGroupRequest,
  type EditSourceGroupRequest,
  type SourceGroupDetail,
  type SourceGroupPageResponse,
  type SourceGroupPickResponse,
  type SourceGroupSummary,
} from '@qlcv/shared';
import { driveChoicesOf, uploadsOf, type NewSourceFile } from '../features/sources/newSourceFile';
import { apiFetch } from './client';
import { listPath, toListPage, type ListSource } from './lists';
import { SOURCES_KEY } from './sources';

/** Khóa lưu tạm của tổ hợp (nằm dưới khóa của nguồn). */
const GROUPS_KEY = [...SOURCES_KEY, 'groups'] as const;

/**
 * Nguồn danh sách tổ hợp.
 * @param path      đường dẫn API danh sách
 * @param queryKey  khóa lưu tạm
 * @returns         nguồn cho useServerTable
 */
const groupListSource = (path: string, queryKey: readonly unknown[]): ListSource<SourceGroupSummary> => ({
  queryKey,
  fetchPage: async (listQuery) => {
    const { groups, ...pageMeta } = await apiFetch<SourceGroupPageResponse>(listPath(path, listQuery));
    return toListPage(groups, pageMeta);
  },
});

/** Tổ hợp nguồn của Nguồn của tôi. */
export const MY_SOURCE_GROUPS_SOURCE = groupListSource(ENDPOINTS.sourceGroups.mine, [...GROUPS_KEY, 'mine']);

/**
 * Tổ hợp nguồn ở Kho nguồn của một nhóm.
 * @param teamId  id nhóm
 * @returns       nguồn cho useServerTable
 */
export const teamSourceGroupsSource = (teamId: string) => groupListSource(teamSourceGroupsPath(teamId), [...GROUPS_KEY, 'team', teamId]);

/**
 * Trang một tổ hợp.
 * @param groupId  id tổ hợp
 * @returns        kết quả useQuery
 */
export function useSourceGroup(groupId: string) {
  return useQuery({ queryKey: [...GROUPS_KEY, 'one', groupId], queryFn: () => apiFetch<SourceGroupDetail>(sourceGroupPath(groupId)) });
}

/**
 * Ô Nguồn của form việc, Tổ hợp nguồn: tổ hợp chọn được ở nhóm của việc.
 * @param teamId   nhóm của việc; việc cá nhân: null
 * @param enabled  true = tải (có ô Nguồn)
 * @returns        kết quả useQuery
 */
export function useSourceGroupPick(teamId: string | null, enabled = true) {
  return useQuery({
    queryKey: [...GROUPS_KEY, 'pick', teamId],
    queryFn: () => apiFetch<SourceGroupPickResponse>(teamId ? `${ENDPOINTS.sourceGroups.pick}?${new URLSearchParams({ teamId })}` : ENDPOINTS.sourceGroups.pick),
    enabled,
  });
}

/** Các ô gửi khi thêm / sửa tổ hợp, trừ tệp Drive mới (lấy từ danh sách tệp riêng mới). */
type GroupInput<Request> = Omit<Request, 'driveFiles'>;

/**
 * Body multipart của thêm / sửa tổ hợp.
 * @param groupInput  các ô
 * @param files       tệp riêng mới: tệp tải lên gửi kèm, tệp Drive ghi vào group.driveFiles
 * @returns           FormData
 */
function groupFormData(groupInput: GroupInput<CreateSourceGroupRequest | EditSourceGroupRequest>, files: readonly NewSourceFile[]): FormData {
  const body = new FormData();
  body.append(SOURCE_GROUP_FORM_PARTS.group, JSON.stringify({ ...groupInput, driveFiles: driveChoicesOf(files) }));
  for (const file of uploadsOf(files)) body.append(SOURCE_GROUP_FORM_PARTS.files, file);
  return body;
}

/**
 * Gọi một API ghi tổ hợp, xong thì tải lại mọi danh sách, trang nguồn, trang tổ hợp.
 * @param request  gọi API
 * @returns        useMutation
 */
function useGroupMutation<Variables>(request: (variables: Variables) => Promise<SourceGroupDetail>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: request, onSuccess: () => queryClient.invalidateQueries({ queryKey: SOURCES_KEY }) });
}

/** Thêm tổ hợp. */
export const useCreateSourceGroup = () =>
  useGroupMutation(({ groupInput, files }: { groupInput: GroupInput<CreateSourceGroupRequest>; files: readonly NewSourceFile[] }) =>
    apiFetch<SourceGroupDetail>(ENDPOINTS.sourceGroups.create, { method: 'POST', body: groupFormData(groupInput, files) }),
  );

/** Sửa tổ hợp: tệp riêng giữ lại ở keepFileIds, tệp mới gửi kèm. */
export const useUpdateSourceGroup = () =>
  useGroupMutation(({ groupId, groupInput, files }: { groupId: string; groupInput: GroupInput<EditSourceGroupRequest>; files: readonly NewSourceFile[] }) =>
    apiFetch<SourceGroupDetail>(sourceGroupPath(groupId), { method: 'PUT', body: groupFormData(groupInput, files) }),
  );

/** Lưu danh sách nhóm được chia sẻ. */
export const useShareSourceGroup = () =>
  useGroupMutation(({ groupId, teamIds }: { groupId: string; teamIds: string[] }) =>
    apiFetch<SourceGroupDetail>(sourceGroupSharesPath(groupId), { method: 'PUT', body: JSON.stringify({ teamIds }) }),
  );

/**
 * Xóa tổ hợp: mutateAsync(groupId). Tải lại mọi thứ của nguồn; trang của tổ hợp vừa xóa giữ dữ liệu cũ tới khi rời trang (như xóa việc).
 * @returns  kết quả useMutation
 */
export function useDeleteSourceGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (groupId: string) => apiFetch<void>(sourceGroupPath(groupId), { method: 'DELETE' }),
    onSuccess: (_, groupId) =>
      queryClient.invalidateQueries({ queryKey: SOURCES_KEY, predicate: (query) => !(query.queryKey[2] === 'one' && query.queryKey[3] === groupId) }),
  });
}
