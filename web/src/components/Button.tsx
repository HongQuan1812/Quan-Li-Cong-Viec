/* Nút bấm dùng chung. */
import type { ComponentProps, ReactNode } from 'react';
import styles from './Button.module.css';

type ButtonVariant = 'default' | 'primary' | 'ok' | 'ghost' | 'danger';

/** Mọi thuộc tính của thẻ <button> (kể cả ref) và kiểu nút. */
interface ButtonProps extends ComponentProps<'button'> {
  /** Kiểu nút: 'default' viền mảnh · 'primary' nền xanh (việc chính) · 'ok' nền xanh lá (duyệt) · 'ghost' không viền (việc phụ) · 'danger' chữ đỏ (việc xóa) */
  variant?: ButtonVariant;
  /** Cỡ nút: 'md' (mặc định) · 'sm' nhỏ hơn, cho nút trong dòng, trong thẻ (vd Sửa cuối dòng, Nhận lời, Duyệt) */
  size?: 'md' | 'sm';
}

/**
 * Nút bấm bo tròn.
 * @param variant  kiểu nút, mặc định 'default'
 * @param size     cỡ nút, mặc định 'md'
 * @param type     mặc định 'button' để không vô tình gửi form; nút gửi form truyền type="submit"
 * @returns        thẻ <button>
 */
export function Button({ variant = 'default', size = 'md', type = 'button', className, ...rest }: ButtonProps) {
  const classes = [styles.btn, variant === 'default' ? '' : styles[variant], size === 'sm' ? styles.sm : '', className].filter(Boolean).join(' ');
  return <button type={type} className={classes} {...rest} />;
}

/**
 * Chữ của nút có icon.
 * @param narrowHidden  true thì màn hình hẹp (điện thoại) ẩn chữ, chỉ còn icon; nút phải có aria-label / title nói nút làm gì
 * @param children      chữ
 * @returns             <span>
 */
export function ButtonLabel({ narrowHidden = false, children }: { narrowHidden?: boolean; children: ReactNode }) {
  return <span className={narrowHidden ? styles.narrowHidden : undefined}>{children}</span>;
}
