/* Các ô tag của form (TagLayerFields): dựng các ô của việc / nguồn / tổ hợp, tag đang chọn, ô nào có đổi (docs 04, mục Tag công việc · docs 06, mục Tag nguồn).
   Ô của nhóm sở hữu (mục cá nhân: Tag cá nhân) gửi cùng bản thêm / sửa; các ô khác lưu riêng sau đó, chỉ khi có đổi. */
import type { ItemTeamTags, SetItemTagsRequest, Tag, TagInput } from '@qlcv/shared';

/** Một ô tag của form. */
export interface TagLayer {
  /** nhóm giữ danh sách; Tag cá nhân: null */
  team: { id: string; name: string } | null;
  /** khóa (không gắn được tag của nhóm này) */
  locked: boolean;
  /** các tag đang gắn (form Thêm: []) */
  current: readonly Tag[];
}

/** Các tag đang chọn ở từng ô (khóa: tagLayerKey). */
export type TagValues = Record<string, TagInput[]>;

/** Một ô có đổi, để lưu riêng (PUT tag của nguồn / tổ hợp; việc: chỉ Tag cá nhân): nhóm (Tag cá nhân: null), các tag mới. */
export type TagLayerChange = SetItemTagsRequest;

/** Khóa của ô Tag cá nhân. */
const PERSONAL_KEY = 'personal';

/**
 * Khóa của một ô.
 * @param layer  ô
 * @returns      id nhóm; Tag cá nhân: 'personal'
 */
export const tagLayerKey = (layer: Pick<TagLayer, 'team'>) => layer.team?.id ?? PERSONAL_KEY;

/**
 * Khóa ô của nhóm sở hữu (ô gửi cùng bản thêm / sửa).
 * @param ownerTeamId  nhóm sở hữu; mục cá nhân: null
 * @returns            khóa ô
 */
export const ownerTagLayerKey = (ownerTeamId: string | null) => ownerTeamId ?? PERSONAL_KEY;

/**
 * Các tag đang chọn lúc mở form: các tag đang gắn của từng ô.
 * @param layers  các ô
 * @returns       tag đang chọn theo khóa ô
 */
export function tagValuesOf(layers: readonly TagLayer[]): TagValues {
  return Object.fromEntries(layers.map((layer) => [tagLayerKey(layer), layer.current.map((tag) => ({ id: tag.id }))]));
}

/**
 * Các ô form Thêm: ô của nhóm sở hữu (mục cá nhân thì không có), rồi Tag cá nhân.
 * @param ownerTeam  nhóm sở hữu đang chọn; Cá nhân / chưa chọn: null
 * @returns          các ô
 */
export function newTagLayers(ownerTeam: { id: string; name: string } | null): TagLayer[] {
  const personal: TagLayer = { team: null, locked: false, current: [] };
  return ownerTeam ? [{ team: ownerTeam, locked: false, current: [] }, personal] : [personal];
}

/**
 * Các ô form Sửa việc: Tag nhóm của việc (việc cá nhân thì không có; khóa khi không sửa được việc), rồi Tag cá nhân.
 * @param task     việc: nhóm, tag của nhóm, tag cá nhân
 * @param canEdit  sửa được việc
 * @returns        các ô
 */
export function taskTagLayers(task: { team: { id: string; name: string; personal: boolean }; tags: readonly Tag[]; myTags: readonly Tag[] }, canEdit: boolean): TagLayer[] {
  const personal: TagLayer = { team: null, locked: false, current: task.myTags };
  return task.team.personal ? [personal] : [{ team: task.team, locked: !canEdit, current: task.tags }, personal];
}

/**
 * Các ô form Sửa nguồn, tổ hợp: mỗi nhóm của mình có mục trong Kho nguồn một ô (máy chủ đã xếp: nhóm sở hữu trước), rồi Tag cá nhân.
 * @param item  nguồn / tổ hợp: tag của từng nhóm, tag cá nhân
 * @returns     các ô
 */
export function sourceTagLayers(item: { teamTags: readonly ItemTeamTags[]; myTags: readonly Tag[] }): TagLayer[] {
  return [...item.teamTags.map((entry): TagLayer => ({ team: entry.team, locked: !entry.canEdit, current: entry.tags })), { team: null, locked: false, current: item.myTags }];
}

/**
 * Các ô có đổi so với lúc mở form, trừ ô gửi cùng bản thêm / sửa.
 * @param layers    các ô
 * @param values    tag đang chọn
 * @param sentKey   khóa ô gửi cùng bản thêm / sửa; không gửi bản nào (chỉ đổi tag): null
 * @returns         các ô cần lưu riêng
 */
export function changedTagLayers(layers: readonly TagLayer[], values: TagValues, sentKey: string | null): TagLayerChange[] {
  const before = tagValuesOf(layers);
  return layers
    .filter((layer) => !layer.locked && tagLayerKey(layer) !== sentKey && JSON.stringify(values[tagLayerKey(layer)] ?? []) !== JSON.stringify(before[tagLayerKey(layer)]))
    .map((layer) => ({ teamId: layer.team?.id ?? null, tags: values[tagLayerKey(layer)] ?? [] }));
}
