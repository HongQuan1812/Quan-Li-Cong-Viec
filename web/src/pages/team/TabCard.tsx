/* Khung của thẻ trong trang nhóm (theo listCard của bản mẫu): tiêu đề + số + nút ↻, các nút bên phải, nội dung.
   Dùng ở thẻ Thành viên: khung Chờ xử lí, khung Danh sách thành viên. */
import type { ReactNode } from 'react';
import styles from './MembersTab.module.css';

interface TabCardProps {
  title: string;
  /** id của tiêu đề (để <section> trỏ tới) */
  titleId?: string;
  /** số nhỏ cạnh tên; bỏ trống = không có */
  count?: number;
  /** nút ↻ cạnh tên */
  refresh?: ReactNode;
  /** các nút bên phải tiêu đề */
  actions?: ReactNode;
  children: ReactNode;
}

/**
 * Khung có tiêu đề.
 * @param props  xem TabCardProps
 * @returns      <section>
 */
export function TabCard({ title, titleId, count, refresh, actions, children }: TabCardProps) {
  return (
    <section className={styles.card} aria-labelledby={titleId}>
      <div className={styles.head}>
        <div className={styles.titleGroup}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {count !== undefined && <span className={styles.count}>{count}</span>}
          {refresh}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
