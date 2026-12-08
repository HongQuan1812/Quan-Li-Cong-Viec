/* Xóa đoạn trích có Hoàn tác (docs 09): đoạn ẩn ngay, chờ 10 giây ở thanh Hoàn tác của hệ thống rồi mới gửi.
   Dùng ở Trình Preview và mục Nguồn của trang việc. */
import { CITE_MESSAGES, type Cite } from '@qlcv/shared';
import { useRemoveCite } from '../../api/cites';
import { useToast } from '../../components/Toast';
import { useUndoable } from '../undo/UndoProvider';

/**
 * Khóa của đoạn trích ở thanh Hoàn tác.
 * @param citeId  id đoạn trích
 * @returns       vd 'cite:c1'
 */
const citeKey = (citeId: string) => `cite:${citeId}`;

/**
 * Xóa đoạn trích có Hoàn tác.
 * @returns  remove: hẹn xóa một đoạn · isRemoving: đoạn đang chờ xóa (ẩn đi)
 */
export function useCiteRemover() {
  const toast = useToast();
  const undoable = useUndoable();
  const { mutate } = useRemoveCite();
  return {
    /**
     * Xóa đoạn trích: ẩn ngay, chờ 10 giây rồi mới gửi (đóng Trình Preview, rời trang vẫn gửi); Hoàn tác thì đoạn hiện lại.
     * @param cite  đoạn trích
     */
    remove: (cite: Cite) =>
      undoable.run({
        key: citeKey(cite.id),
        message: 'Xóa đoạn trích',
        perform: () =>
          mutate(cite.id, {
            onSuccess: () => toast(CITE_MESSAGES.removed, 'success'),
            onError: (error) => toast(error instanceof Error ? error.message : CITE_MESSAGES.forbidden, 'error'),
          }),
      }),
    /**
     * Đoạn trích đang chờ xóa không.
     * @param citeId  id đoạn trích
     * @returns       true: đang chờ (ẩn đi)
     */
    isRemoving: (citeId: string) => undoable.isPending(citeKey(citeId)),
  };
}
