/* Thao tác với nhóm công việc chờ 10 giây hoàn tác rồi mới gửi (như change() của bản mẫu): tạo, đổi tên, xóa (khung Theo nhóm công việc);
   gắn / bỏ nhóm công việc của tôi cho một việc, tạo mới rồi gắn luôn (ô chọn ở trang việc). Trong lúc chờ dòng mờ đi; xong hoặc hoàn tác thì dòng chớp sáng. */
import { WORK_GROUP_MESSAGES, type TaskSummary, type WorkGroup } from '@qlcv/shared';
import type { WorkGroupScope } from '../../api/tasks';
import { useCreateWorkGroup, useDeleteWorkGroup, useRenameWorkGroup, useSetMyWorkGroup } from '../../api/workGroups';
import { useToast } from '../../components/Toast';
import { flash } from '../../lib/flash';
import { useUndoable } from '../undo/UndoProvider';

/**
 * Khóa chờ / chớp sáng của một nhóm công việc.
 * @param scope        của nhóm nào; 'mine' = của tôi
 * @param workGroupId  id nhóm công việc (đang tạo: 'moi:<tên>')
 * @returns            vd 'nhom-cong-viec:t1:t1-wg1'
 */
export const workGroupUndoKey = (scope: WorkGroupScope, workGroupId: string) => `nhom-cong-viec:${scope === 'mine' ? scope : scope.teamId}:${workGroupId}`;

/**
 * Khóa chờ của ô Nhóm công việc của tôi ở trang một việc.
 * @param taskId  id việc
 * @returns       vd 'nhom-cong-viec-cua-toi:5'
 */
export const myWorkGroupUndoKey = (taskId: number) => `nhom-cong-viec-cua-toi:${taskId}`;

/**
 * Lệnh có hẹn giờ với nhóm công việc.
 * @returns  scheduleCreate, scheduleRename, scheduleDelete (một danh sách) · scheduleSetMine, scheduleCreateMine (nhóm công việc của tôi của một việc)
 */
export function useWorkGroupActions() {
  const toast = useToast();
  const undoable = useUndoable();
  const createWorkGroup = useCreateWorkGroup();
  const renameWorkGroup = useRenameWorkGroup();
  const deleteWorkGroup = useDeleteWorkGroup();
  const setMyWorkGroup = useSetMyWorkGroup();

  /**
   * Hẹn giờ một thao tác: xong thì báo, dòng chớp sáng; lỗi thì báo đỏ; hoàn tác thì dòng chớp sáng.
   * @param key          khóa chờ / chớp sáng
   * @param message      chữ trên thanh đếm ngược
   * @param send         gọi API; trả về khóa dòng cần chớp khi xong (vd nhóm công việc vừa tạo), không có thì chớp key
   * @param doneMessage  câu báo khi xong
   */
  function schedule(key: string, message: string, send: () => Promise<string | void>, doneMessage: string) {
    undoable.run({
      key,
      message,
      perform: async () => {
        try {
          const flashKey = await send();
          toast(doneMessage, 'success');
          flash([flashKey ?? key]);
        } catch (error) {
          toast(error instanceof Error ? error.message : WORK_GROUP_MESSAGES[422], 'error');
        }
      },
      onUndo: () => flash([key]),
    });
  }

  return {
    /** Tạo nhóm công việc. */
    scheduleCreate: (scope: WorkGroupScope, name: string) =>
      schedule(
        workGroupUndoKey(scope, `moi:${name}`),
        `Tạo nhóm công việc “${name}”`,
        async () => workGroupUndoKey(scope, (await createWorkGroup.mutateAsync({ scope, name })).id),
        WORK_GROUP_MESSAGES.created(name),
      ),
    /** Đổi tên nhóm công việc. */
    scheduleRename: (scope: WorkGroupScope, workGroup: WorkGroup, name: string) =>
      schedule(
        workGroupUndoKey(scope, workGroup.id),
        `Đổi tên nhóm công việc “${workGroup.name}”`,
        async () => void (await renameWorkGroup.mutateAsync({ scope, workGroupId: workGroup.id, name })),
        WORK_GROUP_MESSAGES.renamed(name),
      ),
    /**
     * Xóa nhóm công việc: các việc về Chưa có nhóm công việc.
     * @param taskCount  số việc đang thuộc nhóm (ghi vào câu báo)
     */
    scheduleDelete: (scope: WorkGroupScope, workGroup: WorkGroup, taskCount: number) =>
      schedule(
        workGroupUndoKey(scope, workGroup.id),
        `Xóa nhóm công việc “${workGroup.name}”`,
        async () => void (await deleteWorkGroup.mutateAsync({ scope, workGroupId: workGroup.id })),
        WORK_GROUP_MESSAGES.deleted(workGroup.name, taskCount),
      ),
    /** Gắn (workGroup) / bỏ (null) nhóm công việc của tôi cho một việc. */
    scheduleSetMine: (task: TaskSummary, workGroup: WorkGroup | null) =>
      schedule(
        myWorkGroupUndoKey(task.id),
        workGroup ? `Xếp vào nhóm công việc “${workGroup.name}” của bạn` : 'Bỏ khỏi nhóm công việc của bạn',
        async () => void (await setMyWorkGroup.mutateAsync({ taskId: task.id, workGroupId: workGroup?.id ?? null })),
        workGroup ? WORK_GROUP_MESSAGES.mineSet(workGroup.name) : WORK_GROUP_MESSAGES.mineCleared,
      ),
    /** Tạo nhóm công việc của tôi rồi gắn luôn cho việc (dòng "+ Tạo nhóm công việc mới…" của ô chọn ở trang việc). */
    scheduleCreateMine: (task: TaskSummary, name: string) =>
      schedule(
        myWorkGroupUndoKey(task.id),
        `Tạo nhóm công việc “${name}” của bạn`,
        async () => {
          const created = await createWorkGroup.mutateAsync({ scope: 'mine', name });
          await setMyWorkGroup.mutateAsync({ taskId: task.id, workGroupId: created.id });
        },
        WORK_GROUP_MESSAGES.mineSet(name),
      ),
  };
}
