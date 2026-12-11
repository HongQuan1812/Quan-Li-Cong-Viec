/* HỢP ĐỒNG nhóm API Tag (docs 04, mục Tag công việc · docs 06, mục Tag nguồn): gắn tag cho việc, nguồn, tổ hợp để lọc; mỗi mục nhiều tag.
   Tag của nhóm: danh sách của nhóm, người sửa được (việc: Thêm việc; nguồn: Thêm, sửa nguồn) tạo, đổi tên, xóa · tag cá nhân: danh sách của nhóm cá nhân, chỉ mình thấy.
   Mỗi loại một danh sách riêng (TAG_KINDS); nguồn và tổ hợp dùng chung loại source. Danh sách trả kèm số mục mình thấy được có từng tag (khung Tag công việc, Tag nguồn).
   Gắn tag cá nhân cho một việc: TASK_ENDPOINTS.taskMyTags · gắn tag của một nhóm / của tôi cho nguồn, tổ hợp: SOURCE_ENDPOINTS.tags, SOURCE_GROUP_ENDPOINTS.tags. */
import { z } from 'zod';
import { normalizeText } from '../business-rules/lists--display-text';

/* ---------- Loại tag ---------- */

/** Các loại tag, mỗi loại một danh sách riêng: task = tag công việc · source = tag nguồn (nguồn và tổ hợp). */
export const TAG_KINDS = ['task', 'source'] as const;
export type TagKind = (typeof TAG_KINDS)[number];

/** Tên loại trong câu chữ, vd "tag công việc". */
export const TAG_KIND_LABEL: Record<TagKind, string> = { task: 'tag công việc', source: 'tag nguồn' };

/** Tên khung tag (đếm số mục có từng tag) của mỗi loại. */
export const TAG_CARD_TITLE: Record<TagKind, string> = { task: 'Tag công việc', source: 'Tag nguồn' };

/** Khung Tag nguồn đếm gì: nguồn (thẻ Nguồn) · tổ hợp (thẻ Tổ hợp nguồn). Gửi ở ?items= của danh sách tag loại source. */
export const SOURCE_TAG_ITEMS = ['sources', 'groups'] as const;
export type SourceTagItems = (typeof SOURCE_TAG_ITEMS)[number];

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const TAG_ENDPOINTS = {
  /** GET [?items=sources|groups, loại source] → TagListResponse: tag của nhóm, kèm số mục mình thấy được có từng tag (loại source: ở Kho nguồn, cần một trong ba quyền nguồn) ·
   *  POST TagRequest → Tag (201): tạo (người sửa được) */
  teamTags: '/teams/:teamId/tags/:kind',
  /** PUT TagRequest → Tag: đổi tên · DELETE → 204: xóa, bỏ tag khỏi mọi mục (người sửa được) */
  teamTag: '/teams/:teamId/tags/:kind/:tagId',
  /** GET [?items=sources|groups, loại source] → TagListResponse: tag cá nhân, kèm số mục ở trang "của tôi" · POST TagRequest → Tag (201): tạo */
  myTags: '/tags/mine/:kind',
  /** PUT TagRequest → Tag: đổi tên · DELETE → 204: xóa, bỏ luôn ở các mục đã gắn */
  myTag: '/tags/mine/:kind/:tagId',
} as const;

/**
 * Đường dẫn API danh sách tag của một nhóm.
 * @param teamId  id nhóm
 * @param kind    loại tag
 * @returns       vd '/teams/t1/tags/task'
 */
export function teamTagsPath(teamId: string, kind: TagKind): string {
  return TAG_ENDPOINTS.teamTags.replace(':teamId', encodeURIComponent(teamId)).replace(':kind', kind);
}

/**
 * Đường dẫn API một tag của một nhóm.
 * @param teamId  id nhóm
 * @param kind    loại tag
 * @param tagId   id tag
 * @returns       vd '/teams/t1/tags/task/t1-tag1'
 */
export function teamTagPath(teamId: string, kind: TagKind, tagId: string): string {
  return TAG_ENDPOINTS.teamTag.replace(':teamId', encodeURIComponent(teamId)).replace(':kind', kind).replace(':tagId', encodeURIComponent(tagId));
}

/**
 * Đường dẫn API danh sách tag cá nhân.
 * @param kind  loại tag
 * @returns     vd '/tags/mine/task'
 */
export function myTagsPath(kind: TagKind): string {
  return TAG_ENDPOINTS.myTags.replace(':kind', kind);
}

