/* Khung có tiêu đề (theo listCard của bản mẫu): đầu khung (SectionHead), nội dung.
   Dùng ở thẻ Thành viên (Chờ xử lí, Danh sách thành viên), thẻ Thiết lập (Danh sách vai trò, Thông tin thành viên phải cung cấp), Danh sách công việc,
   Danh sách nguồn, Danh sách tổ hợp (hàng thẻ Nguồn · Tổ hợp nguồn trên cùng khung). */
import type { ReactNode } from 'react';
import { SectionHead } from './SectionHead';
import styles from './ListCard.module.css';

interface ListCardProps {
  title: string;
  /** id của tiêu đề (để <section> trỏ tới) */
  titleId?: string;
  /** số nhỏ cạnh tên; bỏ trống = không có */
  count?: number;
  /** nút ↻ cạnh tên */
  refresh?: ReactNode;
  /** các nút bên phải tiêu đề */
  actions?: ReactNode;
  /** hàng thẻ trên cùng khung (TabBar inCard) */
  tabs?: ReactNode;
  children: ReactNode;
}

/**
 * Khung có tiêu đề.
 * @param props  xem ListCardProps
 * @returns      <section>
 */
export function ListCard({ title, titleId, count, refresh, actions, tabs, children }: ListCardProps) {
  return (
    <section className={styles.card} aria-labelledby={titleId}>
      {tabs}
      <SectionHead title={title} titleId={titleId} count={count} refresh={refresh} actions={actions} />
      {children}
    </section>
  );
}
