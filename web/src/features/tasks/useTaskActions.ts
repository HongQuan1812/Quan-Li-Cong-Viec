/* Thao tác của người theo dõi, người thực hiện với việc: chờ 10 giây hoàn tác rồi mới gửi (docs 09, change() của bản mẫu).
   Hộp chờ ghi việc gì (như bản mẫu: câu báo bỏ chữ "Đã"); xong thì báo, dòng việc ở danh sách chớp sáng; hoàn tác cũng chớp (vẫn như cũ).
   Trang việc (nút ở đầu trang: Tiếp nhận, Đã đọc, Đăng kí / Hủy đăng kí; hàng nút ở đáy, hộp Sửa, Đổi người, Thêm báo cáo tiến độ, nút Xóa) dùng; ô tích ở danh sách việc dùng lại (hết giờ thì dòng thu lại rồi mới gửi, như bản mẫu).
   Xóa: lúc chờ thì nút Xóa đổi thành "Đang chờ xóa"; xóa xong mà còn đang ở trang của việc đó thì về trang trước (như bản mẫu). */
import { useNavigate } from 'react-router';
import { TAG_MESSAGES, TASK_MESSAGES, type AddTaskReportRequest, type EditTaskRequest, type TagInput, type TaskAcceptRole, type TaskPeople, type TaskSummary, type TaskTick } from '@qlcv/shared';
import {
  useAcceptTask,
  useAddTaskReport,
  useCompleteTask,
  useDeleteTask,
  useEditTask,
  useFinishTask,
  useMarkTaskRead,
  useReassignTask,
  useRegisterTask,
  useUnregisterTask,
} from '../../api/tasks';
import { useSaveTaskCites } from '../../api/cites';
import { useSetMyTaskTags } from '../../api/tags';
import { taskPagePath } from '../../app/paths';
import { useToast } from '../../components/Toast';
import { flash } from '../../lib/flash';
import { createKeyStore } from '../../lib/keyStore';
import { ROW_LEAVE_MS, leaveRow, stayRow } from '../../lib/rowLeave';
import { useCreateGroupFromForm } from '../source-groups/useSourceGroupActions';
import { useUndoable } from '../undo/UndoProvider';
import { taskKey } from './taskKey';
import { saveTaskSources, taskCiteInputsOf, type TaskSourceDraft } from './taskSourceDraft';
import { useCreateSourceFromForm } from '../sources/useCreateSourceFromForm';

/**
 * Tên hộp chờ từ câu báo xong (như change() của bản mẫu): bỏ chữ "Đã" đầu câu.
 * @param doneMessage  câu báo xong, vd 'Đã tiếp nhận công việc'
 * @returns            vd 'Tiếp nhận công việc'
 */
