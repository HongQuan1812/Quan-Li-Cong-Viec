/* Nhãn các tag của một mục (docs 04, mục Tag công việc · docs 06, mục Tag nguồn): dòng việc, dòng nguồn, thẻ tổ hợp, khung Thông tin của trang việc / nguồn / tổ hợp.
   Không có tag thì không vẽ gì. Chữ đang tìm được tô sáng.
   Có màu (colorOf, dòng việc): nhãn chỉ có viền, biểu tượng tag tô đúng màu của tag ở khung tag. */
import type { Tag } from '@qlcv/shared';
import { Highlight } from './table/Highlight';
import styles from './TagChips.module.css';

/** Biểu tượng tag: nhãn treo, viền màu của tag, lòng tô nhạt cùng màu. */
export const TAG_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path fill="currentColor" fillOpacity=".22" d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z" />
    <circle cx="7.5" cy="7.5" r="1.5" />
  </svg>
);

interface TagChipsProps {
  tags: readonly Tag[];
  /** chữ đang tìm, để tô sáng */
  search?: string;
  /** cỡ nhỏ (cạnh tên ở danh sách) */
  small?: boolean;
  /** chữ khi di chuột, vd "Tag của riêng bạn" */
  title?: string;
  /** màu của từng tag: có thì nhãn chỉ có viền, kèm biểu tượng tag tô màu này */
  colorOf?: (tagId: string) => string;
}

/**
 * Nhãn các tag.
 * @param props  xem TagChipsProps
 * @returns      các nhãn; không có tag: null
 */
export function TagChips({ tags, search = '', small = false, title = 'Tag', colorOf }: TagChipsProps) {
  if (!tags.length) return null;
  return (
    <span className={styles.chips}>
      {tags.map((tag) => (
        <span key={tag.id} className={`${styles.chip} ${small ? styles.small : ''} ${colorOf ? styles.outlined : ''}`} title={title}>
          {colorOf && (
            <i className={styles.icon} style={{ color: colorOf(tag.id) }}>
              {TAG_ICON}
            </i>
          )}
          <Highlight text={tag.name} query={search} />
        </span>
      ))}
    </span>
  );
}
