/* Người đang đăng nhập và vai trò ứng dụng, dùng trong các trang sau khi đăng nhập. */
import { isAdmin, type Session } from '@qlcv/shared';
import { useSession } from '../../api/auth';

/**
 * Phiên đăng nhập hiện tại. Chỉ dùng bên trong khung ứng dụng (AppLayout đã chặn người chưa đăng nhập).
 * @returns  phiên (user, role); không bao giờ null
 */
export function useAuth(): Session {
  const { data } = useSession();
  if (!data) throw new Error('useAuth chỉ dùng được sau khi đã đăng nhập.');
  return data;
}

/**
 * Người đang đăng nhập có phải Admin không (thấy Quản lí tài khoản).
 * @returns  true nếu là Admin
 */
export function useIsAdmin(): boolean {
  return isAdmin(useAuth().role);
}
