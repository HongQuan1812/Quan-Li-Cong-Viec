/* HỢP ĐỒNG nhóm API Tổ hợp nguồn (docs 06, mục Tổ hợp): danh sách tổ hợp (Kho nguồn của nhóm, Nguồn của tôi), trang tổ hợp, thêm, sửa, chia sẻ tổ hợp.
   Tổ hợp gom nhiều nguồn (một nguồn nằm được trong nhiều tổ hợp) và tệp riêng (chỉ thuộc tổ hợp, không vào Kho nguồn).
   Quyền như nguồn: xem khi có một trong ba quyền nguồn ở nhóm sở hữu hoặc một nhóm được chia sẻ; thêm, sửa cần Thêm, sửa nguồn, chia sẻ cần Chia sẻ nguồn ở nhóm sở hữu.
   Xem được tổ hợp thì xem được mọi nguồn, tệp trong tổ hợp. Thêm / sửa gửi multipart/form-data: trường 'group' là JSON, các trường 'files' là tệp riêng mới.
   Tệp riêng từ Google Drive: trường driveFiles của 'group' (tài khoản Drive của chính mình, id tệp); máy chủ kiểm tệp bằng token của người gửi.
   Trạng thái trích việc, số việc, Lịch sử chỉ tính việc mình xem được (docs 03). */
import { z } from 'zod';
import { RichTextDocSchema } from '../aux-schema/rich-text';
import { SOURCE_EXTRACT_LABEL, SOURCE_EXTRACT_STATUSES } from '../aux-schema/sources';
import { TASK_STATUSES } from '../aux-schema/tasks--status';
import type { ListSortRule } from '../aux-schema/lists';
import type { FieldOption } from '../aux-schema/lists';
import type { TableField } from '../business-rules/lists--query';
import { ListPageMetaSchema, PersonSchema } from './common';
import { DriveFileChoiceSchema } from './drive';
import { SourceFileSchema } from './files';
import { SOURCE_OWNER_OPTIONS, SourceSummarySchema, sourceFileError, sourceTagField, type SourceFileChoice } from './sources';
import { ItemTeamTagsSchema, TagInputsSchema, TagSchema, tagInputsError } from './tags';
import { TaskTeamSchema } from './tasks';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const SOURCE_GROUP_ENDPOINTS = {
  /** POST multipart (group: CreateSourceGroupRequest, files: tệp riêng) → SourceGroupDetail (201): thêm tổ hợp vào nhóm ở Thuộc nhóm (teamId null: nhóm cá nhân); cần Thêm, sửa nguồn ở nhóm đó */
  create: '/source-groups',
  /** GET ?<một trang> → SourceGroupPageResponse: Tổ hợp nguồn của Nguồn của tôi: tổ hợp ở mọi nhóm mình vào được Kho nguồn và tổ hợp chia sẻ cho các nhóm đó */
  mine: '/source-groups/mine',
  /** GET ?teamId=<nhóm của việc; việc cá nhân: bỏ trống> → SourceGroupPickResponse: ô Nguồn của form việc, Tổ hợp nguồn: tổ hợp chọn được
      (tổ hợp của nhóm và tổ hợp chia sẻ cho nhóm; việc cá nhân: tổ hợp ở Nguồn của tôi), mới tạo trước */
  pick: '/source-groups/pick',
  /** GET → SourceGroupDetail: trang tổ hợp (404 khi không xem được) · PUT multipart (group: EditSourceGroupRequest, files: tệp riêng mới) → SourceGroupDetail: sửa tổ hợp ·
      DELETE → 204: xóa tổ hợp (cùng quyền như sửa; 409 còn việc thuộc tổ hợp), xóa tệp riêng */
  group: '/source-groups/:groupId',
  /** PUT ShareSourceRequest → SourceGroupDetail: lưu danh sách nhóm được chia sẻ, cần Chia sẻ nguồn ở nhóm sở hữu; nhóm riêng tư mình không thấy đã được chia sẻ thì giữ */
  shares: '/source-groups/:groupId/shares',
  /** PUT SetItemTagsRequest → SourceGroupDetail: thay các tag của một nhóm hoặc của tôi (teamId null), như tag của nguồn */
  tags: '/source-groups/:groupId/tags',
  /** GET ?<một trang> → SourceGroupPageResponse: Tổ hợp nguồn của Kho nguồn (một trong ba quyền nguồn): tổ hợp của nhóm và tổ hợp nhóm khác chia sẻ cho */
  team: '/teams/:teamId/source-groups',
} as const;

/**
 * Đường dẫn API tag của một tổ hợp.
 * @param groupId  id tổ hợp
 * @returns        vd '/source-groups/g1/tags'
 */
