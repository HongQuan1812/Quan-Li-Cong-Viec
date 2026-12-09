/* Xóa nguồn, tổ hợp (docs 06, mục Xóa) chờ 10 giây hoàn tác rồi mới gửi (docs 09), như xóa việc:
   lúc chờ thì nút Xóa đổi thành "Đang chờ xóa", dòng / thẻ mờ đi; xóa xong mà còn ở trang của nó thì về trang trước. */
import { useNavigate } from 'react-router';
import { SOURCE_GROUP_MESSAGES, SOURCE_MESSAGES } from '@qlcv/shared';
import { useDeleteSourceGroup } from '../../api/sourceGroups';
import { useDeleteSource } from '../../api/sources';
import { sourceGroupPagePath, sourcePagePath } from '../../app/paths';
import { useToast } from '../../components/Toast';
import { createKeyStore } from '../../lib/keyStore';
import { useUndoable } from '../undo/UndoProvider';

/** Nguồn, tổ hợp đang chờ xóa (khóa itemKey). */
const deleting = createKeyStore();

/** Loại thứ xóa được ở đây. */
type ItemKind = 'source' | 'group';

/**
 * Khóa của một nguồn / tổ hợp trong tập đang chờ xóa và ở thanh Hoàn tác.
 * @param kind  nguồn hay tổ hợp
 * @param id    id
 * @returns     vd 'xoa-source:s1'
 */
const itemKey = (kind: ItemKind, id: string) => `xoa-${kind}:${id}`;

/**
 * Nguồn / tổ hợp có đang chờ xóa không.
 * @param kind  nguồn hay tổ hợp
 * @param id    id
 * @returns     true khi đang chờ xóa
 */
export const useItemDeleting = (kind: ItemKind, id: string) => deleting.useHas(itemKey(kind, id));

/**
 * Lệnh xóa nguồn / tổ hợp có hẹn giờ 10 giây.
 * @returns  scheduleDelete(kind, item, leaveTo): leaveTo là trang sang khi đang ở trang của nó (trang trước); ở danh sách: bỏ trống
 */
export function useItemDelete() {
  const toast = useToast();
  const undoable = useUndoable();
  const navigate = useNavigate();
  const deleteSource = useDeleteSource();
  const deleteGroup = useDeleteSourceGroup();

  /**
   * Hẹn xóa.
   * @param kind     nguồn hay tổ hợp
   * @param item     id, tên (cho dòng hoàn tác)
   * @param leaveTo  trang sang khi xóa xong mà còn ở trang của nó
   */
  return function scheduleDelete(kind: ItemKind, item: { id: string; title: string }, leaveTo?: string) {
    const key = itemKey(kind, item.id);
    const [messages, send, pagePath] =
      kind === 'source'
        ? [SOURCE_MESSAGES, () => deleteSource.mutateAsync(item.id), sourcePagePath(item.id)]
        : [SOURCE_GROUP_MESSAGES, () => deleteGroup.mutateAsync(item.id), sourceGroupPagePath(item.id)];
    if (undoable.isPending(key)) return;
    deleting.add([key]);
    undoable.run({
      key,
      message: `Xóa ${kind === 'source' ? 'nguồn' : 'tổ hợp'} ${item.title}`,
      perform: async () => {
        try {
          await send();
          toast(messages.deleted, 'success');
          if (leaveTo && window.location.hash.slice(1) === pagePath) navigate(leaveTo);
        } catch (error) {
          toast(error instanceof Error ? error.message : messages[422], 'error');
        } finally {
          deleting.remove([key]);
        }
      },
      onUndo: () => deleting.remove([key]),
    });
  };
}
