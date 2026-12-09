/* Hàng thẻ chuyển trang (theo tabBar của bản mẫu): trang nhóm (Tin tức · Phân công · Lịch · Thành viên · Kho nguồn · Thiết lập),
   Kho nguồn, Nguồn của tôi (Nguồn · Tổ hợp nguồn, nằm trên cùng khung danh sách). Mỗi thẻ là một đường dẫn; thẻ đang mở gạch chân màu chính. */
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
  /** false: thẻ sáng cả khi ở trang con (Kho nguồn sáng ở /nguon/to-hop); mặc định chỉ sáng đúng đường dẫn */
  end?: boolean;
}

/**
 * Hàng thẻ.
 * @param label   tên đọc của hàng thẻ (trình đọc màn hình), vd "Trang của nhóm"
 * @param items   các thẻ
 * @param inCard  nằm trên cùng một khung (Kho nguồn): lùi vào như tiêu đề khung
 * @returns       <nav>
 */
export function TabBar({ label, items, inCard = false }: { label: string; items: readonly TabItem[]; inCard?: boolean }) {
  return (
    <nav className={`${styles.tabs} ${inCard ? styles.inCard : ''}`} aria-label={label}>
      {items.map((item) => (
        // end: thẻ Phân công (/nhom/t1) không sáng khi đang ở /nhom/t1/lich
        <NavLink key={item.key} to={item.to} end={item.end ?? true} className={styles.tab}>
          {item.label}
          {item.count !== undefined && <span className={styles.count}>{item.count}</span>}
        </NavLink>
      ))}
    </nav>
  );
}
