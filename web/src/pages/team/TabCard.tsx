/* Khung của thẻ trong trang nhóm (theo listCard của bản mẫu): đầu khung (SectionHead), nội dung.
   Dùng ở thẻ Thành viên (Chờ xử lí, Danh sách thành viên), thẻ Thiết lập (Danh sách vai trò, Thông tin thành viên phải cung cấp). */
import type { ReactNode } from 'react';
import { SectionHead } from '../../components/SectionHead';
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
      <SectionHead title={title} titleId={titleId} count={count} refresh={refresh} actions={actions} />
      {children}
    </section>
  );
}
