/* Các cột của thanh công cụ Danh sách công việc (taskListFields của shared) theo trang: cột Nhóm ở Việc của tôi, Chờ duyệt ở cột Trạng thái khi được thấy,
   lựa chọn cột Nhóm công việc lấy từ khung Theo nhóm công việc (cùng lưu tạm, không tải thêm). */
import { useMemo } from 'react';
import { taskListFields } from '@qlcv/shared';
import { scopeTeamId, useTaskStats, type TaskListScope } from '../../api/tasks';
import { useWorkGroups } from '../../api/workGroups';

/**
 * Các cột của Danh sách công việc.
 * @param scope  danh sách nào
 * @returns      các cột (giữ nguyên tham chiếu khi dữ liệu không đổi)
 */
export function useTaskListFields(scope: TaskListScope) {
  const showsProposed = useTaskStats(scope).data?.showsProposed ?? false;
  // Việc của tôi, Công việc gắn nguồn này: cột như Việc của tôi (cột Nhóm, nhóm công việc của tôi)
  const teamId = scopeTeamId(scope);
  const workGroups = useWorkGroups(teamId ? { teamId } : 'mine').data?.workGroups;
  const mine = !teamId;
  return useMemo(
    () => taskListFields({ mine, showsProposed, workGroups: (workGroups ?? []).map((workGroup) => ({ value: workGroup.id, label: workGroup.name })) }),
    [mine, showsProposed, workGroups],
  );
}
