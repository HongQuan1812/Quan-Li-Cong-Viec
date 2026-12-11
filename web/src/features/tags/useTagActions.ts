/* Thao tác với danh sách tag chờ 10 giây hoàn tác rồi mới gửi (như change() của bản mẫu): tạo, đổi tên, xóa (khung tag (Tag công việc, Tag nguồn)).
   Trong lúc chờ dòng mờ đi; xong hoặc hoàn tác thì dòng chớp sáng. */
import { TAG_MESSAGES, type Tag, type TagKind } from '@qlcv/shared';
import { useTagMutations, type TagScope } from '../../api/tags';
import { useToast } from '../../components/Toast';
import { flash } from '../../lib/flash';
import { useUndoable } from '../undo/UndoProvider';

/**
 * Khóa chờ / chớp sáng của một tag.
 * @param kind   loại tag
 * @param scope  của nhóm nào; 'mine' = của tôi
 * @param tagId  id tag (đang tạo: 'moi:<tên>')
 * @returns      vd 'tag:task:t1:t1-tag1'
 */
export const tagUndoKey = (kind: TagKind, scope: TagScope, tagId: string) => `tag:${kind}:${scope === 'mine' ? scope : scope.teamId}:${tagId}`;

/**
 * Hẹn giờ một thao tác: xong thì báo, dòng chớp sáng; lỗi thì báo đỏ; hoàn tác thì dòng chớp sáng.
 * @returns  schedule(key, message, send, doneMessage): send trả về khóa dòng cần chớp khi xong, không có thì chớp key
 */
export function useScheduleTagChange() {
  const toast = useToast();
  const undoable = useUndoable();
  return (key: string, message: string, send: () => Promise<string | void>, doneMessage: string) =>
    undoable.run({
      key,
      message,
      perform: async () => {
        try {
          const flashKey = await send();
          toast(doneMessage, 'success');
          flash([flashKey ?? key]);
        } catch (error) {
          toast(error instanceof Error ? error.message : TAG_MESSAGES[422], 'error');
        }
      },
      onUndo: () => flash([key]),
    });
}

/**
 * Lệnh có hẹn giờ với một danh sách tag.
 * @param kind   loại tag
 * @param scope  của nhóm nào; 'mine' = của tôi
 * @param unit   đơn vị mục trong câu báo xóa, vd "việc"
 * @returns      scheduleCreate, scheduleRename, scheduleDelete
 */
export function useTagActions(kind: TagKind, scope: TagScope, unit: string) {
  const schedule = useScheduleTagChange();
  const { createTag, renameTag, deleteTag } = useTagMutations(kind);
  const keyOf = (tagId: string) => tagUndoKey(kind, scope, tagId);

  return {
    /** Tạo tag. */
    scheduleCreate: (name: string) =>
      schedule(keyOf(`moi:${name}`), `Tạo tag “${name}”`, async () => keyOf((await createTag.mutateAsync({ scope, name })).id), TAG_MESSAGES.created(name)),
    /** Đổi tên tag. */
    scheduleRename: (tag: Tag, name: string) =>
      schedule(keyOf(tag.id), `Đổi tên tag “${tag.name}”`, async () => void (await renameTag.mutateAsync({ scope, tagId: tag.id, name })), TAG_MESSAGES.renamed(name)),
    /**
     * Xóa tag: các mục chỉ bỏ tag đó.
     * @param count  số mục đang có tag (ghi vào câu báo)
     */
    scheduleDelete: (tag: Tag, count: number) =>
      schedule(keyOf(tag.id), `Xóa tag “${tag.name}”`, async () => void (await deleteTag.mutateAsync({ scope, tagId: tag.id })), TAG_MESSAGES.deleted(tag.name, count, unit)),
  };
}
