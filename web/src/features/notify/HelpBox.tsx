/* Mục thu gọn của trang Thông báo (Vẫn không được?, Quá nhiều thông báo từ trang khác?, Dùng Apple Calendar, Outlook?): viền mảnh,
   tiêu đề một dòng có mũi tên bên phải; các mục cùng nhóm chỉ mở một mục một lúc. */
import type { ReactNode } from 'react';
import styles from './Notify.module.css';

/**
 * Một mục thu gọn; mọi mục cùng nhóm nên mở mục này thì mục kia đóng.
 * @param title     tiêu đề một dòng
 * @param group     tên nhóm (thuộc tính name của <details>)
 * @param children  nội dung khi mở
 * @returns         <details>
 */
export function HelpBox({ title, group, children }: { title: ReactNode; group: string; children: ReactNode }) {
  return (
    <details className={styles.more} name={group}>
      <summary>{title}</summary>
      <div className={styles.moreBody}>{children}</div>
    </details>
  );
}
