/* Tên nhóm sở hữu, nhóm được chia sẻ của nguồn, tổ hợp (docs 06): nhóm cá nhân ghi "Cá nhân" / "Cá nhân của <tên>"; tên nhóm riêng tư mình không ở không trả về. */
import { SOURCE_MESSAGES, type TaskTeam } from '@qlcv/shared';
import type { Prisma } from '../generated/prisma/client';
import { personalTeamId } from '../teams/personal-team';
import type { Viewer } from './source-access';

/** Một nhóm đọc kèm nguồn, tổ hợp: đủ để ghi tên (nhóm cá nhân của người khác: tên chủ), biết mình thấy được không. */
export const TEAM_SELECT = { id: true, name: true, personal: true, visibility: true, owner: { select: { name: true } } } satisfies Prisma.TeamSelect;

export type TeamRow = Prisma.TeamGetPayload<{ select: typeof TEAM_SELECT }>;

/**
 * Nhóm thấy được: nhóm mình ở hoặc nhóm công khai (không lộ tên nhóm riêng tư mình không ở), trừ nhóm cá nhân.
 * @param team    nhóm
 * @param viewer  người xem
 * @returns       true nếu ghi tên nhóm được
 */
export const isVisibleTeam = (team: Pick<TeamRow, 'id' | 'personal' | 'visibility'>, viewer: Viewer) =>
  !team.personal && (viewer.accessByTeam.has(team.id) || team.visibility === 'public');

/**
 * Tên một nhóm như ở ô Thuộc nhóm: nhóm cá nhân của mình "Cá nhân", của người khác "Cá nhân của <tên>".
 * @param team    nhóm
 * @param viewer  người xem
 * @returns       id, tên, nhóm cá nhân không
 */
export function teamOf(team: TeamRow, viewer: Viewer): TaskTeam {
  if (!team.personal) return { id: team.id, name: team.name, personal: false };
  const name = team.id === personalTeamId(viewer.userId) ? SOURCE_MESSAGES.personalTeam : SOURCE_MESSAGES.personalTeamOf(team.owner?.name ?? '');
  return { id: team.id, name, personal: true };
}

/**
 * Các nhóm được chia sẻ mà mình thấy được, theo tên.
 * @param shares  dòng chia sẻ kèm nhóm
 * @param viewer  người xem
 * @returns       nhóm theo TaskTeamSchema
 */
export function visibleSharedTeams(shares: readonly { team: TeamRow }[], viewer: Viewer): TaskTeam[] {
  return shares
    .map((share) => share.team)
    .filter((team) => isVisibleTeam(team, viewer))
    .map((team) => teamOf(team, viewer))
    .sort((first, second) => first.name.localeCompare(second.name, 'vi'));
}

/**
 * Ô Thuộc nhóm chọn sẵn khi bấm + Thêm việc ở trang nguồn / tổ hợp: nhóm sở hữu khi mình ở nhóm đó, không thì nhóm được chia sẻ đầu tiên (theo tên) mình ở.
 * Không xét quyền Thêm việc: form báo lỗi, người dùng đổi nhóm (docs 04).
 * @param team    nhóm sở hữu
 * @param shares  dòng chia sẻ kèm nhóm
 * @param viewer  người xem
 * @returns       id nhóm; không có nhóm nào: null (Cá nhân)
 */
export function taskTeamIdOf(team: TeamRow, shares: readonly { team: TeamRow }[], viewer: Viewer): string | null {
  const sharedTeams = shares.map((share) => share.team).sort((first, second) => first.name.localeCompare(second.name, 'vi'));
  return [team, ...sharedTeams].find((one) => !one.personal && viewer.accessByTeam.has(one.id))?.id ?? null;
}
