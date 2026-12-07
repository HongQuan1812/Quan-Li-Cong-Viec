/* Thao tác của người theo dõi, người thực hiện với việc: chờ 10 giây hoàn tác rồi mới gửi (docs 09, change() của bản mẫu).
   Hộp chờ ghi việc gì (như bản mẫu: câu báo bỏ chữ "Đã"); xong thì báo, dòng việc ở danh sách chớp sáng; hoàn tác cũng chớp (vẫn như cũ).
   Trang việc (nút ở đầu trang, hàng nút ở đáy) dùng; ô tích ở danh sách việc (4b4) dùng lại. */
import { TASK_MESSAGES, type TaskAcceptRole, type TaskSummary } from '@qlcv/shared';
import { useAcceptTask, useCompleteTask, useFinishTask } from '../../api/tasks';
import { useToast } from '../../components/Toast';
import { flash } from '../../lib/flash';
import { useUndoable } from '../undo/UndoProvider';
import { taskKey } from './TaskRow';

/**
 * Tên hộp chờ từ câu báo xong (như change() của bản mẫu): bỏ chữ "Đã" đầu câu.
 * @param doneMessage  câu báo xong, vd 'Đã tiếp nhận công việc'
 * @returns            vd 'Tiếp nhận công việc'
 */
function pendingTitle(doneMessage: string): string {
  const rest = doneMessage.replace(/^Đã\s+/, '');
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/**
 * Lệnh thao tác với việc có hẹn giờ 10 giây.
 * @returns  scheduleAccept: tiếp nhận · scheduleFinish: báo xong phần việc · scheduleComplete: xác nhận hoàn thành · isPending: việc đó đang chờ một thao tác không
 */
export function useTaskActions() {
  const toast = useToast();
  const undoable = useUndoable();
  const acceptTask = useAcceptTask();
  const finishTask = useFinishTask();
  const completeTask = useCompleteTask();

  /**
   * Hẹn một thao tác: hết 10 giây thì gửi, xong thì báo, dòng việc chớp; lỗi thì báo câu của máy chủ.
   * @param task         việc
   * @param doneMessage  câu báo xong (tên hộp chờ lấy từ câu này)
   * @param send         gửi lên máy chủ
   */
  function schedule(task: TaskSummary, doneMessage: string, send: () => Promise<unknown>) {
    const key = taskKey(task.id);
    undoable.run({
      key,
      message: pendingTitle(doneMessage),
      perform: async () => {
        try {
          await send();
          toast(doneMessage, 'success');
          flash([key]);
        } catch (error) {
          toast(error instanceof Error ? error.message : TASK_MESSAGES[422], 'error');
        }
      },
      onUndo: () => flash([key]),
    });
  }

  return {
    /** Tiếp nhận phần của mình (theo dõi / thực hiện) ở việc Đã giao. */
    scheduleAccept: (task: TaskSummary, role: TaskAcceptRole) => schedule(task, TASK_MESSAGES.accepted, () => acceptTask.mutateAsync({ taskId: task.id, role })),
    /** Báo xong phần việc của mình ở việc Đang làm. */
    scheduleFinish: (task: TaskSummary) => schedule(task, TASK_MESSAGES.finished, () => finishTask.mutateAsync(task.id)),
    /** Xác nhận hoàn thành (người theo dõi, mọi người đã báo xong). */
    scheduleComplete: (task: TaskSummary) => schedule(task, TASK_MESSAGES.completed, () => completeTask.mutateAsync(task.id)),
    isPending: (taskId: number) => undoable.isPending(taskKey(taskId)),
  };
}
