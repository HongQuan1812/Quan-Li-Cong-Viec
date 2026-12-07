/* Đầu trang chi tiết (nhóm; sau này việc, nguồn, tổ hợp), theo detailHead của bản mẫu: nhãn loại trang có màu, tên, các nút bên phải,
   hàng bên dưới tên (vd hàng thẻ của trang nhóm). Đầu trang dính, thu gọn được làm ở bước 4 cùng trang việc. */
import type { ReactNode } from 'react';
import styles from './DetailHead.module.css';

/** Loại trang: màu nhãn để trang nhóm, việc, nguồn không lẫn nhau. */
export type DetailKind = 'team' | 'task' | 'source';

interface DetailHeadProps {
  kind: DetailKind;
  /** biểu tượng 14px trong nhãn */
  icon: ReactNode;
  /** chữ trong nhãn, vd "Nhóm" */
  label: string;
  /** tên trang, vd tên nhóm */
  title: string;
  /** ngay sau tên, vd mã #2611 của nhóm */
  afterTitle?: ReactNode;
  /** các nút bên phải */
  actions?: ReactNode;
  /** hàng dưới tên, vd hàng thẻ */
  below?: ReactNode;
}

/**
 * Đầu trang chi tiết.
 * @param props  xem DetailHeadProps
 * @returns      <header>
 */
export function DetailHead({ kind, icon, label, title, afterTitle, actions, below }: DetailHeadProps) {
  return (
    <header className={styles.head}>
      <div className={styles.kindRow}>
        <p className={`${styles.kind} ${styles[kind]}`}>
          {icon}
          {label}
        </p>
      </div>
      <h1 className={styles.title}>
        {title}
        {afterTitle}
      </h1>
      {actions && <div className={styles.actions}>{actions}</div>}
      {below && <div className={styles.below}>{below}</div>}
    </header>
  );
}
