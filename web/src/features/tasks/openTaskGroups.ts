/* Các nhóm đang mở của danh sách việc (Cần thực hiện, Quá hạn…), dùng chung mọi danh sách, nhớ tới khi tải lại trang.
   Thêm việc, Chốt người xong thì mở nhóm chứa việc vừa đổi (revealTasks) để dòng việc vẽ ra, cuộn tới và chớp được. */
import { taskListGroupOf, vietnamNow, type TaskListGroup, type TaskSummary } from '@qlcv/shared';
import { createKeyStore } from '../../lib/keyStore';
import { flash } from '../../lib/flash';
import { taskKey } from './taskKey';

/** Các nhóm đang mở. */
export const openTaskGroups = createKeyStore();

/**
 * Mở nhóm chứa các việc vừa thêm / vừa đổi (các nhóm khác giữ nguyên), cuộn tới việc đầu và chớp các dòng việc.
 * @param tasks   việc sau khi đổi (trạng thái mới)
 * @param userId  người đang xem (nhóm Riêng bạn tính theo người xem)
 */
export function revealTasks(tasks: readonly TaskSummary[], userId: string): void {
  const now = vietnamNow();
  const groups: TaskListGroup[] = tasks.map((task) => taskListGroupOf(task, userId, now));
  openTaskGroups.add(groups);
  flash(
    tasks.map((task) => taskKey(task.id)),
    true,
  );
}
