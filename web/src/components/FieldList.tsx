/* Danh sách trường thông tin (theo .reqList / .reqItem của bản mẫu): khung viền, mỗi trường một dòng gồm ô kiểu, tên, dòng phụ, nút bên phải.
   Dùng ở khung Hồ sơ của trang Tôi và khung Thông tin thành viên phải cung cấp của thẻ Thiết lập. Kèm ô kiểu, nút biểu tượng sửa / xóa. */
import type { ReactNode } from 'react';
import type { TeamInfoFieldKind } from '@qlcv/shared';
import { Icon } from '../app/pageIcons';
import styles from './FieldList.module.css';

/** Chữ ngắn hoặc hình trong ô kiểu (như KIND_GLYPH của bản mẫu). Kiểu của hồ sơ là một phần của kiểu trường nhóm. */
const KIND_GLYPH: Record<TeamInfoFieldKind, ReactNode> = {
  text: 'Aa',
  long: '¶',
  amount: '1,5',
  number: '123',
  email: '@',
  date: (
    <Icon size={16} strokeWidth={2}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </Icon>
  ),
  phone: (
    <Icon size={16} strokeWidth={2}>
      <rect x="6" y="2" width="12" height="20" rx="2" />
      <path d="M11 18h2" />
    </Icon>
  ),
  file: (
    <Icon size={16} strokeWidth={2}>
      <path d="m21 11-8.6 8.6a5 5 0 0 1-7.1-7.1l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4L15.5 7" />
    </Icon>
  ),
  choice: (
    <Icon size={16} strokeWidth={2}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="3.5" fill="currentColor" />
    </Icon>
  ),
  multi: (
    <Icon size={16} strokeWidth={2}>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="m8 12 3 3 5-6" />
    </Icon>
  ),
};

/**
 * Khung danh sách trường.
 * @param sideInline     màn hình hẹp: phần bên phải vẫn nằm cùng hàng tên (khung Hồ sơ, nút đã gọn); mặc định phần bên phải xuống hàng dưới tên
 * @param children       các FieldRow
 * @returns              <ul>
 */
export function FieldList({ sideInline = false, children }: { sideInline?: boolean; children: ReactNode }) {
  return <ul className={`${styles.list} ${sideInline ? styles.sideInline : ''}`}>{children}</ul>;
}

interface FieldRowProps {
  kind: TeamInfoFieldKind;
  title: ReactNode;
  /** dòng phụ dưới tên (các mẩu cách nhau), vd kiểu · số giá trị */
  sub: ReactNode;
  /** nhãn, nút bên phải */
  side?: ReactNode;
  /** dòng luôn có, không sửa được (nền xám) */
  locked?: boolean;
  /** class thêm cho <li>, vd đang chờ xóa (mờ đi), chớp sáng */
  className?: string;
  /** phần bên dưới dòng, vd các giá trị của trường */
  children?: ReactNode;
}

/**
 * Một trường: ô kiểu, tên, dòng phụ, phần bên phải; bên dưới là phần thêm (nếu có).
 * @param props  xem FieldRowProps
 * @returns      <li>
 */
export function FieldRow({ kind, title, sub, side, locked = false, className = '', children }: FieldRowProps) {
  return (
    <li className={`${styles.item} ${locked ? styles.locked : ''} ${className}`}>
      <div className={styles.row}>
        <span className={styles.kindTile} aria-hidden="true">
          {KIND_GLYPH[kind]}
        </span>
        <div className={styles.main}>
          <strong>{title}</strong>
          <div className={styles.sub}>{sub}</div>
        </div>
        {side && <div className={styles.side}>{side}</div>}
      </div>
      {children}
    </li>
  );
}

/**
 * Nút tròn chỉ có biểu tượng (sửa, xóa).
 * @param label     chữ cho trình đọc màn hình, cũng hiện khi rê chuột
 * @param danger    nút xóa, bỏ, ngắt (đỏ, rê chuột nền đỏ nhạt)
 * @param onClick   bấm
 * @param disabled  khóa
 * @param children  biểu tượng
 * @returns         thẻ <button>
 */
export function IconButton({
  label,
  danger = false,
  onClick,
  disabled = false,
  children,
}: {
  label: string;
  danger?: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button type="button" className={`${styles.iconButton} ${danger ? styles.danger : ''}`} aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

/**
 * Nhóm nút biểu tượng đứng liền nhau.
 * @param className  class thêm theo chỗ đặt (vd mờ đi, rê chuột vào dòng thì rõ)
 * @param children   các IconButton
 * @returns          <span>
 */
export function IconButtons({ className = '', children }: { className?: string; children: ReactNode }) {
  return <span className={`${styles.actions} ${className}`}>{children}</span>;
}

/** Nhãn khóa bên phải dòng luôn có, vd "🔒 Tài khoản", "🔒 Luôn có". */
export function LockBadge({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <span className={styles.lockBadge} title={title}>
      <Icon size={13} strokeWidth={2}>
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </Icon>
      <span className={styles.lockText}>{children}</span>
    </span>
  );
}

/**
 * Biểu tượng bút (sửa).
 * @param size  cỡ, mặc định 15 (nút tròn); nút có chữ ở đầu trang dùng 16
 * @returns      <svg>
 */
export function EditIcon({ size = 15 }: { size?: number }) {
  return (
    <Icon size={size} strokeWidth={2}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
    </Icon>
  );
}

/**
 * Biểu tượng thùng rác (xóa).
 * @param size  cỡ, mặc định 15 (nút tròn); nút có chữ ở đầu trang dùng 16
 * @returns      <svg>
 */
export function TrashIcon({ size = 15 }: { size?: number }) {
  return (
    <Icon size={size} strokeWidth={2}>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </Icon>
  );
}