export const sourceGroupTagsPath = (groupId: string) => SOURCE_GROUP_ENDPOINTS.tags.replace(':groupId', encodeURIComponent(groupId));

/**
 * Đường dẫn API của một tổ hợp.
 * @param groupId  id tổ hợp
 * @returns        vd '/source-groups/g1'
 */
export const sourceGroupPath = (groupId: string) => SOURCE_GROUP_ENDPOINTS.group.replace(':groupId', encodeURIComponent(groupId));

/**
 * Đường dẫn API lưu chia sẻ của một tổ hợp.
 * @param groupId  id tổ hợp
 * @returns        vd '/source-groups/g1/shares'
 */
export const sourceGroupSharesPath = (groupId: string) => SOURCE_GROUP_ENDPOINTS.shares.replace(':groupId', encodeURIComponent(groupId));

/**
 * Đường dẫn API Tổ hợp nguồn ở Kho nguồn một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/source-groups'
 */
export const teamSourceGroupsPath = (teamId: string) => SOURCE_GROUP_ENDPOINTS.team.replace(':teamId', encodeURIComponent(teamId));

/** Tên trường multipart của thêm / sửa tổ hợp: 'group' một lần, 'files' mỗi tệp riêng mới một lần. */
export const SOURCE_GROUP_FORM_PARTS = { group: 'group', files: 'files' } as const;

/** Số tệp riêng nhiều nhất của một tổ hợp. */
export const SOURCE_GROUP_FILES_MAX = 20;

/** Số nguồn nhiều nhất của một tổ hợp. */
export const SOURCE_GROUP_SOURCES_MAX = 50;

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Một tổ hợp ở danh sách (thẻ tổ hợp). Thời điểm là giờ Việt Nam 'YYYY-MM-DDTHH:mm'. */
export const SourceGroupSummarySchema = z.object({
  id: z.string(),
  /** nhóm sở hữu (Thuộc nhóm); nhóm cá nhân: personal = true, tên "Cá nhân" (của người khác: "Cá nhân của <tên>") */
  team: TaskTeamSchema,
  /** các nhóm được chia sẻ mà mình thấy được (nhóm mình ở, nhóm công khai), theo tên */
  shared: z.array(TaskTeamSchema),
  /** mình chỉ thấy tổ hợp qua nhóm được chia sẻ: chỉ xem, trích */
  viaShare: z.boolean(),
  title: z.string(),
  /** mô tả; không bắt buộc */
  description: RichTextDocSchema,
  /** các nguồn trong tổ hợp, theo thứ tự đưa vào */
  sources: z.array(SourceSummarySchema),
  /** tệp riêng, theo thứ tự tải lên */
  files: z.array(SourceFileSchema),
  /** người thêm; tài khoản đã xóa: null */
  createdBy: PersonSchema.nullable(),
  createdAt: z.string(),
  /** người đang xem sửa được tổ hợp (Thêm, sửa nguồn ở nhóm sở hữu) */
  canEdit: z.boolean(),
  /** người đang xem chia sẻ được tổ hợp (Chia sẻ nguồn ở nhóm sở hữu) */
  canShare: z.boolean(),
  /** còn việc thuộc tổ hợp (mọi nhóm, kể cả việc mình không xem được): nút xóa khóa (docs 06, mục Xóa) */
  inUse: z.boolean(),
  /** trạng thái trích việc: có việc mình xem được thuộc tổ hợp thì Đã trích việc */
  extract: z.enum(SOURCE_EXTRACT_STATUSES),
  /** tag của từng nhóm mình vào được Kho nguồn có tổ hợp này (nhóm sở hữu trước, rồi theo tên); không có nhóm cá nhân */
  teamTags: z.array(ItemTeamTagsSchema),
  /** tag của tôi (tổ hợp cá nhân của mình: tag của tổ hợp) */
  myTags: z.array(TagSchema),
});
export type SourceGroupSummary = z.infer<typeof SourceGroupSummarySchema>;

/** Một dòng Lịch sử của tổ hợp (groupPage của bản mẫu): tạo, thêm nguồn, tải lên tệp riêng, gắn vào việc (việc mình xem được thuộc tổ hợp). */
export const SourceGroupEventSchema = z.object({
  kind: z.enum(['create', 'addSource', 'addFiles', 'link']),
  /** người làm; tài khoản đã xóa, việc AI đề xuất: null */
  by: PersonSchema.nullable(),
  /** việc AI đề xuất (người làm hiện là "AI") */
  ai: z.boolean(),
  /** giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  at: z.string(),
  /** thêm nguồn: nguồn đó; dòng khác: null */
  source: z.object({ id: z.string(), title: z.string() }).nullable(),
  /** tải lên tệp riêng: số tệp; dòng khác: 0 */
  fileCount: z.number().int().min(0),
  /** gắn vào việc: việc đó, trạng thái hiện (màu chấm); dòng khác: null */
  task: z.object({ id: z.number().int().positive(), title: z.string(), status: z.enum(TASK_STATUSES) }).nullable(),
});
export type SourceGroupEvent = z.infer<typeof SourceGroupEventSchema>;

