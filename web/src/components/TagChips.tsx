/* Nhãn các tag của một mục (docs 04, mục Tag công việc · docs 06, mục Tag nguồn): dòng việc, dòng nguồn, thẻ tổ hợp, khung Thông tin của trang việc / nguồn / tổ hợp.
   Không có tag thì không vẽ gì. Chữ đang tìm được tô sáng. */
import type { Tag } from '@qlcv/shared';
import { Highlight } from './table/Highlight';
import styles from './TagChips.module.css';

interface TagChipsProps {
  tags: readonly Tag[];
  /** chữ đang tìm, để tô sáng */
  search?: string;
  /** cỡ nhỏ (cạnh tên ở danh sách) */
  small?: boolean;
  /** chữ khi di chuột, vd "Tag của riêng bạn" */
  title?: string;
  /** vẽ từng nhãn thẳng vào khung cha (dòng việc: nhãn xếp cùng hàng với tên) */
  inline?: boolean;
}

/**
 * Nhãn các tag.
 * @param props  xem TagChipsProps
 * @returns      các nhãn; không có tag: null
 */
export function TagChips({ tags, search = '', small = false, title = 'Tag', inline = false }: TagChipsProps) {
  if (!tags.length) return null;
  const chips = tags.map((tag) => (
    <span key={tag.id} className={`${styles.chip} ${small ? styles.small : ''}`} title={title}>
      <Highlight text={tag.name} query={search} />
    </span>
  ));
  return inline ? <>{chips}</> : <span className={styles.chips}>{chips}</span>;
}
