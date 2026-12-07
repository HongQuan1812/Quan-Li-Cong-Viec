/* Một dòng chú thích bấm để lọc (legendButton của bản mẫu): dấu màu, tên, số, tỉ lệ; đang lọc theo dòng này thì viền, nền màu nhấn.
   Dùng ở khung Theo nhóm công việc; các khung thống kê của 4f dùng lại. */
import type { ReactNode } from 'react';
import styles from './LegendButton.module.css';

interface LegendButtonProps {
  label: string;
  amount: number;
  /** tỉ lệ phần trăm, đã làm tròn */
  percentage: number;
  /** đang lọc theo dòng này */
  selected: boolean;
  /** màu của dấu */
  color: string;
  /** dấu riêng thay cho ô vuông màu (vd biểu tượng nhóm công việc) */
  marker?: ReactNode;
  /** lớp thêm (vd chia cột riêng) */
  className?: string;
  onClick: () => void;
}

/**
 * Dòng chú thích.
 * @param props  xem LegendButtonProps
 * @returns      <button>
 */
export function LegendButton({ label, amount, percentage, selected, color, marker, className = '', onClick }: LegendButtonProps) {
  return (
    <button type="button" className={`${styles.item} ${selected ? styles.on : ''} ${className}`} aria-pressed={selected} onClick={onClick}>
      {marker ? (
        <i className={styles.marker} style={{ color }}>
          {marker}
        </i>
      ) : (
        <i className={styles.square} style={{ background: color }} />
      )}
      <span>{label}</span>
      <b>{amount}</b>
      <small>{percentage}%</small>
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
