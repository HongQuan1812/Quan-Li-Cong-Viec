/* Vai trò của ứng dụng (khác vai trò trong nhóm, do từng nhóm tự đặt ở bước Nhóm).
   Admin: quản lí tài khoản · Người dùng: mọi người còn lại. Việc trong nhóm do nhóm tự quyết, Admin không có quyền gì thêm ở đó. */

export const APP_ROLE_IDS = ['admin', 'user'] as const;
export type AppRoleId = (typeof APP_ROLE_IDS)[number];

/** Tên vai trò hiện trên giao diện. */
export const APP_ROLE_LABEL: Record<AppRoleId, string> = {
  admin: 'Admin',
  user: 'Người dùng',
};
