/* Lưới nhiệt (heatmap.js của bản mẫu): người × đơn vị thời gian, ô đậm theo số lượng, cột tổng ở cuối; thang màu cho dòng chú thích.
   Chỉ dùng cho khung Công việc theo thành viên. */
import type { ReactNode } from 'react';
import { HEAT_LEVELS, heatLevel } from '@qlcv/shared';
import styles from './Heatmap.module.css';

interface HeatmapProps {
  /** cột hẹp (nhiều cột, vd 31 ngày) */
  dense: boolean;
  /** tiêu đề các cột: chữ chính, chữ nhỏ, chữ nhỏ đứng trên */
  cols: readonly { key: string; head: string; note: string; noteFirst: boolean }[];
  /** tên các cột tổng */
  totalHeads: readonly string[];
  /** mỗi hàng: tên (nút bấm được), số từng cột, ô tổng */
  rows: readonly { key: string; name: ReactNode; cells: readonly number[]; totals: readonly ReactNode[] }[];
  /** đơn vị trong chú thích ô, vd "việc" */
  unit: string;
}

/**
 * Bảng lưới nhiệt.
 * @param props  xem HeatmapProps
 * @returns      bảng cuộn được
 */
export function Heatmap({ dense, cols, totalHeads, rows, unit }: HeatmapProps) {
  const max = Math.max(1, ...rows.flatMap((row) => row.cells));
  return (
    <div className={styles.wrap}>
      <table className={`${styles.heat} ${dense ? styles.dense : ''}`}>
        <thead>
          <tr>
            <th className={styles.name}>Thành viên</th>
            {cols.map((col) => (
              <th key={col.key}>
                {col.noteFirst && <small>{col.note}</small>}
                {col.head}
                {!col.noteFirst && <small>{col.note}</small>}
              </th>
            ))}
            {totalHeads.map((head) => (
              <th key={head}>{head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th className={styles.name} scope="row">
                {row.name}
              </th>
              {row.cells.map((count, index) => (
                <td key={cols[index]?.key ?? index}>
                  <span className={`${styles.cell} ${styles[`l${heatLevel(count, max)}`]}`} title={`${count} ${unit}`}>
                    {count || ''}
                  </span>
                </td>
              ))}
              {row.totals.map((total, index) => (
                <td key={totalHeads[index]} className={styles.total}>
                  {total}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Thang màu của lưới nhiệt (Ít … Nhiều), đặt trong dòng chú thích.
 * @returns  các ô màu mức 1 → 4
 */
export function HeatScale() {
  return (
    <span className={styles.scale} aria-hidden="true">
      {Array.from({ length: HEAT_LEVELS }, (_unused, index) => (
        <i key={index} className={`${styles.cell} ${styles[`l${index + 1}`]}`} />
      ))}
    </span>
  );
}
