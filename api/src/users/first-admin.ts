/* Admin đầu tiên (FIRST_ADMIN_EMAIL, FIRST_ADMIN_NAME): seed bản thật và seed dev cùng gọi. Không xóa gì, chạy lại vẫn an toàn. */
import type { PrismaClient } from '../generated/prisma/client';
import { createUser } from './create-user';

/** Đọc Admin đầu tiên từ biến môi trường. */
export function firstAdminFromEnv(): { email: string; name: string } {
  return { email: (process.env.FIRST_ADMIN_EMAIL ?? '').trim().toLowerCase(), name: process.env.FIRST_ADMIN_NAME?.trim() ?? '' };
}

/**
 * Bảo đảm email có tài khoản Admin: chưa có thì tạo (kèm nhóm cá nhân), đã có mà chưa là Admin thì đổi vai trò, đã là Admin thì giữ nguyên.
 * @param prisma  PrismaClient
 * @param email   email Google, viết thường
 * @param name    họ tên; trống: lần đầu đăng nhập tự nhập ở màn Bổ sung thông tin (docs 10)
 * @returns       câu báo kết quả để in ra log
 */
export async function ensureFirstAdmin(prisma: PrismaClient, email: string, name: string): Promise<string> {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) {
    await prisma.$transaction((transaction) => createUser(transaction, { email, name, role: 'admin', completed: !!name }));
    return `Admin ${email}: đã tạo.`;
  }
  if (existing.role !== 'admin') {
    await prisma.user.update({ where: { id: existing.id }, data: { role: 'admin' } });
    return `Admin ${email}: tài khoản đã có, đã đổi vai trò thành Admin.`;
  }
  return `Admin ${email}: đã là Admin từ trước, giữ nguyên.`;
}
