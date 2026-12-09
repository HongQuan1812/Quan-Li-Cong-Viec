/* Ai xem được thông tin một người ở một nhóm (docs 08, Xem thông tin một thành viên): người đó là thành viên thì cần quyền Xem thông tin thành viên
   (thông tin của chính mình luôn xem được), người đang xin vào thì cần quyền Duyệt thành viên.
   Dùng cho hộp xem thông tin và tệp của trường kiểu Tệp. */
import { canApproveMembers, canViewInfo, type TeamAccess } from '@qlcv/shared';
import type { Prisma } from '../generated/prisma/client';

/** Kết quả: xem được · người đó không ở nhóm, không xin vào · thiếu quyền. */
export type MemberInfoAccess = 'ok' | 'notFound' | 'forbidden';

/**
 * Người xem (đang ở nhóm, quyền access) có xem được thông tin của một người ở nhóm đó không.
 * @param database  kết nối database (hoặc transaction)
 * @param teamId    id nhóm
 * @param access    quyền của người xem ở nhóm
 * @param viewerId  người xem
 * @param userId    người có thông tin
 * @returns         'ok' | 'notFound' | 'forbidden'
 */
export async function memberInfoAccessOf(database: Prisma.TransactionClient, teamId: string, access: TeamAccess, viewerId: string, userId: string): Promise<MemberInfoAccess> {
  const membership = await database.member.findUnique({ where: { teamId_userId: { teamId, userId } } });
  const joinRequest = !membership && (await database.membershipRequest.findFirst({ where: { teamId, userId, kind: 'join' } }));
  if (!membership && !joinRequest) return 'notFound';
  if (membership && userId !== viewerId && !canViewInfo(access)) return 'forbidden';
  if (joinRequest && !canApproveMembers(access)) return 'forbidden';
  return 'ok';
}
