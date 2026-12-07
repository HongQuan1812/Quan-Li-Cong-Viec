/* Hàng nút quyết định dính đáy cột nội dung (taskBottomBar / .actionBar của bản mẫu): vd Báo xong phần việc của tôi, Xác nhận hoàn thành ở trang việc.
   Nút tròn nổi ở góc phải dưới tự đứng lên trên hàng này (AVOID_FLOATING_BUTTON_ATTRIBUTE). */
import type { ReactNode } from 'react';
import { AVOID_FLOATING_BUTTON_ATTRIBUTE } from '../lib/useFloatingButtonBottom';
import styles from './ActionBar.module.css';

/**
 * Hàng nút dính đáy; điện thoại thì nằm theo trang, nút rộng đều.
 * @param children  các nút
 * @returns         <div>
 */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className={styles.bar} {...{ [AVOID_FLOATING_BUTTON_ATTRIBUTE]: true }}>
      {children}
    </div>
  );
}
