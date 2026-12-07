/* Đầu khung (theo .sectionHead của bản mẫu): tên khung + số + nút ↻ bên trái, các nút bên phải.
   Tên khung không giãn ra: khung hẹp (điện thoại) thì các nút xuống hàng riêng, tên khung không bị bóp.
   Dùng ở khung Hồ sơ (trang Tôi), khung danh sách (ListCard: thẻ của trang nhóm, Việc của tôi), trang Quản lí tài khoản. */
import type { ReactNode } from 'react';
import styles from './SectionHead.module.css';

interface SectionHeadProps {
  title: ReactNode;
  /** id của tiêu đề (để <section> trỏ tới) */
  titleId?: string;
  /** cấp tiêu đề; mặc định h2 (trang chỉ có một khung thì h1) */
  as?: 'h1' | 'h2';
  /** số nhỏ cạnh tên; bỏ trống = không có */
  count?: number;
  /** nút ↻ cạnh tên */
  refresh?: ReactNode;
  /** các nút bên phải */
  actions?: ReactNode;
}

/**
 * Đầu khung.
 * @param props  xem SectionHeadProps
 * @returns      hàng tiêu đề
 */
export function SectionHead({ title, titleId, as: Heading = 'h2', count, refresh, actions }: SectionHeadProps) {
  return (
    <div className={styles.head}>
      <div className={styles.titleGroup}>
        <Heading id={titleId} className={styles.title}>
          {title}
        </Heading>
        {count !== undefined && <span className={styles.count}>{count}</span>}
        {refresh}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