function pendingTitle(doneMessage: string): string {
  const rest = doneMessage.replace(/^Đã\s+/, '');
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** Các việc đang chờ xóa (khóa taskKey). */
const deleting = createKeyStore();

/**
 * Việc có đang chờ xóa không (nút Xóa đổi thành "Đang chờ xóa").
 * @param taskId  id việc
 * @returns       true khi đang chờ xóa
 */
export const useTaskDeleting = (taskId: number) => deleting.useHas(taskKey(taskId));

/**
 * Lệnh thao tác với việc có hẹn giờ 10 giây.
 * @returns  scheduleAccept: tiếp nhận · scheduleFinish: báo xong phần việc · scheduleComplete: xác nhận hoàn thành · scheduleTick: thao tác của ô tích ở danh sách ·
 *           scheduleRegister / scheduleUnregister: đăng kí / hủy đăng kí · scheduleMarkRead: Đã đọc ·
 *           scheduleEdit: sửa · scheduleReassign: đổi người · scheduleReport: gửi báo cáo tiến độ · scheduleDelete: xóa ·
 *           isPending: việc đó đang chờ một thao tác không
 */
export function useTaskActions() {
  const toast = useToast();
  const undoable = useUndoable();
  const acceptTask = useAcceptTask();
  const finishTask = useFinishTask();
  const completeTask = useCompleteTask();
  const editTask = useEditTask();
  const createSource = useCreateSourceFromForm().create;
  const createGroup = useCreateGroupFromForm();
  const saveTaskCites = useSaveTaskCites();
  const setMyTaskTags = useSetMyTaskTags();
  const reassignTask = useReassignTask();
  const addTaskReport = useAddTaskReport();
  const deleteTask = useDeleteTask();
  const registerTask = useRegisterTask();
  const unregisterTask = useUnregisterTask();
  const markTaskRead = useMarkTaskRead();
  const navigate = useNavigate();

  /**
   * Hẹn một thao tác: hết 10 giây thì gửi, xong thì báo, dòng việc chớp; lỗi thì báo câu của máy chủ.
   * @param task         việc
   * @param doneMessage  câu báo xong (tên hộp chờ lấy từ câu này)
   * @param send         gửi lên máy chủ
   * @param fromList     bấm từ ô tích ở danh sách: hết giờ thì dòng thu lại rồi mới gửi, gửi xong việc hiện ở nhóm mới
   * @param marks        tập khóa ghi việc đang chờ thao tác này (vd đang chờ xóa); xong hoặc hoàn tác thì bỏ
   */
  function schedule(task: TaskSummary, doneMessage: string, send: () => Promise<unknown>, fromList = false, marks?: ReturnType<typeof createKeyStore>) {
    const key = taskKey(task.id);
    // Việc đang chờ thao tác khác thì run không nhận: không ghi dấu
    if (!undoable.isPending(key)) marks?.add([key]);
    undoable.run({
      key,
      message: pendingTitle(doneMessage),
      perform: async () => {
        try {
          if (fromList) {
            leaveRow(key);
            await new Promise((resolve) => setTimeout(resolve, ROW_LEAVE_MS));
          }
          await send();
          toast(doneMessage, 'success');
          flash([key]);
        } catch (error) {
          toast(error instanceof Error ? error.message : TASK_MESSAGES[422], 'error');
        } finally {
          stayRow(key);
          marks?.remove([key]);
        }
      },
      onUndo: () => {
        marks?.remove([key]);
        flash([key]);
      },
    });
  }

  return {
    /** Tiếp nhận phần của mình (theo dõi / thực hiện) ở việc Đã giao. */
    scheduleAccept: (task: TaskSummary, role: TaskAcceptRole) => schedule(task, TASK_MESSAGES.accepted, () => acceptTask.mutateAsync({ taskId: task.id, role })),
    /** Báo xong phần việc của mình ở việc Đang làm. */
    scheduleFinish: (task: TaskSummary) => schedule(task, TASK_MESSAGES.finished, () => finishTask.mutateAsync(task.id)),
    /** Xác nhận hoàn thành (người theo dõi, mọi người đã báo xong). */
    scheduleComplete: (task: TaskSummary) => schedule(task, TASK_MESSAGES.completed, () => completeTask.mutateAsync(task.id)),
    /** Bấm ô tích ở danh sách (taskTickOf): báo xong · xác nhận hoàn thành · cả hai (người thực hiện cuối cùng kiêm người theo dõi, máy chủ báo xong luôn). */
    scheduleTick: (task: TaskSummary, action: NonNullable<TaskTick['action']>) => {
      if (action === 'finish') schedule(task, TASK_MESSAGES.finished, () => finishTask.mutateAsync(task.id), true);
      else schedule(task, action === 'both' ? TASK_MESSAGES.markedDone : TASK_MESSAGES.completed, () => completeTask.mutateAsync(task.id), true);
    },
    /** Đăng kí việc đang mở đăng kí. */
    scheduleRegister: (task: TaskSummary) => schedule(task, TASK_MESSAGES.registered, () => registerTask.mutateAsync(task.id)),
    /** Hủy đăng kí (vẫn tính là đã đọc). */
    scheduleUnregister: (task: TaskSummary) => schedule(task, TASK_MESSAGES.unregistered, () => unregisterTask.mutateAsync(task.id)),
    /** Đã đọc: báo đã biết việc, chưa đăng kí. */
    scheduleMarkRead: (task: TaskSummary) => schedule(task, TASK_MESSAGES.markedRead, () => markTaskRead.mutateAsync(task.id)),
    /**
     * Sửa việc (hộp Sửa công việc): lưu việc, rồi Tag cá nhân (nếu có đổi).
     * @param taskInput     các ô; người chỉ đổi được tag: null (chỉ lưu Tag cá nhân)
     * @param sourceDraft   ô Nguồn (form có ô Nguồn): hết giờ mới lưu nguồn / tổ hợp mới (nếu có), rồi gửi các nguồn, tổ hợp; không có ô Nguồn: null, giữ nguyên
     * @param personalTags  Tag cá nhân mới; không đổi: null
     */
    scheduleEdit: (task: TaskSummary, taskInput: EditTaskRequest | null, sourceDraft: TaskSourceDraft | null, personalTags: TagInput[] | null) =>
      schedule(task, taskInput ? TASK_MESSAGES.saved : TAG_MESSAGES.saved, async () => {
        if (taskInput) {
          // Nguồn mới lưu trước; sửa việc xong thì lưu đoạn trích nháp (chỉ đoạn của nguồn việc gắn)
          const saved = sourceDraft && (await saveTaskSources(sourceDraft, { createSource, createGroup: createGroup.create }));
          const edited = await editTask.mutateAsync({
            taskId: task.id,
            taskInput: { ...taskInput, sourceIds: saved?.sourceIds ?? null, groupId: saved?.groupId ?? null, file: saved?.file ?? null },
            upload: saved?.upload ?? null,
          });
          const cites = sourceDraft && saved && taskCiteInputsOf(sourceDraft, saved, edited.file?.id ?? null);
          if (cites) await saveTaskCites.mutateAsync({ taskId: task.id, body: { cites } });
        }
        if (personalTags) await setMyTaskTags.mutateAsync({ taskId: task.id, tags: personalTags });
      }),
    /** Đổi người của việc đã giao (hộp Đổi người). */
    scheduleReassign: (task: TaskSummary, people: TaskPeople) => schedule(task, TASK_MESSAGES.reassigned, () => reassignTask.mutateAsync({ taskId: task.id, people })),
    /** Gửi báo cáo tiến độ (hộp Thêm báo cáo tiến độ): nội dung, tệp đính kèm. */
    scheduleReport: (task: TaskSummary, reportInput: AddTaskReportRequest, files: readonly File[]) =>
      schedule(task, TASK_MESSAGES.reported, () => addTaskReport.mutateAsync({ taskId: task.id, reportInput, files })),
    /**
     * Xóa việc; xóa xong mà còn ở trang của việc đó thì sang trang khác.
     * @param leaveTo  đường dẫn sang khi đang ở trang việc, vd trang Phân công của nhóm
     */
    scheduleDelete: (task: TaskSummary, leaveTo: string) =>
      schedule(
        task,
        TASK_MESSAGES.deleted,
        async () => {
          await deleteTask.mutateAsync(task.id);
          if (window.location.hash.slice(1) === taskPagePath(task.id)) navigate(leaveTo);
        },
        false,
        deleting,
      ),
    isPending: (taskId: number) => undoable.isPending(taskKey(taskId)),
  };
}
