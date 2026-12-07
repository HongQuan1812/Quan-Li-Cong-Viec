/* JUST FOR DEMO: START · cả file: ô "Người dùng (thử nghiệm)" trong menu để đổi người dùng khi đang dùng (như ô chọn người dùng của bản mẫu).
   Chỉ hiện khi VITE_APP_ENV = "dev" và máy chủ đăng nhập thử (danh sách tài khoản không trống). Bản thật: không có, đăng nhập Google. */
import { useId } from 'react';
import { AUTH_MESSAGES } from '@qlcv/shared';
import { useDemoUsers, useLogin } from '../../api/auth';
import { ApiError } from '../../api/client';
import { useToast } from '../../components/Toast';
import { useAuth } from './useAuth';
import styles from './DemoUserSwitch.module.css';

/**
 * Ô chọn để đổi người dùng mà không cần đăng xuất. Đổi xong thì ở lại trang đang mở.
 * @param onSwitched  gọi sau khi đổi xong (vd để đóng menu đang mở)
 * @param stacked     true: luôn xếp dọc (nhãn trên, ô chọn rộng hết), không đổi theo kiểu menu — dùng trong menu tài khoản
 * @returns           nhãn + ô chọn người dùng; máy chủ không đăng nhập thử thì không gì cả
 */
export function DemoUserSwitch({ onSwitched, stacked = false }: { onSwitched?: () => void; stacked?: boolean }) {
  const { user } = useAuth();
  const selectId = useId(); // có thể có 2 ô cùng lúc (menu trượt, menu tài khoản) nên id phải riêng
  const demoUsers = useDemoUsers();
  const login = useLogin();
  const toast = useToast();

  /**
   * Đăng nhập lại bằng tài khoản mới; lỗi thì hiện toast đỏ, giữ người cũ.
   * @param userId  tài khoản vừa chọn
   */
  function switchUser(userId: string) {
    login.mutate(
      { userId },
      {
        onSuccess: () => onSwitched?.(),
        onError: (error) => toast(error instanceof ApiError ? error.message : AUTH_MESSAGES.userSwitchFailed, 'error'),
      },
    );
  }

  const users = demoUsers.data?.users ?? [];
  if (users.length === 0) return null;

  return (
    <div className={stacked ? styles.stacked : styles.userSwitch}>
      <label htmlFor={selectId}>Người dùng (thử nghiệm)</label>
      <select id={selectId} value={user.id} disabled={login.isPending} onChange={(event) => switchUser(event.target.value)}>
        {users.map((demoUser) => (
          <option key={demoUser.id} value={demoUser.id}>
            {demoUser.name}
            {demoUser.role === 'admin' ? ' · Admin' : ''}
          </option>
        ))}
      </select>
    </div>
  );
}
/* JUST FOR DEMO: END */
