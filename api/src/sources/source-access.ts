/* Ai xem được nguồn (docs 03, 06): thành viên nhóm sở hữu có một trong ba quyền nguồn (kể cả nhóm cá nhân). Nhóm được chia sẻ: 6c.
   Dùng chung cho trang nguồn, tệp gốc (FilesController), danh sách. */
import { canSources, type TeamAccess } from '@qlcv/shared';
import type { PrismaService } from '../common/prisma.service';
import { teamAccessOfMember } from '../tasks/task-rows';

/**
 * Quyền của một người ở nhóm sở hữu nguồn, nếu người đó xem được nguồn.
 * @param prisma  kết nối database
 * @param teamId  nhóm sở hữu nguồn
 * @param userId  người xem
 * @returns       quyền ở nhóm; không xem được: null
 */
export async function sourceAccessOf(prisma: PrismaService, teamId: string, userId: string): Promise<TeamAccess | null> {
  const member = await prisma.member.findUnique({ where: { teamId_userId: { teamId, userId } }, include: { team: true, role: true } });
  if (!member) return null;
  const access = teamAccessOfMember(member, userId);
  return canSources(access) ? access : null;
}