/**
 * Đường dẫn API một tag cá nhân.
 * @param kind   loại tag
 * @param tagId  id tag
 * @returns      vd '/tags/mine/task/tag-…'
 */
export function myTagPath(kind: TagKind, tagId: string): string {
  return TAG_ENDPOINTS.myTag.replace(':kind', kind).replace(':tagId', encodeURIComponent(tagId));
}

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Số kí tự nhiều nhất của tên tag. */
export const TAG_NAME_MAX = 60;

/** Số tag nhiều nhất gắn cho một mục (mỗi lớp: tag của nhóm, tag cá nhân). */
export const TAGS_PER_ITEM_MAX = 10;

/** Một tag (nhãn cạnh tên việc, ô Tag). */
export const TagSchema = z.object({ id: z.string(), name: z.string() });
export type Tag = z.infer<typeof TagSchema>;

/** Một dòng của khung tag (Tag công việc, Tag nguồn): tag kèm số mục có tag đó. */
export const TagStatSchema = TagSchema.extend({ count: z.number().int().min(0) });
export type TagStat = z.infer<typeof TagStatSchema>;

/** Trả về từ GET teamTags, myTags. */
export const TagListResponseSchema = z.object({
  /** theo thứ tự tạo (màu chấm theo thứ tự này) */
  tags: z.array(TagStatSchema),
  /** số mục chưa có tag nào (dòng Chưa có tag) */
  noneCount: z.number().int().min(0),
  /** người đang xem tạo, đổi tên, xóa được (nhóm: theo loại; của tôi: luôn được) */
  canEdit: z.boolean(),
});
export type TagListResponse = z.infer<typeof TagListResponseSchema>;

/** Body của POST tạo, PUT đổi tên. */
export const TagRequestSchema = z.object({ name: z.string() });
export type TagRequest = z.infer<typeof TagRequestSchema>;

/**
 * Một tag chọn ở ô Tag: tag có sẵn ({ id }) · tạo mới ngay trong ô ({ name }; trùng tên tag đã có thì máy chủ gắn tag đó).
 * Danh sách là của nhóm của mục (mục cá nhân, ô Tag cá nhân: tag cá nhân).
 */
export const TagInputSchema = z.union([z.object({ id: z.string() }), z.object({ name: z.string() })]);
export type TagInput = z.infer<typeof TagInputSchema>;

/** Các tag của ô Tag, theo thứ tự gắn. */
export const TagInputsSchema = z.array(TagInputSchema).max(TAGS_PER_ITEM_MAX);

/**
 * Tag của một nhóm gắn cho nguồn / tổ hợp (mục Tag ở trang nguồn, tổ hợp): mỗi nhóm mình vào được Kho nguồn có mục đó một dòng.
 * Nhóm cá nhân không có ở đây (tag cá nhân: myTags).
 */
export const ItemTeamTagsSchema = z.object({
  team: z.object({ id: z.string(), name: z.string() }),
  /** mình gắn được tag của nhóm này (Thêm, sửa nguồn ở nhóm đó) */
  canEdit: z.boolean(),
  tags: z.array(TagSchema),
});
export type ItemTeamTags = z.infer<typeof ItemTeamTagsSchema>;

/** Body của PUT tag của nguồn / tổ hợp: thay các tag của một nhóm (null: tag cá nhân). Tên mới thì tạo tag (cần quyền sửa danh sách). */
export const SetItemTagsRequestSchema = z.object({ teamId: z.string().nullable(), tags: TagInputsSchema });
export type SetItemTagsRequest = z.infer<typeof SetItemTagsRequestSchema>;

/**
 * Tên ô / dòng tag ở form, khung Thông tin (docs 04, mục Tag công việc · docs 06, mục Tag nguồn).
 * @param teamName  tên nhóm giữ danh sách; tag cá nhân: null
 * @returns         vd 'Tag nhóm Phòng Đào tạo' · 'Tag cá nhân'
 */
export function tagLayerLabel(teamName: string | null): string {
  return teamName === null ? 'Tag cá nhân' : `Tag nhóm ${teamName}`;
}

/**
 * Tên tag đã chuẩn hóa: bỏ khoảng trắng hai đầu, gộp khoảng trắng liền nhau.
 * @param name  tên gõ vào
 * @returns     vd 'Khảo  thí ' → 'Khảo thí'
 */
export function normalizeTagName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/**
 * Khóa so trùng tên tag (không phân biệt hoa thường).
 * @param name  tên
 * @returns     tên chuẩn hóa, chữ thường
 */
export function tagNameKey(name: string): string {
  return normalizeTagName(name).toLowerCase();
}

