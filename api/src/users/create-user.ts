/* Tạo một tài khoản đủ phần đi kèm: hai trường cố định của hồ sơ (SĐT, CCCD) và nhóm cá nhân.
   Mọi chỗ tạo tài khoản gọi hàm này: Quản lí tài khoản, seed bản thật, lần đầu đăng nhập Google. */
import { randomUUID } from 'node:crypto';
import type { AppRole, Prisma } from '../generated/prisma/client';
import { createPersonalTeam } from '../teams/personal-team';
import { fixedProfileFieldsInput } from './fixed-profile-fields';

/** Dữ liệu của tài khoản mới. */
export interface NewUserInput {
  /** email Google, viết thường */
  email: string;
  name: string;
  role: AppRole;
  /** đã bổ sung thông tin chưa; false: lần đầu đăng nhập vào màn Bổ sung thông tin (docs 10) */
  completed: boolean;
  /** giá trị ban đầu của hai trường cố định; '' hoặc không có = chưa có */
  phone?: string;
  cccd?: string;
}

/**
 * Tạo tài khoản, hai trường cố định của hồ sơ và nhóm cá nhân.
 * @param transaction  transaction đang chạy (hoặc PrismaClient)
 * @param newUser      email, họ tên, vai trò, đã bổ sung thông tin chưa, SĐT, CCCD
 * @returns            id tài khoản vừa tạo, vd 'tk-…'
 * @throws             lỗi ràng buộc duy nhất của database khi email đã có tài khoản
 */
export async function createUser(transaction: Prisma.TransactionClient, newUser: NewUserInput): Promise<string> {
  const userId = `tk-${randomUUID()}`;
  await transaction.user.create({
    data: {
      id: userId,
      email: newUser.email,
      name: newUser.name,
      role: newUser.role,
      completed: newUser.completed,
      profileFields: { create: fixedProfileFieldsInput(userId, { phone: newUser.phone, cccd: newUser.cccd }) },
    },
  });
  await createPersonalTeam(transaction, userId);
  return userId;
}
