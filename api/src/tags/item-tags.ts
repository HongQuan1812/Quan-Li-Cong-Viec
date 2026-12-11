/* Tag của nguồn, tổ hợp (docs 06, mục Tag nguồn): mỗi nhóm có mục trong Kho nguồn (nhóm sở hữu, nhóm được chia sẻ) gắn tag nguồn của nhóm đó,
   người có Thêm, sửa nguồn ở nhóm đó gắn được; tag cá nhân (nhóm cá nhân) ai xem được mục cũng gắn được. Mục cá nhân: tag của mục là tag cá nhân. */
import { TAG_MESSAGES, canEditSources, canSources, type ItemTeamTags, type Tag } from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import type { Viewer } from '../sources/source-access';
import type { TeamRow } from '../sources/source-teams';
import { personalTeamId } from '../teams/personal-team';

/** Đọc kèm mục: các tag đang gắn (mọi nhóm, mọi người; lọc theo người xem ở itemTagsOf). */
export const ITEM_TAGS_SELECT = { select: { tag: { select: { id: true, name: true, teamId: true, createdAt: true } } } } as const;

/** Một dòng gắn tag đọc theo ITEM_TAGS_SELECT. */
export interface ItemTagLink {
  tag: { id: string; name: string; teamId: string; createdAt: Date };
}

/**
 * Các tag của một danh sách gắn cho mục, theo thứ tự tạo tag.
 * @param links   các dòng gắn của mục
 * @param teamId  nhóm giữ danh sách
 * @returns       các tag
 */
export function tagsOfTeam(links: readonly ItemTagLink[], teamId: string): Tag[] {
  return links
    .map((link) => link.tag)
    .filter((tag) => tag.teamId === teamId)
    .sort((first, second) => first.createdAt.getTime() - second.createdAt.getTime() || first.id.localeCompare(second.id))
    .map(({ id, name }) => ({ id, name }));
}

/**
 * Tag người xem thấy của một nguồn / tổ hợp: của từng nhóm mình vào được Kho nguồn có mục (nhóm sở hữu trước, rồi theo tên), của tôi.
 * @param links   các dòng gắn của mục
 * @param team    nhóm sở hữu
 * @param shares  các nhóm được chia sẻ
 * @param viewer  người xem
 * @returns       teamTags, myTags theo SourceSummarySchema
 */
export function itemTagsOf(links: readonly ItemTagLink[], team: TeamRow, shares: readonly { team: TeamRow }[], viewer: Viewer): { teamTags: ItemTeamTags[]; myTags: Tag[] } {
  const sharedTeams = shares.map((share) => share.team).sort((first, second) => first.name.localeCompare(second.name, 'vi'));
  const teamTags = [team, ...sharedTeams].flatMap((one) => {
    const access = viewer.accessByTeam.get(one.id);
    if (one.personal || !access || !canSources(access)) return [];
    return [{ team: { id: one.id, name: one.name }, canEdit: canEditSources(access), tags: tagsOfTeam(links, one.id) }];
  });
  return { teamTags, myTags: tagsOfTeam(links, personalTeamId(viewer.userId)) };
}

/**
 * Nhóm giữ danh sách tag mà một lần đặt tag của mục được đổi (PUT tags của nguồn, tổ hợp).
 * @param teamId         nhóm chọn; null: tag cá nhân
 * @param ownerTeamId    nhóm sở hữu mục
 * @param sharedTeamIds  các nhóm được chia sẻ
 * @param viewer         người đặt
 * @returns              id nhóm (tag cá nhân: nhóm cá nhân)
 * @throws               ApiException 422 mục không ở Kho nguồn của nhóm, mình không vào được Kho nguồn đó · 403 không có Thêm, sửa nguồn ở nhóm đó
 */
export function tagLayerOf(teamId: string | null, ownerTeamId: string, sharedTeamIds: readonly string[], viewer: Viewer): string {
  if (teamId === null) return personalTeamId(viewer.userId);
  const access = viewer.accessByTeam.get(teamId);
  if ((teamId !== ownerTeamId && !sharedTeamIds.includes(teamId)) || !access || access.personal || !canSources(access)) throw new ApiException(422, TAG_MESSAGES.notInList);
  if (!canEditSources(access)) throw new ApiException(403, TAG_MESSAGES.editForbidden.source);
  return teamId;
}

/**
 * Các dòng gắn tag cần xóa khi thay các tag của một danh sách.
 * @param links      các dòng gắn đang có của mục
 * @param teamId     nhóm giữ danh sách
 * @param nextTagIds các tag mới của danh sách đó
 * @returns          id các tag bỏ đi
 */
export function removedTagIds(links: readonly ItemTagLink[], teamId: string, nextTagIds: readonly string[]): string[] {
  return tagsOfTeam(links, teamId)
    .map((tag) => tag.id)
    .filter((tagId) => !nextTagIds.includes(tagId));
}
