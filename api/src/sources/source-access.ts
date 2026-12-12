/* Ai xem được nguồn, tổ hợp (docs 03, 06): thành viên nhóm sở hữu hoặc một nhóm được chia sẻ, có một trong ba quyền nguồn ở nhóm đó (kể cả nhóm cá nhân).
   Xem được tổ hợp thì xem được mọi nguồn trong tổ hợp. Sửa, chia sẻ theo quyền ở nhóm sở hữu; chỉ thấy qua nhóm được chia sẻ (hoặc qua tổ hợp) thì chỉ xem, trích.
   Dùng chung cho trang nguồn, trang tổ hợp, tệp (FilesController), danh sách. */
import { canSources, type TeamAccess } from '@qlcv/shared';
import type { PrismaService } from '../common/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import { MEMBER_ACCESS_INCLUDE, teamAccessOfMember } from '../tasks/task-rows';

/** Người xem thấy nguồn / tổ hợp: quyền ở nhóm sở hữu (thấy qua nhóm được chia sẻ, qua tổ hợp: null). */
export interface SourceView {
  ownerAccess: TeamAccess | null;
}

/** Người xem: id, quyền ở mọi nhóm mình ở. */
export interface Viewer {
  userId: string;
  accessByTeam: Map<string, TeamAccess>;
}

/** Nhóm sở hữu, nhóm được chia sẻ của một tổ hợp, đủ để biết ai xem được. */
export interface GroupTeams {
  teamId: string;
  shares: readonly { teamId: string }[];
}

/**
 * Các nhóm xem được qua tổ hợp: nhóm sở hữu, nhóm được chia sẻ của các tổ hợp chứa nguồn.
 * @param groups  các tổ hợp chứa nguồn
 * @returns       id các nhóm
 */
export const groupTeamIdsOf = (groups: readonly GroupTeams[]) => groups.flatMap((group) => [group.teamId, ...group.shares.map((share) => share.teamId)]);

/** Đọc kèm nguồn để biết xem được qua tổ hợp không: nhóm sở hữu, nhóm được chia sẻ của các tổ hợp chứa nguồn. */
export const SOURCE_GROUP_TEAMS_SELECT = { groupItems: { select: { group: { select: { teamId: true, shares: { select: { teamId: true } } } } } } } as const;

/**
 * Điều kiện Prisma: nguồn của các nhóm, hoặc chia sẻ cho một trong các nhóm đó.
 * @param teamIds  các nhóm (mình vào được Kho nguồn)
 * @returns        điều kiện where của Source
 */
export function sourcesOfTeams(teamIds: readonly string[]): Prisma.SourceWhereInput {
  return { OR: [{ teamId: { in: [...teamIds] } }, { shares: { some: { teamId: { in: [...teamIds] } } } }] };
}

/**
 * Điều kiện Prisma: tổ hợp của các nhóm, hoặc chia sẻ cho một trong các nhóm đó.
 * @param teamIds  các nhóm (mình vào được Kho nguồn)
 * @returns        điều kiện where của SourceGroup
 */
export function groupsOfTeams(teamIds: readonly string[]): Prisma.SourceGroupWhereInput {
  return { OR: [{ teamId: { in: [...teamIds] } }, { shares: { some: { teamId: { in: [...teamIds] } } } }] };
}

/**
 * Người xem có thấy một nguồn / tổ hợp không, từ quyền của mình ở các nhóm.
 * @param accessByTeam    quyền của mình theo id nhóm (các nhóm mình ở)
 * @param teamId          nhóm sở hữu
 * @param sharedTeamIds   các nhóm được chia sẻ
 * @param viaGroupTeamIds nguồn: các nhóm xem được qua tổ hợp chứa nguồn (groupTeamIdsOf); tổ hợp: bỏ trống
 * @returns               quyền ở nhóm sở hữu; không xem được: null
 */
export function sourceViewFrom(
  accessByTeam: ReadonlyMap<string, TeamAccess>,
  teamId: string,
  sharedTeamIds: readonly string[],
  viaGroupTeamIds: readonly string[] = [],
): SourceView | null {
  const viewable = (id: string) => {
    const access = accessByTeam.get(id);
    return access && canSources(access) ? access : null;
  };
  const ownerAccess = viewable(teamId);
  if (!ownerAccess && !sharedTeamIds.some(viewable) && !viaGroupTeamIds.some(viewable)) return null;
  return { ownerAccess };
}

/**
 * Các nhóm mình vào được Kho nguồn (một trong ba quyền nguồn), kể cả nhóm cá nhân: phạm vi của Nguồn của tôi.
 * @param viewer  người xem
 * @returns       id các nhóm
 */
export function sourceTeamIdsOf(viewer: Viewer): string[] {
  return [...viewer.accessByTeam].filter(([, access]) => canSources(access)).map(([teamId]) => teamId);
}

/**
 * Quyền của mình ở mọi nhóm mình đang ở (kể cả nhóm cá nhân).
 * @param prisma  kết nối database
 * @param userId  người xem
 * @returns       quyền theo id nhóm
 */
export async function accessByTeamOf(prisma: PrismaService, userId: string): Promise<Map<string, TeamAccess>> {
  const members = await prisma.member.findMany({ where: { userId }, include: MEMBER_ACCESS_INCLUDE });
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
  const source = await prisma.source.findUnique({ where: { id: sourceId }, select: { teamId: true, shares: { select: { teamId: true } }, ...SOURCE_GROUP_TEAMS_SELECT } });
  if (!source) return null;
  const viaGroups = groupTeamIdsOf(source.groupItems.map((item) => item.group));
  return sourceViewFrom(await accessByTeamOf(prisma, userId), source.teamId, source.shares.map((share) => share.teamId), viaGroups);
}

/**
 * Người xem có thấy tổ hợp theo id không (tệp riêng).
 * @param prisma   kết nối database
 * @param groupId  id tổ hợp
 * @param userId   người xem
 * @returns        thấy được: SourceView; không có tổ hợp hoặc không xem được: null
 */
export async function groupViewById(prisma: PrismaService, groupId: string, userId: string): Promise<SourceView | null> {
  const group = await prisma.sourceGroup.findUnique({ where: { id: groupId }, select: { teamId: true, shares: { select: { teamId: true } } } });
  if (!group) return null;
  return sourceViewFrom(await accessByTeamOf(prisma, userId), group.teamId, group.shares.map((share) => share.teamId));
}
