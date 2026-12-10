/* Tin chưa đọc (docs 11, mục Tin chưa đọc): người khác đăng, đăng sau lúc mình vào nhóm mà qua đó mình thấy tin (nhóm sở hữu hoặc nhóm được chia sẻ),
   mình chưa đọc (chưa có dòng PostRead). Một luật SQL dùng chung cho nhãn Mới (bảng tin) và số tin chưa đọc (thẻ Tin tức, Tin của tôi). */
import { Prisma } from '../generated/prisma/client';
import type { PrismaService } from '../common/prisma.service';

/**
 * Tin p không phải mình đăng, mình chưa đọc.
 * @param viewerId  người xem
 * @returns         biểu thức SQL
 */
const notReadByMeSql = (viewerId: string) =>
  Prisma.sql`p."byId" IS DISTINCT FROM ${viewerId} AND NOT EXISTS (SELECT 1 FROM "PostRead" r WHERE r."postId" = p.id AND r."userId" = ${viewerId})`;

/** Tin p hiện ở nhóm của dòng thành viên m (nhóm sở hữu hoặc nhóm được chia sẻ) và đăng sau lúc vào nhóm đó. */
const seenViaMemberSql = Prisma.sql`(p."teamId" = m."teamId" OR EXISTS (SELECT 1 FROM "PostShare" ps WHERE ps."postId" = p.id AND ps."teamId" = m."teamId"))
  AND p.at >= m."joinedAt"`;

/**
 * Các tin chưa đọc trong một nhóm tin.
 * @param prisma    kết nối database
 * @param postIds   các tin (một trang của bảng tin)
 * @param teamIds   các nhóm của bảng tin: thẻ Tin tức: nhóm đó · Tin của tôi: mọi nhóm mình ở
 * @param viewerId  người xem
 * @returns         id các tin chưa đọc
 */
export async function unreadPostIds(prisma: PrismaService, postIds: readonly string[], teamIds: readonly string[], viewerId: string): Promise<Set<string>> {
  if (!postIds.length || !teamIds.length) return new Set();
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT p.id FROM "Post" p
    WHERE p.id IN (${Prisma.join(postIds)}) AND ${notReadByMeSql(viewerId)}
      AND EXISTS (SELECT 1 FROM "Member" m WHERE m."userId" = ${viewerId} AND m."teamId" IN (${Prisma.join(teamIds)}) AND ${seenViaMemberSql})`;
  return new Set(rows.map((row) => row.id));
}

/**
 * Số tin chưa đọc theo nhóm mình ở và tổng (mỗi tin đếm một lần).
 * @param prisma    kết nối database
 * @param viewerId  người xem
 * @returns         total: tổng · teams: id nhóm → số (nhóm không có tin chưa đọc thì không có)
 */
export async function countUnreadPosts(prisma: PrismaService, viewerId: string): Promise<{ total: number; teams: Record<string, number> }> {
  const rows = await prisma.$queryRaw<{ teamId: string; postId: string }[]>`
    SELECT m."teamId", p.id AS "postId" FROM "Member" m JOIN "Post" p ON ${seenViaMemberSql}
    WHERE m."userId" = ${viewerId} AND ${notReadByMeSql(viewerId)}`;
  const teams: Record<string, number> = {};
  for (const row of rows) teams[row.teamId] = (teams[row.teamId] ?? 0) + 1;
  return { total: new Set(rows.map((row) => row.postId)).size, teams };
}
