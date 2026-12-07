/* Hàng thẻ chuyển trang (theo tabBar của bản mẫu): trang nhóm (Tin tức · Phân công · Lịch · Thành viên · Kho nguồn · Thiết lập),
   sau này Kho nguồn (Nguồn · Tổ hợp nguồn). Mỗi thẻ là một đường dẫn; thẻ đang mở gạch chân màu chính. */
import { NavLink } from 'react-router';
import styles from './TabBar.module.css';

/** Một thẻ. */
export interface TabItem {
  key: string;
  label: string;
  /** đường dẫn trong ứng dụng */
  to: string;
  /** số nhỏ cạnh tên (vd số yêu cầu chờ duyệt); bỏ trống = không có */
  count?: number;
}

/**
 * Hàng thẻ.
 * @param label  tên đọc của hàng thẻ (trình đọc màn hình), vd "Trang của nhóm"
 * @param items  các thẻ
 * @returns      <nav>
 */
export function TabBar({ label, items }: { label: string; items: readonly TabItem[] }) {
  return (
    <nav className={styles.tabs} aria-label={label}>
      {items.map((item) => (
        // end: thẻ Phân công (/nhom/t1) không sáng khi đang ở /nhom/t1/lich
        <NavLink key={item.key} to={item.to} end className={styles.tab}>
          {item.label}
          {item.count !== undefined && <span className={styles.count}>{item.count}</span>}
        </NavLink>
      ))}
    </nav>
  );
}
