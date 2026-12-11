/* Ô Tag sửa ngay ở khung Thông tin của trang mục (docs 04, mục Tag công việc · docs 06, mục Tag nguồn): Tag của tôi ở trang việc;
   tag của từng nhóm, Tag của tôi ở trang nguồn, tổ hợp. Gắn / bỏ xong, bấm ra ngoài ô thì chờ 10 giây hoàn tác rồi mới gửi
   (gắn / bỏ nhiều tag chỉ một lần chờ); trong lúc chờ ô hiện các tag mới và khóa lại. Gõ tên mới là tạo tag (khi tạo được). */
import { useState, type FocusEvent } from 'react';
import { TAG_MESSAGES, type Tag, type TagInput } from '@qlcv/shared';
import { TagPicker } from '../../components/TagPicker';
import { useUndoable } from '../undo/UndoProvider';
import { useScheduleTagChange } from './useTagActions';
import styles from './ItemTagsField.module.css';

/**
 * Khóa so hai cách chọn tag (cùng tag, cùng thứ tự).
 * @param inputs  các tag đã chọn
 * @returns       chuỗi so được
 */
const choiceKey = (inputs: readonly TagInput[]) => JSON.stringify(inputs);

interface ItemTagsFieldProps {
  /** khóa chờ 10 giây của ô, vd 'tag-cua-toi:task:5' */
  undoKey: string;
  /** các tag đang gắn */
  current: readonly Tag[];
  /** danh sách để chọn (chưa tải: []) */
  choices: readonly Tag[];
  /** gõ tên mới được (tạo tag) */
  canCreate: boolean;
  /** tên đọc cho trình đọc màn hình */
  label: string;
  placeholder: string;
  /** chữ khi di chuột lúc không chờ gửi */
  hint: string;
  /** câu ở hàng Hoàn tác, vd "Lưu tag của bạn cho việc này" */
  pendingMessage: string;
  /** gửi các tag mới lên máy chủ */
  save: (tags: TagInput[]) => Promise<unknown>;
}

/**
 * Ô Tag sửa ngay.
 * @param props  xem ItemTagsFieldProps
 * @returns      ô Tag
 */
export function ItemTagsField({ undoKey, current, choices, canCreate, label, placeholder, hint, pendingMessage, save }: ItemTagsFieldProps) {
  const schedule = useScheduleTagChange();
  const pending = useUndoable().isPending(undoKey);
  // Đang sửa: các tag đang chọn (chưa gửi) · đang chờ gửi: các tag đã hẹn gửi
  const [editing, setEditing] = useState<TagInput[] | null>(null);
  const [sent, setSent] = useState<TagInput[]>([]);
  const currentInputs: TagInput[] = current.map((tag) => ({ id: tag.id }));
  const value = editing ?? (pending ? sent : currentInputs);

  // Danh sách để chọn; tag đang gắn chưa có trong danh sách (đang tải) vẫn hiện tên
  const tags: Tag[] = [...choices];
  for (const tag of current) if (!tags.some((listed) => listed.id === tag.id)) tags.push(tag);

  /**
   * Con trỏ rời khỏi ô: có đổi thì hẹn gửi sau 10 giây.
   * @param event  sự kiện rời ô (relatedTarget: chỗ con trỏ tới)
   */
  function leave(event: FocusEvent<HTMLDivElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null) || !editing) return;
    setEditing(null);
    if (choiceKey(editing) === choiceKey(currentInputs)) return;
    const chosen = editing;
    setSent(chosen);
    schedule(undoKey, pendingMessage, async () => void (await save(chosen)), TAG_MESSAGES.mineSaved);
  }

  return (
    <div className={styles.field} title={pending ? 'Đang chờ gửi, bấm Hoàn tác để đổi lại' : hint} onFocus={() => !pending && !editing && setEditing(currentInputs)} onBlur={leave}>
      <TagPicker label={label} tags={tags} value={value} onChange={setEditing} canCreate={canCreate} disabled={pending} placeholder={placeholder} />
    </div>
  );
}
