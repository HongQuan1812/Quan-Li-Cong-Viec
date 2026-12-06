/* Dấu của app: vòng tròn màu nhấn có ô ✓ (cùng hình với icon tab, public/favicon.svg). Không dùng logo trường. */
import { Icon } from '../app/pageIcons';
import styles from './AppMark.module.css';

/**
 * Dấu của app, đứng trước tên app trên thanh menu.
 * @param size  đường kính (px), mặc định 34
 * @returns     hình tròn (trình đọc màn hình bỏ qua)
 */
export function AppMark({ size = 34 }: { size?: number }) {
  return (
    <span className={styles.mark} style={{ width: size, height: size }} aria-hidden="true">
      <Icon size={18} strokeWidth={2.2}>
        <path d="M9 11l3 3 8-8" />
        <path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" />
      </Icon>
    </span>
  );
}
