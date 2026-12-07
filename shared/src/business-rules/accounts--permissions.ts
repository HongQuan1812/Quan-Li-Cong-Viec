/* Luật của vai trò ứng dụng: ai là Admin. Frontend (ẩn / hiện trang) và backend (guard) cùng dùng. */
import type { AppRoleId } from '../aux-schema/accounts--roles';

/**
 * Người dùng có phải Admin của ứng dụng không (được quản lí tài khoản).
 * @param role  vai trò ứng dụng; null / undefined = chưa đăng nhập
 * @returns     true nếu là Admin
 */
export function isAdmin(role: AppRoleId | null | undefined): boolean {
  return role === 'admin';
}
