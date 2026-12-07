/* Mã nhóm sau tên, chữ mờ: "Phòng Đào tạo #2611" (docs 08). Hiện ở đầu trang nhóm, thẻ nhóm ở Nhóm của tôi; chỗ khác chỉ ghi tên. */
import styles from './TeamTag.module.css';

/**
 * Mã nhóm, chữ mờ, cách tên một chút.
 * @param tag  mã, vd "2611"
 * @returns    <span>#2611</span>
 */
export function TeamTag({ tag }: { tag: string }) {
  return <span className={styles.tag}>#{tag}</span>;
}
