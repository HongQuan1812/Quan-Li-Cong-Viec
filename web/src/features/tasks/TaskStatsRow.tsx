/* Hàng khung thống kê ở đầu thẻ Phân công, Việc của tôi (statsRow của bản mẫu): các khung cùng một hàng, mỗi khung một cột; màn hình hẹp thì mỗi khung một hàng.
   4e có khung Theo nhóm công việc; 4f thêm khung Theo trạng thái (đứng trước), Theo nhóm (Việc của tôi), nút Thống kê cho màn hình hẹp. */
import type { ReactNode } from 'react';
import styles from './TaskStatsRow.module.css';

/**
 * Hàng khung thống kê.
 * @param children  các khung
 * @returns         <div>
 */
export function TaskStatsRow({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>;
}
