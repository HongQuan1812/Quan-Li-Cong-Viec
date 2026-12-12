/* Dòng "Tag:" ở danh sách (docs 04, mục Tag công việc · docs 06, mục Tag nguồn): dòng việc, dòng nguồn, thẻ tổ hợp.
   Nhãn chỉ có viền, biểu tượng tag cùng màu với tag đó ở khung tag. Nơi gọi chỉ vẽ khi có tag (đỡ tải danh sách tag cho màu). */
import type { Tag, TagKind } from '@qlcv/shared';
import type { TagScope } from '../../api/tags';
import { TagChips } from '../../components/TagChips';
import { useTagColors } from './tagColors';
import styles from './TagLine.module.css';

interface TagLineProps {
  kind: TagKind;
  /** tag của nhóm nào; 'mine' = tag cá nhân */
  scope: TagScope;
  tags: readonly Tag[];
  /** chữ đang tìm, để tô sáng */
  search?: string;
  className?: string;
}

/**
 * Dòng "Tag:" kèm nhãn các tag.
 * @param props  xem TagLineProps
 * @returns      dòng
 */
export function TagLine({ kind, scope, tags, search = '', className = '' }: TagLineProps) {
  const colorOf = useTagColors(kind, scope);
  return (
    <span className={`${styles.line} ${className}`}>
      <b>Tag:</b>
      <TagChips tags={tags} search={search} small title={scope === 'mine' ? 'Tag của riêng bạn' : 'Tag'} colorOf={colorOf} />
    </span>
  );
}
