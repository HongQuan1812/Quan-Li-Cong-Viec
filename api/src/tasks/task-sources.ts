/* Ô Nguồn của form việc (docs 04, 06): kiểm các nguồn gắn với việc, đổi danh sách nguồn của việc.
   Nguồn dùng được: nguồn của nhóm của việc hoặc nhóm khác chia sẻ cho nhóm đó; việc cá nhân: nguồn ở Nguồn của tôi (sourceViewFrom).
   Cần quyền xem nguồn ở nhóm của việc (Thêm việc + Xem nguồn, docs 03). Nguồn đã gắn từ trước thì giữ, không kiểm lại (vd nhóm sở hữu đã thôi chia sẻ). */
import { TASK_MESSAGES, canSources, type TeamAccess } from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import type { PrismaService } from '../common/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import { accessByTeamOf, sourceViewFrom } from '../sources/source-access';

/**
 * Kiểm các nguồn mới gắn vào việc.
 * @param prisma     kết nối database
 * @param teamId     nhóm của việc
 * @param access     quyền của người gắn ở nhóm của việc
 * @param userId     người gắn
 * @param sourceIds  các nguồn chọn ở form
 * @param kept       các nguồn việc đang gắn (sửa việc): giữ, không kiểm lại
 * @returns          các nguồn của việc, bỏ trùng, theo thứ tự chọn
 * @throws           ApiException 403 gắn nguồn mới mà không có quyền xem nguồn ở nhóm · 422 nguồn không có, hoặc nhóm của việc không dùng được
 */
export async function checkTaskSources(
  prisma: PrismaService,
  teamId: string,
  access: TeamAccess,
  userId: string,
  sourceIds: readonly string[],
  kept: readonly string[] = [],
): Promise<string[]> {
  const chosen = [...new Set(sourceIds)];
  const added = chosen.filter((sourceId) => !kept.includes(sourceId));
  if (!added.length) return chosen;
  if (!canSources(access)) throw new ApiException(403, TASK_MESSAGES.sourceForbidden);

  // Việc của nhóm: nguồn của nhóm hoặc chia sẻ cho nhóm; việc cá nhân: nguồn mình xem được ở bất kì nhóm nào
  const rows = await prisma.source.findMany({ where: { id: { in: added } }, select: { id: true, teamId: true, shares: { select: { teamId: true } } } });
  const accessByTeam = access.personal ? await accessByTeamOf(prisma, userId) : null;
  if (rows.length !== added.length || !rows.every((row) => sourceUsableByTask(teamId, accessByTeam, { teamId: row.teamId, shares: row.shares.map((share) => share.teamId) }))) throw new ApiException(422, TASK_MESSAGES.sourceNotAllowed);
  return chosen;
}

/**
 * Việc của một nhóm dùng được nguồn không: nguồn của nhóm hoặc chia sẻ cho nhóm; việc cá nhân: nguồn mình xem được ở bất kì nhóm nào.
 * @param teamId        nhóm của việc
 * @param accessByTeam  việc cá nhân: quyền của mình ở mọi nhóm; việc của nhóm: null
 * @param source        nguồn: nhóm sở hữu, các nhóm được chia sẻ
 * @returns             true nếu dùng được
 */
export function sourceUsableByTask(teamId: string, accessByTeam: ReadonlyMap<string, TeamAccess> | null, source: { teamId: string; shares: readonly string[] }): boolean {
  if (accessByTeam) return !!sourceViewFrom(accessByTeam, source.teamId, source.shares);
  return source.teamId === teamId || source.shares.includes(teamId);
}

/**
 * Dòng TaskSource của các nguồn mới gắn (thêm việc, sửa việc).
 * @param sourceIds  các nguồn mới
 * @param userId     người gắn
 * @param at         lúc gắn
 * @returns          dữ liệu tạo dòng (không kèm việc); lúc gắn cách nhau 1 ms để giữ thứ tự chọn (nguồn đầu hiện ở dòng việc)
 */
export const taskSourceLinks = (sourceIds: readonly string[], userId: string, at: Date): Prisma.TaskSourceCreateManyTaskInput[] =>
  sourceIds.map((sourceId, index) => ({ sourceId, linkedById: userId, linkedAt: new Date(at.getTime() + index) }));
