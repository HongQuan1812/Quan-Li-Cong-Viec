/* Màu của tag (docs 04, mục Tag công việc): khung tag tô biểu tượng (TAG_ICON) theo thứ tự tạo trong danh sách; nhãn tag ở dòng việc dùng đúng màu đó. */
import type { TagKind } from '@qlcv/shared';
import { useTags, type TagScope } from '../../api/tags';

/** Màu của từng tag theo thứ tự trong danh sách (như bản mẫu); quá 8 tag thì lặp lại. */
const TAG_COLORS = ['#3b6fd8', '#e08a2c', '#1f9d74', '#8b5cf6', '#d64f7a', '#1e9bb8', '#b08a1e', '#64748b'];

/** Màu khi chưa biết thứ tự (danh sách đang tải) và dòng Chưa có tag. */
export const TAG_NONE_COLOR = 'var(--gray-dot)';

/**
 * Màu của tag ở một vị trí trong danh sách.
 * @param index  vị trí, từ 0
 * @returns      mã màu
 */
export function tagColorAt(index: number): string {
  return TAG_COLORS[index % TAG_COLORS.length]!;
}

/**
 * Tra màu tag theo danh sách tag (cùng truy vấn với khung tag nên thường đã có sẵn).
 * @param kind   loại tag
 * @param scope  của nhóm nào; 'mine' = tag cá nhân
 * @returns      hàm (id tag) → màu; chưa tải xong hoặc không có trong danh sách: TAG_NONE_COLOR
 */
export function useTagColors(kind: TagKind, scope: TagScope): (tagId: string) => string {
  const tags = useTags(kind, scope).data?.tags;
  return (tagId) => {
    const index = tags?.findIndex((tag) => tag.id === tagId) ?? -1;
    return index < 0 ? TAG_NONE_COLOR : tagColorAt(index);
  };
}
