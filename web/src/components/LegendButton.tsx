/* Một dòng chú thích bấm để lọc (legendButton của bản mẫu): dấu màu, tên, số, tỉ lệ; đang lọc theo dòng này thì viền, nền màu nhấn.
   Dùng ở khung tag (Tag công việc, Tag nguồn) (không có tỉ lệ), Theo trạng thái, Dung lượng nguồn (di chuột thì làm nổi lát cùng khóa ở biểu đồ). */
import type { ReactNode } from 'react';
import styles from './LegendButton.module.css';

interface LegendButtonProps {
  label: string;
  /** số, hoặc chữ (vd dung lượng '1.6 MB') */
  amount: ReactNode;
  /** tỉ lệ phần trăm, đã làm tròn; không có thì không hiện (vd khung tag (Tag công việc, Tag nguồn): một mục đếm ở nhiều dòng) */
  percentage?: number;
  /** đang lọc theo dòng này */
  selected: boolean;
  /** màu của dấu */
  color: string;
  /** dấu riêng thay cho ô vuông màu (vd biểu tượng tag) */
  marker?: ReactNode;
  /** lớp thêm (vd chia cột riêng) */
  className?: string;
  /** đang làm nổi (di chuột lên lát cùng khóa ở biểu đồ) */
  focused?: boolean;
  /** di chuột lên dòng (để biểu đồ làm nổi lát cùng khóa) */
  onHover?: () => void;
  onClick: () => void;
}

/**
 * Dòng chú thích.
 * @param props  xem LegendButtonProps
 * @returns      <button>
 */
export function LegendButton({ label, amount, percentage, selected, color, marker, className = '', focused = false, onHover, onClick }: LegendButtonProps) {
  return (
    <button
      type="button"
      className={`${styles.item} ${selected ? styles.on : ''} ${focused ? styles.focused : ''} ${className}`}
      aria-pressed={selected}
      onMouseEnter={onHover}
      onClick={onClick}
    >
      {marker ? (
        <i className={styles.marker} style={{ color }}>
          {marker}
        </i>
      ) : (
        <i className={styles.square} style={{ background: color }} />
      )}
      <span>{label}</span>
      <b>{amount}</b>
      {percentage !== undefined && <small>{percentage}%</small>}
    </button>
  );
}

/**
 * Tỉ lệ phần trăm làm tròn (pct của bản mẫu); tổng 0 thì 0.
 * @param part   phần
 * @param total  tổng
 * @returns      vd 42
 */
export const percentOf = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0);
