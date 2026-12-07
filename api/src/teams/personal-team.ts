/* Nhóm cá nhân (docs 03): mỗi người một nhóm, chỉ mình mình, đủ mọi quyền, không mã, không hiện ở Nhóm của tôi.
   Tạo cùng tài khoản, ở mọi chỗ tạo tài khoản (Quản lí tài khoản, seed dev, seed bản thật; sau này cả lần đầu đăng nhập Google).
   Tài khoản có trước bước Nhóm: migration "nhom" tạo bù, cùng cách đặt id. */
import { ALL_TEAM_PERMISSIONS } from '@qlcv/shared';
import type { Prisma } from '../generated/prisma/client';

/** Tên nhóm cá nhân, cũng là tên vai trò duy nhất của nhóm. */
const PERSONAL_TEAM_NAME = 'Cá nhân';

/**
 * Id nhóm cá nhân của một người.
 * @param userId  id tài khoản
 * @returns       vd 'p-u3'
 */
export function personalTeamId(userId: string): string {
  return `p-${userId}`;
}

/**
 * Tạo nhóm cá nhân cho một tài khoản vừa tạo.
 * @param transaction  transaction đang tạo tài khoản (hoặc PrismaClient)
 * @param userId       id tài khoản
 */
export async function createPersonalTeam(transaction: Prisma.TransactionClient, userId: string): Promise<void> {
  // Nhóm và vai trò đủ mọi quyền
  const teamId = personalTeamId(userId);
  const roleId = `${teamId}-r1`;
  await transaction.team.create({
    data: {
      id: teamId,
      name: PERSONAL_TEAM_NAME,
      personal: true,
      createdById: userId,
      ownerId: userId,
      roles: { create: [{ id: roleId, name: PERSONAL_TEAM_NAME, permissions: [...ALL_TEAM_PERMISSIONS], position: 0 }] },
    },
  });

  // Chính người đó là thành viên duy nhất
  await transaction.member.create({ data: { teamId, userId, roleId } });
}
