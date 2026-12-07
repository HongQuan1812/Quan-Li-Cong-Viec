/* Đầu trang: tên trang (chữ lớn), dòng giới thiệu, nút bên phải. Mọi trang chính của QLCV dùng chung. */
import type { ReactNode } from 'react';
import styles from './PageHead.module.css';

/**
 * Đầu trang.
 * @param title    tên trang
 * @param lead     dòng giới thiệu dưới tên trang (không bắt buộc)
 * @param actions  nút bên phải (không bắt buộc)
 * @returns        thẻ <header>
 */
export function PageHead({ title, lead, actions }: { title: string; lead?: string; actions?: ReactNode }) {
  return (
    <header className={styles.head}>
      <div>
        <h1>{title}</h1>
        {lead && <p className={styles.lead}>{lead}</p>}
      </div>
      {actions}
    </header>
  );
}
