/* Đầu trang chi tiết (nhóm; sau này việc, nguồn, tổ hợp), theo detailHead của bản mẫu: nhãn loại trang có màu, tên, các nút bên phải,
   hàng bên dưới tên (vd hàng thẻ của trang nhóm).
   Đầu trang dính dưới thanh menu khi cuộn (máy tính); đã cuộn xuống thì có nút thu gọn còn một dòng tên + nút. Điện thoại: cuộn theo trang, không nút. */
import { useRef, type ReactNode } from 'react';
import { useStickyHead, useStickyHeadHeight } from '../lib/stickyHead';
import styles from './DetailHead.module.css';

/** Loại trang: màu nhãn để trang nhóm, việc, nguồn không lẫn nhau; tổ hợp cùng màu nhóm (kindGrp của bản mẫu). */
export type DetailKind = 'team' | 'task' | 'source' | 'group';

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
  /** thêm lớp cho đầu trang, vd mờ đi khi đang chờ, chớp sáng (trang nhóm) */
  className?: string;
}

/**
 * Đầu trang chi tiết.
 * @param props  xem DetailHeadProps
 * @returns      <header>
 */
export function DetailHead({ kind, icon, label, title, afterTitle, actions, below, className = '' }: DetailHeadProps) {
  const { minimized, toggleMinimized } = useStickyHead();
  const minText = minimized ? 'Mở rộng đầu trang' : 'Thu gọn đầu trang';
  const headRef = useRef<HTMLElement>(null);
  useStickyHeadHeight(headRef);

  return (
    <header ref={headRef} className={`${styles.head} ${below ? styles.hasBelow : ''} ${className}`} data-sticky-head>
      <div className={styles.kindRow}>
        <p className={`${styles.kind} ${styles[kind]}`}>
          {icon}
          {label}
        </p>
        <button type="button" className={styles.min} aria-pressed={minimized} aria-label={minText} title={minText} onClick={toggleMinimized}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m7 10 5-5 5 5M7 19l5-5 5 5" />
          </svg>
        </button>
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
