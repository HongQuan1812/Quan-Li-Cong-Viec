/* Nút ⋯ cuối dòng bảng và menu các thao tác của dòng (theo rowMenu của bản mẫu, vd bảng Thành viên: Đổi vai trò, Chuyển chủ nhóm, Bỏ khỏi nhóm).
   Menu đặt cố định ngay dưới nút, canh mép phải theo nút (không bị khung bảng cắt). Bấm một mục, bấm ra ngoài, Esc, cuộn trang hoặc đổi cỡ cửa sổ thì đóng.
   Mục bị chặn thì khóa, lí do ở title (docs 09). Nút có thể mang biểu tượng khác ⋯ (vd nút ghim tin). */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useCloseOnEscape } from '../lib/useCloseOnEscape';
import styles from './RowMenu.module.css';

/** Khoảng cách từ đáy nút tới menu (px). */
const MENU_GAP_PX = 6;

/** Một mục của menu. */
export interface RowMenuItem {
  label: string;
  onSelect: () => void;
  /** chữ đỏ (việc xóa, bỏ) */
  danger?: boolean;
  /** lí do bị chặn: có thì mục khóa, lí do hiện khi rê chuột */
  blockedReason?: string | null;
}

/**
 * Nút ⋯ và menu của nó. Không có mục nào thì không vẽ gì.
 * @param label  tên nút cho trình đọc màn hình, vd "Thao tác với Lê Minh Anh"
 * @param items  các mục
 * @param icon   biểu tượng của nút; mặc định ⋯
 * @param title  chữ khi rê chuột lên nút; mặc định "Thao tác"
 * @returns      nút và (khi mở) menu
 */
export function RowMenu({ label, items, icon, title = 'Thao tác' }: { label: string; items: readonly RowMenuItem[]; icon?: ReactNode; title?: string }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  // Vị trí menu khi đang mở (top, right theo cửa sổ); null = đóng
  const [position, setPosition] = useState<{ top: number; right: number } | null>(null);
  const open = position !== null;

  // Đang mở: nhấn chuột ra ngoài (nút, menu), cuộn trang, đổi cỡ cửa sổ thì đóng
  useEffect(() => {
    if (!open) return;
    const close = () => setPosition(null);
    const closeOnOutsidePress = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) close();
    };
    document.addEventListener('pointerdown', closeOnOutsidePress);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePress);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  // Esc: đóng, trả con trỏ về nút
  useCloseOnEscape(open, () => {
    setPosition(null);
    buttonRef.current?.focus();
  });

  if (!items.length) return null;

  /** Bấm nút ⋯: mở ngay dưới nút, hoặc đóng nếu đang mở. */
  const toggle = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    setPosition(open || !rect ? null : { top: rect.bottom + MENU_GAP_PX, right: document.documentElement.clientWidth - rect.right });
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={styles.button}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={title}
        onClick={toggle}
      >
        {icon ?? (
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="5" cy="12" r="1.6" fill="currentColor" />
            <circle cx="12" cy="12" r="1.6" fill="currentColor" />
            <circle cx="19" cy="12" r="1.6" fill="currentColor" />
          </svg>
        )}
      </button>
      {position && (
        <div ref={menuRef} className={styles.menu} role="menu" style={{ top: position.top, right: position.right }}>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={item.danger ? styles.danger : undefined}
              disabled={!!item.blockedReason}
              title={item.blockedReason ?? undefined}
              onClick={() => {
                setPosition(null);
                item.onSelect();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
