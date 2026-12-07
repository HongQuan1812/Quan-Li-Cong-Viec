/* Thao tác của người theo dõi, người thực hiện với việc: chờ 10 giây hoàn tác rồi mới gửi (docs 09, change() của bản mẫu).
   Hộp chờ ghi việc gì (như bản mẫu: câu báo bỏ chữ "Đã"); xong thì báo, dòng việc ở danh sách chớp sáng; hoàn tác cũng chớp (vẫn như cũ).
   Trang việc (nút ở đầu trang) dùng; ô tích ở danh sách việc (4b4) dùng lại. Thêm ở 4b3: Báo xong phần việc, Xác nhận hoàn thành. */
import { TASK_MESSAGES, type TaskAcceptRole, type TaskSummary } from '@qlcv/shared';
import { useAcceptTask } from '../../api/tasks';
import { useToast } from '../../components/Toast';
import { flash } from '../../lib/flash';
import { useUndoable } from '../undo/UndoProvider';
import { taskKey } from './TaskRow';

/**
 * Lệnh thao tác với việc có hẹn giờ 10 giây.
 * @returns  scheduleAccept: tiếp nhận · isPending: việc đó đang chờ một thao tác không
 */
export function useTaskActions() {
  const toast = useToast();
  const undoable = useUndoable();
  const acceptTask = useAcceptTask();

  /**
   * Tiếp nhận phần của mình: xong thì báo, dòng việc chớp; lỗi thì báo câu của máy chủ.
   * @param task  việc Đã giao
   * @param role  phần tiếp nhận: theo dõi / thực hiện
   */
  function scheduleAccept(task: TaskSummary, role: TaskAcceptRole) {
    const key = taskKey(task.id);
    undoable.run({
      key,
      message: 'Tiếp nhận công việc',
      perform: async () => {
        try {
          await acceptTask.mutateAsync({ taskId: task.id, role });
          toast(TASK_MESSAGES.accepted, 'success');
          flash([key]);
        } catch (error) {
          toast(error instanceof Error ? error.message : TASK_MESSAGES[422], 'error');
        }
      },
      onUndo: () => flash([key]),
    });
  }

  return { scheduleAccept, isPending: (taskId: number) => undoable.isPending(taskKey(taskId)) };
}