/** Trang tổ hợp: thêm số việc, Lịch sử, nhóm chọn sẵn của + Thêm việc. */
export const SourceGroupDetailSchema = SourceGroupSummarySchema.extend({
  /** Số công việc thuộc tổ hợp (việc mình xem được) */
  taskCount: z.number().int().min(0),
  /** Lịch sử, cũ nhất trước */
  history: z.array(SourceGroupEventSchema),
  /** + Thêm việc: ô Thuộc nhóm chọn sẵn nhóm sở hữu khi mình ở nhóm đó, không thì nhóm được chia sẻ đầu tiên mình ở (theo tên); không có nhóm nào: null (Cá nhân) */
  taskTeamId: z.string().nullable(),
});
export type SourceGroupDetail = z.infer<typeof SourceGroupDetailSchema>;

/** Trả về từ GET danh sách tổ hợp: một trang, kèm tổng số và lựa chọn lọc. */
export const SourceGroupPageResponseSchema = ListPageMetaSchema.extend({ groups: z.array(SourceGroupSummarySchema) });
export type SourceGroupPageResponse = z.infer<typeof SourceGroupPageResponseSchema>;

/** Trả về từ GET /source-groups/pick: ô Nguồn của form việc, Tổ hợp nguồn. */
export const SourceGroupPickResponseSchema = z.object({
  /** có Thêm, sửa nguồn ở nhóm của việc: nút + Tạo tổ hợp */
  canAdd: z.boolean(),
  /** tổ hợp chọn được, mới tạo trước; không có quyền xem nguồn: rỗng */
  groups: z.array(SourceGroupSummarySchema),
});
export type SourceGroupPickResponse = z.infer<typeof SourceGroupPickResponseSchema>;

/** Các ô sửa được của tổ hợp (form Thêm / sửa tổ hợp). Kiểm ô bắt buộc bằng sourceGroupFormErrors. */
const groupFields = {
  title: z.string().max(300),
  description: RichTextDocSchema,
  /** ô Nguồn: các nguồn của tổ hợp, theo thứ tự */
  sourceIds: z.array(z.string()).max(SOURCE_GROUP_SOURCES_MAX).default([]),
  /** tệp riêng mới chọn trên Google Drive, thêm vào sau tệp tải lên */
  driveFiles: z.array(DriveFileChoiceSchema).max(SOURCE_GROUP_FILES_MAX).default([]),
  /** ô Tag: tag của nhóm sở hữu (tổ hợp cá nhân: tag của tôi); tên mới thì tạo. Sửa: thay các tag của nhóm sở hữu */
  tags: TagInputsSchema.default([]),
};

/** Trường 'group' của POST /source-groups. teamId: nhóm ở Thuộc nhóm; null = nhóm cá nhân. Không đổi được sau khi thêm.
    sharedTeamIds: ô Chia sẻ cho (cần Chia sẻ nguồn ở nhóm sở hữu khi có nhóm). */
export const CreateSourceGroupRequestSchema = z.object({ teamId: z.string().nullable(), sharedTeamIds: z.array(z.string()).max(200).default([]), ...groupFields });
export type CreateSourceGroupRequest = z.infer<typeof CreateSourceGroupRequestSchema>;

/** Trường 'group' của PUT /source-groups/:groupId. keepFileIds: tệp riêng giữ lại (bỏ khỏi danh sách là xóa tệp); tệp mới gửi ở 'files', tệp Drive mới ở driveFiles. */
export const EditSourceGroupRequestSchema = z.object({ ...groupFields, keepFileIds: z.array(z.string()).max(SOURCE_GROUP_FILES_MAX).default([]) });
export type EditSourceGroupRequest = z.infer<typeof EditSourceGroupRequestSchema>;

export type SourceGroupFormErrors = Partial<Record<'title' | 'tags' | 'files', string>>;

/**
 * Kiểm form Thêm / sửa tổ hợp như máy chủ: tên bắt buộc; tệp riêng đúng định dạng, không quá cỡ, không quá số tệp.
 * @param groupInput  các ô
 * @param files       tệp riêng sau khi lưu: tệp giữ lại và tệp mới (tải lên, Drive: tên, cỡ); tệp giữ lại đã kiểm lúc thêm nên chỉ đếm
 * @returns           lỗi theo ô; rỗng là đúng hết
 */
