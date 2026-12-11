/* Ô Tag của tôi ở mục Thông tin chung của trang việc (myWgSelect của bản mẫu, nay chọn nhiều; docs 04, mục Tag công việc): tag riêng của mình, chỉ mình thấy;
   gắn cho việc nào mình xem được cũng được, gõ tên mới là tạo tag của tôi. Gắn / bỏ xong, bấm ra ngoài ô thì chờ 10 giây hoàn tác rồi mới gửi;
   trong lúc chờ ô hiện các tag mới và khóa lại. */
import { useState, type FocusEvent } from 'react';
import { TAG_MESSAGES, type Tag, type TagInput, type TaskSummary } from '@qlcv/shared';
import { useSetMyTaskTags, useTags } from '../../api/tags';
import { TagPicker } from '../../components/TagPicker';
import { useScheduleTagChange } from '../../features/tags/useTagActions';
import { useUndoable } from '../../features/undo/UndoProvider';
import styles from './MyTaskTagsField.module.css';

/**
 * Khóa chờ của ô Tag của tôi ở trang một việc.
 * @param taskId  id việc
 * @returns       vd 'tag-cua-toi:task:5'
 */
const myTaskTagsUndoKey = (taskId: number) => `tag-cua-toi:task:${taskId}`;

/**
 * Khóa so hai cách chọn tag (cùng tag, cùng thứ tự).
 * @param inputs  các tag đã chọn
 * @returns       chuỗi so được
 */
const choiceKey = (inputs: readonly TagInput[]) => JSON.stringify(inputs);

/**
 * Ô Tag của tôi.
 * @param task  việc đang xem
 * @returns     ô Tag
 */
export function MyTaskTagsField({ task }: { task: TaskSummary }) {
  const list = useTags('task', 'mine').data;
  const setMyTaskTags = useSetMyTaskTags();
  const schedule = useScheduleTagChange();
  const key = myTaskTagsUndoKey(task.id);
  const pending = useUndoable().isPending(key);
  // Đang sửa: các tag đang chọn (chưa gửi) · đang chờ gửi: các tag đã hẹn gửi
  const [editing, setEditing] = useState<TagInput[] | null>(null);
  const [sent, setSent] = useState<TagInput[]>([]);
  const current: TagInput[] = task.myTags.map((tag) => ({ id: tag.id }));
  const value = editing ?? (pending ? sent : current);

  // Danh sách để chọn: tag của tôi; tag đang gắn chưa có trong danh sách (đang tải) vẫn hiện tên
  const tags: Tag[] = [...(list?.tags ?? [])];
  for (const tag of task.myTags) if (!tags.some((listed) => listed.id === tag.id)) tags.push(tag);

  /**
   * Con trỏ rời khỏi ô: có đổi thì hẹn gửi sau 10 giây.
   * @param event  sự kiện rời ô (relatedTarget: chỗ con trỏ tới)
   */
  function leave(event: FocusEvent<HTMLDivElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null) || !editing) return;
    setEditing(null);
    if (choiceKey(editing) === choiceKey(current)) return;
    const chosen = editing;
    setSent(chosen);
    schedule(key, 'Lưu tag của bạn cho việc này', async () => void (await setMyTaskTags.mutateAsync({ taskId: task.id, tags: chosen })), TAG_MESSAGES.mineSaved);
  }

  return (
    <div className={styles.field} title={pending ? 'Đang chờ gửi, bấm Hoàn tác để đổi lại' : 'Chỉ mình bạn thấy'} onFocus={() => !pending && !editing && setEditing(current)} onBlur={leave}>
      <TagPicker label="Tag của tôi (chỉ mình bạn thấy)" tags={tags} value={value} onChange={setEditing} canCreate disabled={pending} placeholder="Thêm tag của bạn…" />
    </div>
  );
}
