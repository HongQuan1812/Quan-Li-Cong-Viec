/* Ai xem được nguồn (docs 03, 06): thành viên nhóm sở hữu hoặc một nhóm được chia sẻ, có một trong ba quyền nguồn ở nhóm đó (kể cả nhóm cá nhân).
   Sửa, chia sẻ theo quyền ở nhóm sở hữu; chỉ thấy qua nhóm được chia sẻ thì chỉ xem, trích.
   Dùng chung cho trang nguồn, tệp gốc (FilesController), danh sách. */
import { canSources, type TeamAccess } from '@qlcv/shared';
import type { PrismaService } from '../common/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import { teamAccessOfMember } from '../tasks/task-rows';

/** Người xem thấy nguồn: quyền ở nhóm sở hữu (thấy qua nhóm được chia sẻ: null). */
export interface SourceView {
  ownerAccess: TeamAccess | null;
}

/**
 * Điều kiện Prisma: nguồn của các nhóm, hoặc chia sẻ cho một trong các nhóm đó.
 * @param teamIds  các nhóm (mình vào được Kho nguồn)
 * @returns        điều kiện where của Source
 */
export function sourcesOfTeams(teamIds: readonly string[]): Prisma.SourceWhereInput {
  return { OR: [{ teamId: { in: [...teamIds] } }, { shares: { some: { teamId: { in: [...teamIds] } } } }] };
}

/**
 * Người xem có thấy một nguồn không, từ quyền của mình ở các nhóm.
 * @param accessByTeam   quyền của mình theo id nhóm (các nhóm mình ở)
 * @param teamId         nhóm sở hữu
 * @param sharedTeamIds  các nhóm được chia sẻ
 * @returns              quyền ở nhóm sở hữu; không xem được: null
 */
export function sourceViewFrom(accessByTeam: ReadonlyMap<string, TeamAccess>, teamId: string, sharedTeamIds: readonly string[]): SourceView | null {
  const viewable = (id: string) => {
    const access = accessByTeam.get(id);
    return access && canSources(access) ? access : null;
  };
  const ownerAccess = viewable(teamId);
  if (!ownerAccess && !sharedTeamIds.some(viewable)) return null;
  return { ownerAccess };
}

/**
 * Quyền của mình ở mọi nhóm mình đang ở (kể cả nhóm cá nhân).
 * @param prisma  kết nối database
 * @param userId  người xem
 * @returns       quyền theo id nhóm
 */
export async function accessByTeamOf(prisma: PrismaService, userId: string): Promise<Map<string, TeamAccess>> {
  const members = await prisma.member.findMany({ where: { userId }, include: { team: true, role: true } });
  return new Map(members.map((member) => [member.teamId, teamAccessOfMember(member, userId)]));
}

/**
 * Người xem có thấy nguồn theo id không (tệp gốc).
 * @param prisma    kết nối database
 * @param sourceId  id nguồn
 * @param userId    người xem
 * @returns         thấy được: SourceView; không có nguồn hoặc không xem được: null
 */
export async function sourceViewById(prisma: PrismaService, sourceId: string, userId: string): Promise<SourceView | null> {
  const source = await prisma.source.findUnique({ where: { id: sourceId }, select: { teamId: true, shares: { select: { teamId: true } } } });
  if (!source) return null;
  return sourceViewFrom(await accessByTeamOf(prisma, userId), source.teamId, source.shares.map((share) => share.teamId));
}
