/* Ô Tag của tôi ở mục Thông tin chung của trang việc (myWgSelect của bản mẫu, nay chọn nhiều; docs 04, mục Tag công việc): tag riêng của mình, chỉ mình thấy;
   gắn cho việc nào mình xem được cũng được, gõ tên mới là tạo tag của tôi. Cách sửa, chờ 10 giây: ItemTagsField. */
import type { TaskSummary } from '@qlcv/shared';
import { useSetMyTaskTags, useTags } from '../../api/tags';
import { ItemTagsField } from '../../features/tags/ItemTagsField';

/**
 * Ô Tag của tôi.
 * @param task  việc đang xem
 * @returns     ô Tag
 */
export function MyTaskTagsField({ task }: { task: TaskSummary }) {
  const choices = useTags('task', 'mine').data?.tags ?? [];
  const setMyTaskTags = useSetMyTaskTags();
  return (
    <ItemTagsField
      undoKey={`tag-cua-toi:task:${task.id}`}
      current={task.myTags}
      choices={choices}
      canCreate
      label="Tag của tôi (chỉ mình bạn thấy)"
      placeholder="Thêm tag của bạn…"
      hint="Chỉ mình bạn thấy"
      pendingMessage="Lưu tag của bạn cho việc này"
      save={(tags) => setMyTaskTags.mutateAsync({ taskId: task.id, tags })}
    />
  );
}
