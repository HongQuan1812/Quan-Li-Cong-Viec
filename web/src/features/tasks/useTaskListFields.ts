/* Các cột của thanh công cụ Danh sách công việc (taskListFields của shared) theo trang: cột Nhóm ở Việc của tôi, Chờ duyệt ở cột Trạng thái khi được thấy,
   lựa chọn cột Nhóm công việc lấy từ khung Theo nhóm công việc (cùng lưu tạm, không tải thêm). */
import { useMemo } from 'react';
import { taskListFields } from '@qlcv/shared';
import { useTaskStats, type TaskListScope } from '../../api/tasks';
import { useWorkGroups } from '../../api/workGroups';

/**
 * Các cột của Danh sách công việc.
 * @param scope  danh sách nào
 * @returns      các cột (giữ nguyên tham chiếu khi dữ liệu không đổi)
 */
export function useTaskListFields(scope: TaskListScope) {
  const showsProposed = useTaskStats(scope).data?.showsProposed ?? false;
  const workGroups = useWorkGroups(scope).data?.workGroups;
  const mine = scope === 'mine';
  return useMemo(
    () => taskListFields({ mine, showsProposed, workGroups: (workGroups ?? []).map((workGroup) => ({ value: workGroup.id, label: workGroup.name })) }),
    [mine, showsProposed, workGroups],
  );
}
