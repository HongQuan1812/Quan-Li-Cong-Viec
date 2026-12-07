/* Luật của vai trò ứng dụng: ai là Admin, khi nào được đổi vai trò một tài khoản. Frontend (ẩn / khóa) và backend (kiểm lại) cùng dùng. */
import type { AppRoleId } from '../aux-schema/accounts--roles';

/** Lí do không đổi được vai trò (hiện dưới ô Vai trò, và là câu báo lỗi của API). */
export const ACCOUNT_ROLE_LOCK_MESSAGES = {
  ownRole: 'Không đổi được vai trò của chính mình.',
} as const;

/**
 * Người dùng có phải Admin của ứng dụng không (được quản lí tài khoản).
 * @param role  vai trò ứng dụng; null / undefined = chưa đăng nhập
 * @returns     true nếu là Admin
 */
export function isAdmin(role: AppRoleId | null | undefined): boolean {
  return role === 'admin';
}

/**
 * Vì sao không đổi được vai trò của một tài khoản (docs 08, Quản lí tài khoản): tài khoản của chính mình
 * (tránh tự khóa mình khỏi trang). Luật này cũng giữ luôn còn ít nhất một Admin: chỉ Admin mới sửa được tài khoản,
 * nên Admin cuối cùng chỉ có thể là chính người đang sửa.
 * @param editorId  người đang sửa
 * @param targetId  tài khoản được sửa
 * @returns         câu lí do; đổi được thì null
 */
export function accountRoleLockReason(editorId: string, targetId: string): string | null {
  return targetId === editorId ? ACCOUNT_ROLE_LOCK_MESSAGES.ownRole : null;
}