/**
 * Kiểm tên tag như máy chủ.
 * @param name       tên gõ vào
 * @param existing   các tag đang có trong cùng danh sách
 * @param editingId  tag đang đổi tên (bỏ qua chính nó); tạo mới: null
 * @returns          câu lỗi; đúng: undefined
 */
export function tagNameError(name: string, existing: readonly Tag[], editingId: string | null): string | undefined {
  const normalized = normalizeTagName(name);
  if (!normalized) return TAG_MESSAGES.nameRequired;
  if (normalized.length > TAG_NAME_MAX) return TAG_MESSAGES.nameTooLong;
  const key = tagNameKey(normalized);
  return existing.some((tag) => tag.id !== editingId && tagNameKey(tag.name) === key) ? TAG_MESSAGES.nameTaken : undefined;
}

/**
 * Kiểm các tag của ô Tag (tên tag tạo mới phải có, không quá dài; không quá TAGS_PER_ITEM_MAX tag).
 * @param inputs  các tag đã chọn
 * @returns       câu lỗi; đúng: undefined
 */
export function tagInputsError(inputs: readonly TagInput[]): string | undefined {
  if (inputs.length > TAGS_PER_ITEM_MAX) return TAG_MESSAGES.tooMany;
  for (const input of inputs) {
    if (!('name' in input)) continue;
    const normalized = normalizeTagName(input.name);
    if (!normalized) return TAG_MESSAGES.nameRequired;
    if (normalized.length > TAG_NAME_MAX) return TAG_MESSAGES.nameTooLong;
  }
  return undefined;
}

/**
 * Các tag khớp chữ gõ ở ô Tag (không phân biệt hoa thường, dấu), bỏ các tag đã chọn.
 * @param tags     danh sách tag
 * @param typed    chữ đang gõ; trống: mọi tag
 * @param chosen   id các tag đã chọn
 * @returns        các tag theo thứ tự danh sách
 */
export function matchingTags(tags: readonly Tag[], typed: string, chosen: ReadonlySet<string>): Tag[] {
  const needle = normalizeText(typed);
  return tags.filter((tag) => !chosen.has(tag.id) && normalizeText(tag.name).includes(needle));
}

/* ---------- Câu thông báo ---------- */

export const TAG_MESSAGES = {
  /** POST tạo */
  created: (name: string) => `Đã tạo tag “${name}”`,
  /** PUT đổi tên */
  renamed: (name: string) => `Đã đổi tên tag thành “${name}”`,
  /** DELETE: kèm số mục bỏ tag */
  deleted: (name: string, count: number, unit: string) => `Đã xóa tag “${name}”${count ? `, bỏ khỏi ${count} ${unit}` : ''}`,
  /** Lưu tag ở form Sửa của người chỉ đổi được tag */
  saved: 'Đã lưu tag',
  /** Đầu form Sửa của người chỉ được xem (docs 09, mục Form) */
  onlyTags: 'Bạn chỉ đổi được tag.',
  /** Dòng gợi ý dưới ô Tag cá nhân */
  personalHint: 'Chỉ mình bạn thấy.',
  /** Ô tag của nhóm khóa ở form Sửa, theo loại */
  teamLocked: {
    task: 'Cần quyền sửa việc để đổi.',
    source: 'Cần quyền Thêm, sửa nguồn ở nhóm này để đổi.',
  } satisfies Record<TagKind, string>,
  nameRequired: 'Nhập tên tag.',
  nameTooLong: `Tên tag tối đa ${TAG_NAME_MAX} kí tự.`,
  nameTaken: 'Đã có tag tên này.',
  tooMany: `Mỗi mục gắn tối đa ${TAGS_PER_ITEM_MAX} tag.`,
  /** Tạo, đổi tên, xóa tag của nhóm mà không có quyền (403), theo loại */
  editForbidden: {
    task: 'Bạn cần quyền Thêm việc để tạo, đổi tên, xóa tag công việc.',
    source: 'Bạn cần quyền Thêm, sửa nguồn để tạo, gắn, đổi tên, xóa tag nguồn.',
  } satisfies Record<TagKind, string>,
  /** Tag không có, hoặc không thuộc danh sách đó (404) */
  404: 'Không có tag này.',
  /** Chọn cho mục một tag không thuộc nhóm của mục / không phải của mình (422) */
  notInList: 'Tag đã chọn không còn, chọn lại nhé.',
  /** Body sai định dạng (422) */
  422: 'Thông tin tag chưa hợp lệ.',
} as const;