export function sourceGroupFormErrors(groupInput: Pick<EditSourceGroupRequest, 'title' | 'tags'>, files: { kept: number; added: readonly SourceFileChoice[] }): SourceGroupFormErrors {
  const errors: SourceGroupFormErrors = {};
  if (!groupInput.title.trim()) errors.title = SOURCE_GROUP_MESSAGES.titleRequired;
  const tagsError = tagInputsError(groupInput.tags);
  if (tagsError) errors.tags = tagsError;
  const fileError = files.added.map(sourceFileError).find(Boolean);
  if (fileError) errors.files = fileError;
  else if (files.kept + files.added.length > SOURCE_GROUP_FILES_MAX) errors.files = SOURCE_GROUP_MESSAGES.tooManyFiles;
  return errors;
}

/* ---------- Danh sách tổ hợp ---------- */

/** Cột của danh sách tổ hợp có thể tìm, lọc, sắp xếp (máy chủ khai báo cùng key). Nhóm: chỉ Nguồn của tôi; Thuộc: chỉ Kho nguồn. */
export const SOURCE_GROUP_LIST_QUERY_FIELDS = [
  { key: 'title', type: 'text' },
  { key: 'sourceCount', type: 'number' },
  { key: 'extract', type: 'select' },
  { key: 'source', type: 'text' },
  { key: 'files', type: 'select' },
  { key: 'createdBy', type: 'select' },
  { key: 'createdAt', type: 'datetime' },
  { key: 'team', type: 'select' },
  { key: 'owner', type: 'select' },
  { key: 'tag', type: 'select' },
] as const;

/** Lựa chọn lọc Tệp riêng (GROUP_FIELDS của bản mẫu): Có / Không có tệp riêng, Mất tệp riêng, Tệp riêng đã sửa. */
export const SOURCE_GROUP_FILES_OPTIONS = [
  { value: 'has', label: 'Có tệp riêng' },
  { value: 'none', label: 'Không có tệp riêng' },
  { value: 'lost', label: 'Mất tệp riêng' },
  { value: 'edited', label: 'Tệp riêng đã sửa' },
] as const;

/** Thứ tự danh sách tổ hợp khi chưa chọn sắp xếp: mới tạo trước. */
export const SOURCE_GROUP_LIST_DEFAULT_SORTING: ListSortRule[] = [{ id: 'createdAt', desc: true }];

/** Số thẻ tổ hợp mỗi trang. */
export const SOURCE_GROUP_PAGE_SIZE = 12;

/**
 * Tình trạng tệp riêng để lọc: mất tệp trước, rồi đã sửa, rồi có / không có tệp.
 * @param group  tổ hợp
 * @returns      một giá trị của SOURCE_GROUP_FILES_OPTIONS
 */
function groupFilesValue(group: Pick<SourceGroupSummary, 'files'>): (typeof SOURCE_GROUP_FILES_OPTIONS)[number]['value'] {
  if (group.files.some((file) => file.missing)) return 'lost';
  if (group.files.some((file) => file.changedAt)) return 'edited';
  return group.files.length ? 'has' : 'none';
}

/**
 * Các cột của danh sách tổ hợp (GROUP_FIELDS của bản mẫu): Tên tổ hợp, Số nguồn, Trích việc, Nguồn, Tệp riêng, Tạo, Ngày tạo.
 * @param viewTeamId  Kho nguồn đang xem: thêm cột lọc Thuộc · Nguồn của tôi (null): thêm cột Nhóm
 * @param tags        lựa chọn của cột Tag (tag của nhóm đang xem / của tôi)
 * @returns           cột theo thứ tự ở bảng Sắp xếp / Lọc
 */
