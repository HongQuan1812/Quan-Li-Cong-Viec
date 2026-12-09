/* Danh sách thẻ nhỏ ở khung bên phải (itemList của bản mẫu): mục Người liên quan của trang việc (mỗi người một thẻ, các mốc ở dưới),
   mục Tổ hợp của trang nguồn (mỗi tổ hợp một thẻ, tên bấm được, số nguồn ở dưới). */
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './ItemCard.module.css';

/**
 * Danh sách thẻ.
 * @param children  các ItemCard
 * @returns         <ul>
 */
export function ItemList({ children }: { children: ReactNode }) {
  return <ul className={styles.list}>{children}</ul>;
}

/**
 * Một thẻ: tên (có đường dẫn thì bấm được), dưới là các dòng; không có dòng nào thì câu thay thế (chữ vàng).
 * @param title  tên
 * @param to     đường dẫn khi bấm tên; bỏ trống: chỉ là chữ
 * @param rows   các dòng [nhãn, giá trị]
 * @param empty  câu khi không có dòng nào, vd "Chưa tiếp nhận"
 * @returns      <li>
 */
export function ItemCard({ title, to, rows, empty }: { title: string; to?: string; rows: readonly (readonly [string, ReactNode])[]; empty?: string }) {
  return (
    <li className={styles.item}>
      {to ? (
        <Link className={styles.title} to={to}>
          {title}
        </Link>
      ) : (
        <span className={styles.title}>{title}</span>
      )}
      {rows.length ? (
        <dl className={styles.rows}>
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        empty && <span className={styles.warn}>{empty}</span>
      )}
    </li>
  );
}
