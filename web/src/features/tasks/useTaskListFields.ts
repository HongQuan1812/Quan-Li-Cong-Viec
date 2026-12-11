/* Các cột của thanh công cụ Danh sách công việc (taskListFields của shared) theo trang: cột Nhóm ở Việc của tôi, Chờ duyệt ở cột Trạng thái khi được thấy,
   lựa chọn cột Tag lấy từ khung Tag công việc (cùng lưu tạm, không tải thêm). */
import { useMemo } from 'react';
import { taskListFields } from '@qlcv/shared';
import { useTags } from '../../api/tags';
import { scopeTeamId, useTaskStats, type TaskListScope } from '../../api/tasks';

/**
 * Các cột của Danh sách công việc.
 * @param scope  danh sách nào
 * @returns      các cột (giữ nguyên tham chiếu khi dữ liệu không đổi)
 */
export function useTaskListFields(scope: TaskListScope) {
  const showsProposed = useTaskStats(scope).data?.showsProposed ?? false;
  // Việc của tôi, Công việc gắn nguồn này: cột như Việc của tôi (cột Nhóm, tag của tôi)
  const teamId = scopeTeamId(scope);
  const tags = useTags('task', teamId ? { teamId } : 'mine').data?.tags;
  const mine = !teamId;
  return useMemo(() => taskListFields({ mine, showsProposed, tags: (tags ?? []).map((tag) => ({ value: tag.id, label: tag.name })) }), [mine, showsProposed, tags]);
}