export function sourceGroupListFields(viewTeamId: string | null, tags: readonly FieldOption[] = []): TableField<SourceGroupSummary>[] {
  const filesOption = (group: SourceGroupSummary) => SOURCE_GROUP_FILES_OPTIONS.find((option) => option.value === groupFilesValue(group))!;
  const fields: TableField<SourceGroupSummary>[] = [
    { key: 'title', label: 'Tên tổ hợp', type: 'text', getValue: (group) => group.title },
    { key: 'sourceCount', label: 'Số nguồn', type: 'number', getValue: (group) => group.sources.length },
    {
      key: 'extract',
      label: 'Trích việc',
      type: 'select',
      getValue: (group) => group.extract,
      getLabel: (group) => SOURCE_EXTRACT_LABEL[group.extract],
      options: SOURCE_EXTRACT_STATUSES.map((status) => ({ value: status, label: SOURCE_EXTRACT_LABEL[status] })),
      getOrder: (group) => SOURCE_EXTRACT_STATUSES.indexOf(group.extract),
    },
    { key: 'source', label: 'Nguồn', type: 'text', getValue: (group) => group.sources.map((source) => source.title).join(' · ') || null, sortable: false },
    {
      key: 'files',
      label: 'Tệp riêng',
      type: 'select',
      getValue: (group) => filesOption(group).value,
      getLabel: (group) => filesOption(group).label,
      options: SOURCE_GROUP_FILES_OPTIONS,
      sortable: false,
    },
    { key: 'createdBy', label: 'Người tạo', type: 'select', getValue: (group) => group.createdBy?.id ?? null, getLabel: (group) => group.createdBy?.name ?? '' },
    { key: 'createdAt', label: 'Ngày tạo', type: 'datetime', getValue: (group) => group.createdAt },
    sourceTagField(viewTeamId, tags),
  ];
  if (viewTeamId === null) return [...fields, { key: 'team', label: 'Nhóm', type: 'select', getValue: (group) => group.team.id, getLabel: (group) => group.team.name }];
  const ownerOption = (group: SourceGroupSummary) => SOURCE_OWNER_OPTIONS[group.team.id === viewTeamId ? 0 : 1];
  return [
    ...fields,
    {
      key: 'owner',
      label: 'Thuộc',
      type: 'select',
      getValue: (group) => ownerOption(group).value,
      getLabel: (group) => ownerOption(group).label,
      options: SOURCE_OWNER_OPTIONS,
    },
  ];
}

/* ---------- Câu thông báo ---------- */

export const SOURCE_GROUP_MESSAGES = {
  /** POST thêm tổ hợp (như bản mẫu) */
  created: 'Đã thêm tổ hợp',
  /** PUT sửa tổ hợp (như bản mẫu) */
  saved: 'Đã lưu tổ hợp',
  titleRequired: 'Nhập tên tổ hợp.',
  tooManyFiles: `Tổ hợp có tối đa ${SOURCE_GROUP_FILES_MAX} tệp riêng.`,
  /** Ô Thuộc nhóm (như bản mẫu) */
  ownerHint: 'Cá nhân: chỉ bạn và các nhóm được chia sẻ thấy. Đổi nhóm thì danh sách nguồn đổi theo.',
  /** Ô Thuộc nhóm khi tạo tổ hợp từ form việc (như bản mẫu) */
  fromTaskHint: 'Tổ hợp tạo từ form việc thuộc nhóm của việc.',
  /** Tên tổ hợp mặc định khi tạo từ form việc, ô tìm trống (defName của bản mẫu) */
  fromTaskTitle: (taskTitle: string) => `Tổ hợp cho việc mới${taskTitle ? ` – ${taskTitle}` : ''}`,
  /** Ô Thuộc nhóm của hộp Thêm nguồn mở từ form tổ hợp */
  newSourceHint: 'Nguồn thêm từ form tổ hợp thuộc nhóm của tổ hợp.',
  /** Ô Tệp riêng của tổ hợp (như bản mẫu) */
  filesHint: 'VD: ảnh chụp tin nhắn chỉ đạo, tài liệu nhận thêm. Tệp chỉ thuộc tổ hợp này, không vào Kho nguồn; xóa tổ hợp là xóa luôn các tệp này.',
  /** Nguồn chọn không có, hoặc nhóm sở hữu không dùng được (422) */
  sourceNotAllowed: 'Nguồn không còn, hoặc nhóm sở hữu tổ hợp không dùng được nguồn này.',
  /** Tệp riêng giữ lại không thuộc tổ hợp (422) */
  fileNotInGroup: 'Tệp riêng không thuộc tổ hợp này.',
  /** DELETE xóa tổ hợp (như bản mẫu) */
  deleted: 'Đã xóa tổ hợp.',
  /** Còn việc thuộc tổ hợp (mọi nhóm): nút xóa khóa, title; DELETE trả 409 */
  inUse: 'Đang có công việc thuộc tổ hợp này',
  /** Không có quyền Thêm, sửa nguồn ở nhóm (403) */
  403: 'Bạn không có quyền thêm, sửa tổ hợp ở nhóm này.',
  /** Không có tổ hợp, hoặc không xem được (404) */
  404: 'Không có tổ hợp này, hoặc bạn không có quyền xem.',
  /** Body sai định dạng (422) */
  422: 'Thông tin tổ hợp chưa hợp lệ.',
} as const;
