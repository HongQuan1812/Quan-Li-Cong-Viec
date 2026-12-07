/* Ô chọn Nhóm công việc của tôi ở mục Thông tin chung của trang việc (myWgSelect của bản mẫu): nhóm công việc riêng của mình, chỉ mình thấy;
   gắn cho việc nào mình xem được cũng được. Dòng đầu "Chưa có", dòng cuối "+ Tạo nhóm công việc mới…" (mở hộp Tạo nhóm công việc của tôi, tạo xong thì gắn luôn).
   Đổi xong chờ 10 giây hoàn tác rồi mới gửi; trong lúc chờ ô hiện lựa chọn mới và khóa lại. */
import { useState } from 'react';
import type { TaskSummary, WorkGroup } from '@qlcv/shared';
import { useWorkGroups } from '../../api/workGroups';
import { useWorkGroupActions, myWorkGroupUndoKey } from '../../features/tasks/useWorkGroupActions';
import { WorkGroupDialog } from '../../features/tasks/WorkGroupDialog';
import { useUndoable } from '../../features/undo/UndoProvider';
import styles from './MyWorkGroupSelect.module.css';

/** Giá trị của dòng "+ Tạo nhóm công việc mới…" (không phải id nhóm công việc nào). */
const NEW_VALUE = '_new';

/** Lựa chọn đang chờ gửi: nhóm có sẵn (id; '' = Chưa có) · nhóm mới tạo (tên). */
type PendingChoice = { id: string } | { name: string };

/**
 * Ô chọn Nhóm công việc của tôi.
 * @param task  việc đang xem
 * @returns     ô chọn (kèm hộp tạo nhóm mới)
 */
export function MyWorkGroupSelect({ task }: { task: TaskSummary }) {
  const workGroups = useWorkGroups('mine').data?.workGroups ?? [];
  const { scheduleSetMine, scheduleCreateMine } = useWorkGroupActions();
  const pending = useUndoable().isPending(myWorkGroupUndoKey(task.id));
  const [choice, setChoice] = useState<PendingChoice>({ id: '' });
  const [creating, setCreating] = useState(false);

  // Đang chờ gửi thì hiện lựa chọn mới; nhóm đang gắn chưa có trong danh sách (đang tải) vẫn hiện tên
  const shown = pending ? choice : { id: task.myWorkGroup?.id ?? '' };
  const options: WorkGroup[] = [...workGroups];
  if (task.myWorkGroup && !options.some((workGroup) => workGroup.id === task.myWorkGroup!.id)) options.push(task.myWorkGroup);

  /**
   * Chọn một dòng: tạo mới thì mở hộp; còn lại hẹn gắn / bỏ.
   * @param value  id nhóm công việc · '' = Chưa có · NEW_VALUE
   */
  function choose(value: string) {
    if (value === NEW_VALUE) {
      setCreating(true);
      return;
    }
    setChoice({ id: value });
    scheduleSetMine(task, workGroups.find((workGroup) => workGroup.id === value) ?? null);
  }

  return (
    <>
      <select
        className={styles.select}
        aria-label="Nhóm công việc của tôi (chỉ mình bạn thấy)"
        title={pending ? 'Đang chờ gửi, bấm Hoàn tác để đổi lại' : 'Chỉ mình bạn thấy'}
        value={'id' in shown ? shown.id : NEW_VALUE}
        disabled={pending}
        onChange={(event) => choose(event.target.value)}
      >
        <option value="">Chưa có</option>
        {options.map((workGroup) => (
          <option key={workGroup.id} value={workGroup.id}>
            {workGroup.name}
          </option>
        ))}
        <option value={NEW_VALUE}>{'name' in shown ? shown.name : '+ Tạo nhóm công việc mới…'}</option>
      </select>
      <WorkGroupDialog
        open={creating}
        mine
        workGroup={null}
        existing={workGroups}
        onClose={() => setCreating(false)}
        onSubmit={(name) => {
          setChoice({ name });
          scheduleCreateMine(task, name);
        }}
      />
    </>
  );
}
