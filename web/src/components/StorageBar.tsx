/* Thanh chia đoạn (storageBar của bản mẫu): các phần cộng được (vd dung lượng theo loại nguồn), mỗi phần dài theo tỉ lệ.
   Di chuột lên một đoạn thì làm nổi đoạn đó (các đoạn khác mờ đi), cùng dòng chú thích cùng khóa. Dùng ở thẻ Dung lượng nguồn. */
import { percentOf } from './LegendButton';
import styles from './StorageBar.module.css';

/** Một phần của thanh. */
export interface StoragePart {
  key: string;
  /** tên ở chú thích, title, vd 'Văn bản · 9 nguồn' */
  label: string;
  size: number;
  color: string;
}

interface StorageBarProps {
  parts: readonly StoragePart[];
  total: number;
  /** chữ đầu nhãn cho trình đọc màn hình, vd 'Dung lượng nguồn theo loại' */
  caption: string;
  /** ghi lượng, vd formatStorageSize */
  amountText: (size: number) => string;
  /** khóa đang làm nổi; không có: null */
  focused: string | null;
  /** di chuột lên một đoạn */
  onFocus: (key: string) => void;
}

/**
 * Thanh chia đoạn; phần bằng 0 không vẽ.
 * @param props  xem StorageBarProps
 * @returns      <div role="img">
 */
export function StorageBar({ parts, total, caption, amountText, focused, onFocus }: StorageBarProps) {
  const describe = (part: StoragePart) => `${part.label}: ${amountText(part.size)} (${percentOf(part.size, total)}%)`;
  return (
    <div className={`${styles.bar} ${focused ? styles.hasFocus : ''}`} role="img" aria-label={`${caption}: ${parts.map(describe).join('; ')}`}>
      {parts
        .filter((part) => part.size > 0)
        .map((part) => (
          <span
            key={part.key}
            className={part.key === focused ? styles.focused : ''}
            style={{ flex: part.size / total, background: part.color }}
            title={describe(part)}
            onMouseEnter={() => onFocus(part.key)}
          />
        ))}
    </div>
  );
}
