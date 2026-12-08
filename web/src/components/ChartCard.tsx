/* Khung biểu đồ thống kê (chartCard của bản mẫu): tên khung, nút ↻, phần bên phải tên (tổng số), thân biểu đồ.
   Dùng ở khung Theo trạng thái, Theo nhóm, Theo nhóm công việc (thẻ Phân công, Việc của tôi), Dung lượng nguồn (Kho nguồn, Nguồn của tôi). */
import type { ReactNode } from 'react';
import styles from './ChartCard.module.css';

interface ChartCardProps {
  title: string;
  /** nút ↻ cạnh tên */
  refresh?: ReactNode;
  /** bên phải tên, vd tổng số (ChartTotal) */
  aside?: ReactNode;
  /** lớp thêm cho khung */
  className?: string;
  children: ReactNode;
}

/**
 * Khung biểu đồ.
 * @param props  xem ChartCardProps
 * @returns      <section>
 */
export function ChartCard({ title, refresh, aside, className = '', children }: ChartCardProps) {
  return (
    <section className={`${styles.card} ${className}`}>
      <div className={styles.head}>
        <div className={styles.titleGroup}>
          <h2>{title}</h2>
          {refresh}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

/**
 * Tổng số ở góc phải tên khung (chartTotal của bản mẫu), vd "3 nhóm", "7.5 MB / 7.7 MB · 13 nguồn".
 * @param amount  số (chữ to)
 * @param unit    đơn vị, chữ nhỏ sau số
 * @returns       <div>
 */
export function ChartTotal({ amount, unit }: { amount: ReactNode; unit: ReactNode }) {
  return (
    <div className={styles.total}>
      <b>{amount}</b> {unit}
    </div>
  );
}
