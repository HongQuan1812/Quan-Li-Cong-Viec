/* Hook gọi API Tag (docs 04, mục Tag công việc): danh sách kèm số mục (khung tag (Tag công việc, Tag nguồn), ô Tag), tạo, đổi tên, xóa; tag của tôi của một việc.
   Khóa lưu tạm nằm dưới khóa gốc của loại (tag công việc: khóa việc): thêm / đổi / xóa việc thì số việc ở khung cũng tải lại.
   Đổi tag thì tải lại mọi dữ liệu của loại (tên mới hiện ở mọi dòng). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { myTagPath, myTagsPath, taskMyTagsPath, teamTagPath, teamTagsPath, type Tag, type TagInput, type TagKind, type TagListResponse, type TaskDetail } from '@qlcv/shared';
import { apiFetch } from './client';
import { TASKS_KEY } from './tasks';

/** Danh sách tag nào: của một nhóm · của tôi. */
export type TagScope = { teamId: string } | 'mine';

/** Khóa gốc của dữ liệu từng loại: đổi tag thì tải lại cả loại đó. */
const TAG_ROOT_KEY: Record<TagKind, readonly unknown[]> = { task: TASKS_KEY };

/**
 * Đường dẫn API danh sách tag, một tag.
 * @param kind   loại tag
 * @param scope  của nhóm nào; 'mine' = của tôi
 * @returns      listPath; itemPath(id)
 */
function tagApi(kind: TagKind, scope: TagScope) {
  return scope === 'mine'
    ? { listPath: myTagsPath(kind), itemPath: (tagId: string) => myTagPath(kind, tagId) }
    : { listPath: teamTagsPath(scope.teamId, kind), itemPath: (tagId: string) => teamTagPath(scope.teamId, kind, tagId) };
}

/**
 * Khóa lưu tạm của một danh sách tag.
 * @param kind   loại tag
 * @param scope  của nhóm nào; 'mine' = của tôi
 * @returns      khóa TanStack Query
 */
const tagsKey = (kind: TagKind, scope: TagScope) => [...TAG_ROOT_KEY[kind], 'tags', scope === 'mine' ? scope : scope.teamId] as const;

/**
 * Tag của một nhóm / của tôi, kèm số mục mình thấy được có từng tag, sửa được không.
 * @param kind     loại tag
 * @param scope    của nhóm nào; 'mine' = của tôi
 * @param enabled  false: chưa tải
 * @returns        kết quả useQuery
 */
export function useTags(kind: TagKind, scope: TagScope, enabled = true) {
  return useQuery({ queryKey: tagsKey(kind, scope), queryFn: () => apiFetch<TagListResponse>(tagApi(kind, scope).listPath), enabled });
}

/**
 * Lệnh đổi tag của một loại: xong thì tải lại cả loại.
 * @param kind  loại tag
 * @returns     createTag({ scope, name }) → tag vừa tạo · renameTag({ scope, tagId, name }) · deleteTag({ scope, tagId })
 */
export function useTagMutations(kind: TagKind) {
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: TAG_ROOT_KEY[kind] });
  const createTag = useMutation({
    mutationFn: ({ scope, name }: { scope: TagScope; name: string }) => apiFetch<Tag>(tagApi(kind, scope).listPath, { method: 'POST', body: JSON.stringify({ name }) }),
    onSuccess,
  });
  const renameTag = useMutation({
    mutationFn: ({ scope, tagId, name }: { scope: TagScope; tagId: string; name: string }) =>
      apiFetch<Tag>(tagApi(kind, scope).itemPath(tagId), { method: 'PUT', body: JSON.stringify({ name }) }),
    onSuccess,
  });
  const deleteTag = useMutation({
    mutationFn: ({ scope, tagId }: { scope: TagScope; tagId: string }) => apiFetch<void>(tagApi(kind, scope).itemPath(tagId), { method: 'DELETE' }),
    onSuccess,
  });
  return { createTag, renameTag, deleteTag };
}

/**
 * Đặt tag của tôi cho một việc: mutateAsync({ taskId, tags }) → việc sau khi đổi (tên mới thì máy chủ tạo tag của tôi).
 * @returns  kết quả useMutation
 */
export function useSetMyTaskTags() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, tags }: { taskId: number; tags: readonly TagInput[] }) => apiFetch<TaskDetail>(taskMyTagsPath(taskId), { method: 'PUT', body: JSON.stringify({ tags }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TASKS_KEY }),
  });
}
