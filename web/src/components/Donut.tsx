/* Biểu đồ vành khuyên (donut của bản mẫu): mỗi phần một lát theo tỉ lệ, giữa vòng là tổng và đơn vị.
   Di chuột lên một lát thì báo khóa của lát (khung biểu đồ làm nổi lát đó và dòng chú thích cùng khóa, các lát khác mờ đi).
   Dùng ở khung Theo trạng thái; mỗi kiểu biểu đồ một loại số liệu: vành khuyên chỉ dùng cho tỉ lệ theo trạng thái. */
import styles from './Donut.module.css';

/** Một lát. */
export interface DonutPart {
  key: string;
  count: number;
  /** màu, giá trị CSS */
  color: string;
}

interface DonutProps {
  parts: readonly DonutPart[];
  total: number;
  /** chữ dưới số ở giữa vòng, vd 'việc' */
  unit: string;
  /** tên biểu đồ cho trình đọc màn hình */
  label: string;
  /** lát đang làm nổi; không có: null */
  focused: string | null;
  /** di chuột lên một lát */
  onFocus: (key: string) => void;
}

/** Bán kính, chu vi của vòng (khung vẽ 160 × 160). */
const RADIUS = 58;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Biểu đồ vành khuyên.
 * @param props  xem DonutProps
 * @returns      <svg>
 */
export function Donut({ parts, total, unit, label, focused, onFocus }: DonutProps) {
  // Mỗi lát bắt đầu ở cuối lát trước; lát đủ dài thì chừa khe 2 đơn vị giữa hai lát
  let offset = 0;
  const slices = parts.map((part) => {
    const length = total ? (part.count / total) * CIRCUMFERENCE : 0;
    const gap = length > 4 ? 2 : 0;
    const slice = { ...part, dash: Math.max(length - gap, 0), offset };
    offset += length;
    return slice;
  });

  return (
    <svg viewBox="0 0 160 160" className={`${styles.donut} ${focused ? styles.hasFocus : ''}`} role="img" aria-label={label}>
      {total ? (
        slices.map((slice) => (
          <circle
            key={slice.key}
            className={slice.key === focused ? styles.focused : ''}
            r={RADIUS}
            cx="80"
            cy="80"
            fill="none"
            style={{ stroke: slice.color }}
            strokeWidth="26"
            strokeDasharray={`${slice.dash} ${CIRCUMFERENCE}`}
            strokeDashoffset={-slice.offset}
            transform="rotate(-90 80 80)"
            onMouseEnter={() => onFocus(slice.key)}
          />
        ))
      ) : (
        <circle r={RADIUS} cx="80" cy="80" fill="none" style={{ stroke: 'var(--line)' }} strokeWidth="26" />
      )}
      <text x="80" y="82" textAnchor="middle" className={styles.number}>
        {total}
      </text>
      <text x="80" y="102" textAnchor="middle" className={styles.unit}>
        {unit}
      </text>
    </svg>
  );
}
