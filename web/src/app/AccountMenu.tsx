/* Menu tài khoản: bấm vào hình tròn có chữ cái đại diện thì thả xuống tên, email, vai trò,
   lối vào Cài đặt thông báo, đổi người dùng và Khôi phục dữ liệu mẫu (JUST FOR DEMO) và nút đăng xuất. Nằm cuối menu ngang, hoặc trên thanh trên cùng khi dùng menu trượt.
   Mở / đóng do AppLayout giữ, nên đổi kiểu menu (ngang ↔ trượt) thì menu đang mở vẫn mở.
   Không ghi vai trò ở từng nhóm (ở nhiều nhóm thì menu dài); vai trò ở nhóm xem trên thẻ nhóm ở Nhóm của tôi. */
import { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router';
import { APP_ROLE_LABEL, type Session } from '@qlcv/shared';
import { Avatar } from '../components/Avatar';
import { DemoReseedButton } from '../features/auth/DemoReseedButton';
import { DemoUserSwitch } from '../features/auth/DemoUserSwitch';
import { SHOW_DEMO } from '../lib/env';
import { useCloseOnEscape } from '../lib/useCloseOnEscape';
import { PAGE_PATH } from './paths';
import styles from './AccountMenu.module.css';

/**
 * Nút hình đại diện + bảng thả xuống.
 * @param session        người đang đăng nhập, vai trò ứng dụng
 * @param onLogout       gọi khi bấm Đăng xuất (AppLayout giữ việc đăng xuất để biết không nhớ trang cũ)
 * @param logoutPending  đang đăng xuất thì khóa nút
 * @param open           đang mở bảng thả xuống
 * @param setOpen        mở / đóng bảng
 * @returns              nút + bảng thả xuống khi đang mở
 */
export function AccountMenu({
  session,
  onLogout,
  logoutPending,
  open,
  setOpen,
}: {
  session: Session;
  onLogout: () => void;
  logoutPending: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const { user, role } = session;
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Đang mở: bấm ra ngoài thì đóng
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, setOpen]);

  // Bấm Esc thì đóng và trả con trỏ bàn phím về nút
  useCloseOnEscape(open, () => {
    setOpen(false);
    buttonRef.current?.focus();
  });

  return (
    <div ref={rootRef} className={styles.root}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.trigger}
        aria-label={`Tài khoản: ${user.name}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        <Avatar name={user.name} size="sm" />
      </button>

      {open && (
        <div id={panelId} className={styles.panel}>
          {/* Ai đang đăng nhập, vai trò ứng dụng */}
          <div className={styles.account}>
            <Avatar name={user.name} />
            <div>
              <strong>{user.name}</strong>
              <span>{user.email}</span>
              <span>{APP_ROLE_LABEL[role]}</span>
            </div>
          </div>

          {/* Lối vào trang Thông báo (như bản mẫu) */}
          <Link to={PAGE_PATH.notify} className={styles.link} onClick={() => setOpen(false)}>
            Cài đặt thông báo ›
          </Link>

          {/* JUST FOR DEMO: START · đổi người dùng để thử, Khôi phục dữ liệu mẫu; chỉ hiện khi VITE_APP_ENV = "dev" */}
          {SHOW_DEMO && (
            <div className={styles.demo}>
              <DemoUserSwitch stacked onSwitched={() => setOpen(false)} />
              <DemoReseedButton onScheduled={() => setOpen(false)} />
            </div>
          )}
          {/* JUST FOR DEMO: END */}

          <button type="button" className={styles.logout} disabled={logoutPending} onClick={onLogout}>
            {logoutPending ? 'Đang đăng xuất…' : 'Đăng xuất'}
          </button>
        </div>
      )}
    </div>
  );
}
