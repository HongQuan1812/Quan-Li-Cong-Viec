/* HỢP ĐỒNG nhóm API Nguồn (docs 06): Nguồn của tôi, Kho nguồn của nhóm (kèm thẻ Dung lượng nguồn), trang nguồn, thêm, sửa, chia sẻ nguồn, chủ thể ban hành gợi ý; tệp gốc.
   Chia sẻ: nhóm được chia sẻ xem, gắn vào việc, trích được; không sửa, xóa, chia sẻ tiếp được. Tên nhóm riêng tư mình không ở không trả về.
   Thêm / sửa nguồn gửi multipart/form-data: trường 'source' là JSON (CreateSourceRequest / EditSourceRequest), trường 'file' là tệp gốc từ máy;
   tệp từ Google Drive gửi ở source.drive (không kèm 'file'). Sửa: không gửi tệp nào thì giữ tệp cũ (kể cả tài khoản Drive cũ).
   Trạng thái trích việc, số việc, Lịch sử chỉ tính việc mình xem được (docs 03). Ô Nguồn của form việc lấy danh sách nguồn chọn được ở pick.
   Tổ hợp: source-groups.ts (thẻ Dung lượng nguồn ở đây có phần Tổ hợp; trang nguồn có mục Tổ hợp, Lịch sử có Đưa vào tổ hợp).
   Thẻ Dung lượng nguồn: các loại chỉ tính tệp tải lên, tệp trên Drive gom vào phần Google Drive. */
import { z } from 'zod';
import { RichTextDocSchema } from '../aux-schema/rich-text';
import { SOURCE_EXTRACT_LABEL, SOURCE_EXTRACT_STATUSES, SOURCE_TYPES, SOURCE_TYPE_LABEL, type SourceType } from '../aux-schema/sources';
import { TASK_STATUSES } from '../aux-schema/tasks--status';
import type { ListSortRule } from '../aux-schema/lists';
import type { FieldOption } from '../aux-schema/lists';
import type { TableField } from '../business-rules/lists--query';
import { SOURCE_FILE_HINT, SOURCE_FILE_MAX_MB, fileExtension, sourceTypeOf } from '../business-rules/sources';
import { TRANSCRIPT_MAX_LENGTH } from '../business-rules/sources--transcript';
import { ListPageMetaSchema, PersonSchema } from './common';
import { DriveFileChoiceSchema } from './drive';
import { SourceFileSchema } from './files';
import { ItemTeamTagsSchema, TagInputsSchema, TagSchema, tagInputsError } from './tags';
import { TaskTeamSchema, isVietnamTime } from './tasks';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const SOURCE_ENDPOINTS = {
  /** POST multipart (source: CreateSourceRequest, file) → SourceDetail (201): thêm nguồn vào nhóm đã chọn ở Thuộc nhóm (teamId null: nhóm cá nhân); cần Thêm, sửa nguồn ở nhóm đó */
  create: '/sources',
  /** GET ?<một trang> → SourcePageResponse: Nguồn của tôi, nguồn ở mọi nhóm mình vào được Kho nguồn (kể cả nhóm cá nhân) và nguồn chia sẻ cho các nhóm đó, cột theo sourceListFields(null) */
  mine: '/sources/mine',
  /** GET → SourceStorageResponse: thẻ Dung lượng nguồn của Nguồn của tôi (mọi nguồn, không theo tìm, lọc) */
  mineStorage: '/sources/mine/storage',
  /** GET → SourceShareTeamsResponse: các nhóm chia sẻ được (nhóm mình đang ở, trừ nhóm cá nhân), theo tên */
  shareTeams: '/sources/share-teams',
  /** GET ?teamId=<nhóm của việc; việc cá nhân: bỏ trống> → SourcePickResponse: ô Nguồn của form việc: nguồn chọn được (nguồn của nhóm và nguồn chia sẻ cho nhóm;
   *  việc cá nhân: Nguồn của tôi), ngày ban hành mới trước, kèm có được xem / thêm nguồn ở nhóm đó không */
  pick: '/sources/pick',
  /** GET → SourceIssuersResponse: chủ thể ban hành gợi ý: các chủ thể đã nhập ở nguồn mình xem được, theo tên */
  issuers: '/sources/issuers',
  /** GET → SourceDetail: trang nguồn (404 khi không xem được) · PUT multipart (source: EditSourceRequest, file nếu thay tệp) → SourceDetail: sửa nguồn, cần Thêm, sửa nguồn ở nhóm của nguồn ·
      DELETE → 204: xóa nguồn (cùng quyền như sửa; 409 còn việc gắn), bỏ khỏi mọi tổ hợp, xóa tệp gốc */
  source: '/sources/:sourceId',
  /** PUT ShareSourceRequest → SourceDetail: lưu danh sách nhóm được chia sẻ, cần Chia sẻ nguồn ở nhóm sở hữu; nhóm riêng tư mình không thấy đã được chia sẻ thì giữ */
  shares: '/sources/:sourceId/shares',
  /** PUT TranscriptRequest → SourceDetail: thêm / sửa transcript của ghi âm · DELETE → SourceDetail: xóa transcript. Cần Thêm, sửa nguồn ở nhóm sở hữu; tệp gốc không phải ghi âm: 422 */
  transcript: '/sources/:sourceId/transcript',
  /** PUT SetItemTagsRequest → SourceDetail: thay các tag của một nhóm (Thêm, sửa nguồn ở nhóm đó, nguồn ở Kho nguồn của nhóm) hoặc của tôi (teamId null; ai xem được cũng được) */
  tags: '/sources/:sourceId/tags',
  /** GET ?<một trang> → SourcePageResponse: Kho nguồn của nhóm (một trong ba quyền nguồn): nguồn của nhóm và nguồn nhóm khác chia sẻ cho, cột theo sourceListFields(teamId) */
  team: '/teams/:teamId/sources',
  /** GET → SourceStorageResponse: thẻ Dung lượng nguồn của Kho nguồn (quyền như Kho nguồn) */
  teamStorage: '/teams/:teamId/sources/storage',
} as const;

/**
 * Đường dẫn API của một nguồn.
 * @param sourceId  id nguồn
 * @returns         vd '/sources/s1'
 */
export const sourcePath = (sourceId: string) => SOURCE_ENDPOINTS.source.replace(':sourceId', encodeURIComponent(sourceId));

/**
 * Đường dẫn API tag của một nguồn.
 * @param sourceId  id nguồn
 * @returns         vd '/sources/s1/tags'
 */
export const sourceTagsPath = (sourceId: string) => SOURCE_ENDPOINTS.tags.replace(':sourceId', encodeURIComponent(sourceId));

/**
 * Đường dẫn API lưu chia sẻ của một nguồn.
 * @param sourceId  id nguồn
 * @returns         vd '/sources/s1/shares'
 */
export const sourceSharesPath = (sourceId: string) => SOURCE_ENDPOINTS.shares.replace(':sourceId', encodeURIComponent(sourceId));

/**
 * Đường dẫn API transcript của một nguồn.
 * @param sourceId  id nguồn
 * @returns         vd '/sources/s2/transcript'
 */
export const sourceTranscriptPath = (sourceId: string) => SOURCE_ENDPOINTS.transcript.replace(':sourceId', encodeURIComponent(sourceId));

/**
 * Đường dẫn API Kho nguồn của một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/sources'
 */
export const teamSourcesPath = (teamId: string) => SOURCE_ENDPOINTS.team.replace(':teamId', encodeURIComponent(teamId));

/**
 * Đường dẫn API thẻ Dung lượng nguồn của Kho nguồn một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/sources/storage'
 */
export const teamSourcesStoragePath = (teamId: string) => SOURCE_ENDPOINTS.teamStorage.replace(':teamId', encodeURIComponent(teamId));

/** Tên trường multipart của thêm / sửa nguồn. */
export const SOURCE_FORM_PARTS = { source: 'source', file: 'file' } as const;

/* ---------- Dữ liệu gửi / nhận ---------- */


/** Một nguồn ở danh sách. Thời điểm là giờ Việt Nam 'YYYY-MM-DDTHH:mm'. */
export const SourceSummarySchema = z.object({
  id: z.string(),
  /** nhóm sở hữu (Thuộc nhóm); nhóm cá nhân: personal = true, tên "Cá nhân" (của người khác: "Cá nhân của <tên>") */
  team: TaskTeamSchema,
  /** các nhóm được chia sẻ mà mình thấy được (nhóm mình ở, nhóm công khai), theo tên */
  shared: z.array(TaskTeamSchema),
  /** mình chỉ thấy nguồn qua nhóm được chia sẻ (không xem được Kho nguồn của nhóm sở hữu): chỉ xem, trích */
  viaShare: z.boolean(),
  title: z.string(),
  type: z.enum(SOURCE_TYPES),
  /** chủ thể ban hành */
  issuer: z.string(),
  /** ngày ban hành */
  date: z.string(),
  file: SourceFileSchema,
  /** người thêm; tài khoản đã xóa: null */
  createdBy: PersonSchema.nullable(),
  createdAt: z.string(),
  /** người đang xem sửa được nguồn (Thêm, sửa nguồn ở nhóm sở hữu) */
  canEdit: z.boolean(),
  /** người đang xem chia sẻ được nguồn (Chia sẻ nguồn ở nhóm sở hữu) */
  canShare: z.boolean(),
  /** còn việc gắn nguồn (mọi nhóm, kể cả việc mình không xem được): nút xóa khóa (docs 06, mục Xóa; chỉ báo, không lộ tên việc) */
  inUse: z.boolean(),
  /** trạng thái trích việc: có việc mình xem được gắn nguồn thì Đã trích việc */
  extract: z.enum(SOURCE_EXTRACT_STATUSES),
  /** tag của từng nhóm mình vào được Kho nguồn có nguồn này (nhóm sở hữu trước, rồi theo tên); không có nhóm cá nhân */
  teamTags: z.array(ItemTeamTagsSchema),
  /** tag cá nhân (nguồn cá nhân của mình: tag của nguồn), theo thứ tự tạo tag */
  myTags: z.array(TagSchema),
});
export type SourceSummary = z.infer<typeof SourceSummarySchema>;

/** Một dòng Lịch sử của nguồn (docs 06): tạo nguồn, đưa vào tổ hợp (tổ hợp mình xem được), gắn vào việc (việc mình xem được). */
export const SourceEventSchema = z.object({
  kind: z.enum(['create', 'group', 'link']),
  /** người làm; tài khoản đã xóa, việc AI đề xuất: null */
  by: PersonSchema.nullable(),
  /** việc AI đề xuất (người làm hiện là "AI") */
  ai: z.boolean(),
  /** giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  at: z.string(),
  /** gắn vào việc: việc đó, trạng thái hiện (màu chấm); tạo nguồn: null */
  task: z.object({ id: z.number().int().positive(), title: z.string(), status: z.enum(TASK_STATUSES) }).nullable(),
  /** đưa vào tổ hợp: tổ hợp đó; dòng khác: null */
  group: z.object({ id: z.string(), title: z.string() }).nullable(),
});
export type SourceEvent = z.infer<typeof SourceEventSchema>;

/** Trang nguồn: thêm nội dung tóm tắt, transcript của ghi âm (mỗi dòng một câu có mốc giờ; chưa có hoặc không phải ghi âm: null), số việc, Lịch sử. */
export const SourceDetailSchema = SourceSummarySchema.extend({
  summary: RichTextDocSchema,
  transcript: z.string().nullable(),
  /** Số công việc gắn nguồn (việc mình xem được) */
  taskCount: z.number().int().min(0),
  /** Lịch sử, cũ nhất trước */
  history: z.array(SourceEventSchema),
  /** mục Tổ hợp: các tổ hợp mình xem được chứa nguồn, mới tạo trước */
  groups: z.array(z.object({ id: z.string(), title: z.string(), sourceCount: z.number().int().min(0) })),
  /** + Thêm việc (luôn hiện): ô Thuộc nhóm chọn sẵn nhóm sở hữu khi mình ở nhóm đó, không thì nhóm được chia sẻ đầu tiên mình ở (theo tên); nguồn cá nhân của mình, không có nhóm nào: null (Cá nhân) */
  taskTeamId: z.string().nullable(),
});
export type SourceDetail = z.infer<typeof SourceDetailSchema>;

/** Trả về từ GET danh sách nguồn: một trang, kèm tổng số và lựa chọn lọc. */
export const SourcePageResponseSchema = ListPageMetaSchema.extend({ sources: z.array(SourceSummarySchema) });
export type SourcePageResponse = z.infer<typeof SourcePageResponseSchema>;

/** Dung lượng một loại nguồn: số nguồn, dung lượng (byte). */
const StorageTypeSchema = z.object({ sources: z.number().int().min(0), size: z.number().int().min(0) });

/** Trả về từ GET thẻ Dung lượng nguồn (sourceStorageOf của shared): theo loại, phần Tệp riêng (tổ hợp, việc), phần Google Drive, tổng tải lên, tổng gồm Drive,
    số nguồn, số tổ hợp, số tệp, số tệp mất. Các loại, phần Tệp riêng chỉ tính tệp tải lên. */
export const SourceStorageResponseSchema = z.object({
  types: z.object(Object.fromEntries(SOURCE_TYPES.map((type) => [type, StorageTypeSchema])) as Record<SourceType, typeof StorageTypeSchema>),
  /** phần Tệp riêng: số tệp riêng của tổ hợp và của việc mình xem được, dung lượng (tệp của nguồn trong tổ hợp đã tính ở loại của nguồn đó) */
  privateFiles: z.object({ files: z.number().int().min(0), size: z.number().int().min(0) }),
  /** phần Google Drive: tệp trên Drive còn đọc được (tệp gốc, tệp riêng), cỡ theo Drive */
  drive: z.object({ files: z.number().int().min(0), size: z.number().int().min(0) }),
  /** dung lượng tải lên (chiếm máy chủ) */
  size: z.number().int().min(0),
  /** tổng, gồm cả Google Drive */
  totalSize: z.number().int().min(0),
  sourceCount: z.number().int().min(0),
  groupCount: z.number().int().min(0),
  fileCount: z.number().int().min(0),
  lostCount: z.number().int().min(0),
});
export type SourceStorageResponse = z.infer<typeof SourceStorageResponseSchema>;

/** Trả về từ GET /sources/pick: ô Nguồn của form việc. */
export const SourcePickResponseSchema = z.object({
  /** có quyền xem nguồn ở nhóm của việc: hiện ô Nguồn */
  canView: z.boolean(),
  /** có Thêm, sửa nguồn ở nhóm của việc: nút + Thêm nguồn */
  canAdd: z.boolean(),
  /** nguồn chọn được, ngày ban hành mới trước; không có quyền xem: rỗng */
  sources: z.array(SourceSummarySchema),
});
export type SourcePickResponse = z.infer<typeof SourcePickResponseSchema>;

/** Một nhóm ở danh sách chia sẻ. */
export const SourceShareTeamSchema = z.object({ id: z.string(), name: z.string() });
export type SourceShareTeam = z.infer<typeof SourceShareTeamSchema>;

/** Trả về từ GET /sources/share-teams. */
export const SourceShareTeamsResponseSchema = z.object({ teams: z.array(SourceShareTeamSchema) });
export type SourceShareTeamsResponse = z.infer<typeof SourceShareTeamsResponseSchema>;

/** Body của PUT /sources/:sourceId/shares: các nhóm được chia sẻ (bỏ tích là thôi chia sẻ). */
export const ShareSourceRequestSchema = z.object({ teamIds: z.array(z.string()).max(200) });
export type ShareSourceRequest = z.infer<typeof ShareSourceRequestSchema>;

/** Trả về từ GET /sources/issuers. */
export const SourceIssuersResponseSchema = z.object({ issuers: z.array(z.string()) });
export type SourceIssuersResponse = z.infer<typeof SourceIssuersResponseSchema>;

/** Các ô sửa được của nguồn (form Thêm / sửa nguồn). Kiểm các ô bắt buộc bằng sourceFormErrors. */
const sourceFields = {
  title: z.string().max(300),
  issuer: z.string().max(200),
  /** ngày ban hành 'YYYY-MM-DDTHH:mm'; '' = chưa nhập */
  date: z.string(),
  summary: RichTextDocSchema,
  /** transcript của ghi âm (ô Transcript); '' = không có. Tệp gốc không phải ghi âm thì máy chủ bỏ qua */
  transcript: z.string().max(TRANSCRIPT_MAX_LENGTH).default(''),
  /** tệp gốc chọn trên Google Drive (thay tệp); tệp từ máy hoặc giữ tệp cũ: null */
  drive: DriveFileChoiceSchema.nullable().default(null),
  /** ô Tag: tag của nhóm sở hữu (nguồn cá nhân: tag cá nhân); tên mới thì tạo. Sửa: thay các tag của nhóm sở hữu */
  tags: TagInputsSchema.default([]),
};

/** Trường 'source' của POST /sources. teamId: nhóm ở Thuộc nhóm; null = nhóm cá nhân. Không đổi được sau khi thêm.
    sharedTeamIds: ô Chia sẻ cho (cần Chia sẻ nguồn ở nhóm sở hữu khi có nhóm). */
export const CreateSourceRequestSchema = z.object({ teamId: z.string().nullable(), sharedTeamIds: z.array(z.string()).max(200).default([]), ...sourceFields });
export type CreateSourceRequest = z.infer<typeof CreateSourceRequestSchema>;

/** Trường 'source' của PUT /sources/:sourceId. */
export const EditSourceRequestSchema = z.object(sourceFields);
export type EditSourceRequest = z.infer<typeof EditSourceRequestSchema>;

/** Tệp gốc chọn ở form, đủ để kiểm: tên, cỡ. */
export interface SourceFileChoice {
  name: string;
  size: number;
}

export type SourceFormErrors = Partial<Record<'title' | 'issuer' | 'date' | 'tags' | 'file', string>>;

/**
 * Kiểm một tệp gốc: đuôi nhận được, không quá cỡ.
 * @param file  tên, cỡ
 * @returns     câu báo lỗi; đúng: undefined
 */
export function sourceFileError(file: SourceFileChoice): string | undefined {
  if (!sourceTypeOf(file.name)) return SOURCE_MESSAGES.fileType(file.name);
  if (file.size > SOURCE_FILE_MAX_MB * 1048576) return SOURCE_MESSAGES.fileTooBig(file.name);
  return undefined;
}

/**
 * Kiểm form Thêm / sửa nguồn như máy chủ: tên, chủ thể ban hành, ngày ban hành bắt buộc; tệp gốc bắt buộc khi thêm.
 * @param sourceInput  các ô
 * @param file         tệp gốc mới; sửa mà không đổi tệp: null
 * @param fileRequired true khi thêm nguồn
 * @returns            lỗi theo ô; rỗng là đúng hết
 */
export function sourceFormErrors(sourceInput: Pick<EditSourceRequest, 'title' | 'issuer' | 'date' | 'tags'>, file: SourceFileChoice | null, fileRequired: boolean): SourceFormErrors {
  const errors: SourceFormErrors = {};
  if (!sourceInput.title.trim()) errors.title = SOURCE_MESSAGES.titleRequired;
  if (!sourceInput.issuer.trim()) errors.issuer = SOURCE_MESSAGES.issuerRequired;
  if (!sourceInput.date) errors.date = SOURCE_MESSAGES.dateRequired;
  else if (!isVietnamTime(sourceInput.date)) errors.date = SOURCE_MESSAGES.dateInvalid;
  const tagsError = tagInputsError(sourceInput.tags);
  if (tagsError) errors.tags = tagsError;
  if (file) errors.file = sourceFileError(file);
  else if (fileRequired) errors.file = SOURCE_MESSAGES.fileRequired;
  return errors;
}

/* ---------- Bảng nguồn ---------- */

/** Cột của bảng nguồn có thể tìm, lọc, sắp xếp (máy chủ khai báo cùng key). Nhóm: chỉ Nguồn của tôi. */
export const SOURCE_LIST_QUERY_FIELDS = [
  { key: 'title', type: 'text' },
  { key: 'type', type: 'select' },
  { key: 'extension', type: 'text' },
  { key: 'store', type: 'select' },
  { key: 'issuer', type: 'text' },
  { key: 'date', type: 'datetime' },
  { key: 'extract', type: 'select' },
  { key: 'createdBy', type: 'select' },
  { key: 'createdAt', type: 'datetime' },
  { key: 'team', type: 'select' },
  { key: 'owner', type: 'select' },
  { key: 'group', type: 'text' },
  { key: 'tag', type: 'select' },
] as const;

/** Cột Tệp gốc: nơi lưu (giá trị của ô, sắp xếp theo đây). */
export const SOURCE_STORE_UPLOAD = 'upload';
export const SOURCE_STORE_DRIVE = 'drive';

/** Lựa chọn lọc cột Tệp gốc: Tải lên, Google Drive (cả hai tính nguồn đã mất tệp theo cách lưu), Mất tệp, Tệp đã sửa (docs 06). */
export const SOURCE_STORE_OPTIONS = [
  { value: SOURCE_STORE_UPLOAD, label: 'Tải lên' },
  { value: SOURCE_STORE_DRIVE, label: 'Google Drive' },
  { value: 'lost', label: 'Mất tệp' },
  { value: 'edited', label: 'Tệp đã sửa' },
] as const;

/**
 * Nơi lưu tệp gốc của một nguồn (ô Tệp gốc).
 * @param source  nguồn
 * @returns       lựa chọn Tải lên / Google Drive
 */
export const storeOptionOf = (source: Pick<SourceSummary, 'file'>) => SOURCE_STORE_OPTIONS[source.file.drive ? 1 : 0];

/** Lựa chọn lọc Thuộc ở Kho nguồn (bản mẫu): nguồn của nhóm, nguồn nhóm khác chia sẻ. */
export const SOURCE_OWNER_OPTIONS = [
  { value: 'own', label: 'Của nhóm' },
  { value: 'shared', label: 'Nhóm khác chia sẻ' },
] as const;

/** Thứ tự bảng nguồn khi chưa chọn sắp xếp: ngày ban hành mới trước. */
export const SOURCE_LIST_DEFAULT_SORTING: ListSortRule[] = [{ id: 'date', desc: true }];

/**
 * Tag của một nguồn / tổ hợp hiện ở danh sách: Kho nguồn: tag của nhóm đang xem · Nguồn của tôi: tag cá nhân.
 * @param item        nguồn / tổ hợp
 * @param viewTeamId  Kho nguồn đang xem; Nguồn của tôi: null
 * @returns           các tag
 */
export function listTagsOf(item: Pick<SourceSummary, 'teamTags' | 'myTags'>, viewTeamId: string | null) {
  return viewTeamId === null ? item.myTags : (item.teamTags.find((entry) => entry.team.id === viewTeamId)?.tags ?? []);
}

/**
 * Tag của nhóm sở hữu gắn cho nguồn / tổ hợp (ô Tag của form sửa): mục cá nhân của mình: tag cá nhân.
 * @param item  nguồn / tổ hợp
 * @returns     các tag
 */
export function ownerTagsOf(item: Pick<SourceSummary, 'team' | 'teamTags' | 'myTags'>) {
  return item.team.personal ? item.myTags : (item.teamTags.find((entry) => entry.team.id === item.team.id)?.tags ?? []);
}

/**
 * Cột Tag của bảng nguồn, danh sách tổ hợp (chỉ lọc): lọc một tag là mục có tag đó; Trống: chưa có tag.
 * @param viewTeamId  Kho nguồn đang xem; Nguồn của tôi: null (tag cá nhân)
 * @param tags        lựa chọn (tag ở khung Tag nguồn)
 * @returns           cột
 */
export function sourceTagField<Item extends Pick<SourceSummary, 'teamTags' | 'myTags'>>(viewTeamId: string | null, tags: readonly FieldOption[]): TableField<Item> {
  return {
    key: 'tag',
    label: 'Tag',
    type: 'select',
    sortable: false,
    getValue: (item) => listTagsOf(item, viewTeamId)[0]?.id ?? null,
    getLabel: (item) => listTagsOf(item, viewTeamId)[0]?.name ?? '',
    options: tags,
  };
}

/**
 * Các cột của bảng nguồn (sources() của bản mẫu: Tên nguồn, Loại kèm đuôi tệp, Tệp gốc, Ban hành, Trích việc, Tạo; thêm cột Tag chỉ lọc).
 * @param viewTeamId  Kho nguồn đang xem: thêm cột lọc Thuộc · Nguồn của tôi (null): thêm cột Nhóm (dòng phụ dưới tên nguồn; lọc khớp cả nhóm được chia sẻ)
 * @param tags        lựa chọn của cột Tag (tag của nhóm đang xem / của tôi)
 * @returns           cột theo thứ tự ở bảng Sắp xếp / Lọc
 */
export function sourceListFields(viewTeamId: string | null, tags: readonly FieldOption[] = []): TableField<SourceSummary>[] {
  const fields: TableField<SourceSummary>[] = [
    { key: 'title', label: 'Tên nguồn', type: 'text', getValue: (source) => source.title },
    {
      key: 'type',
      label: 'Loại',
      type: 'select',
      getValue: (source) => source.type,
      getLabel: (source) => SOURCE_TYPE_LABEL[source.type],
      options: SOURCE_TYPES.map((type) => ({ value: type, label: SOURCE_TYPE_LABEL[type] })),
      getOrder: (source) => SOURCE_TYPES.indexOf(source.type),
    },
    { key: 'extension', label: 'Đuôi tệp', type: 'text', getValue: (source) => fileExtension(source.file.name).toUpperCase() || null },
    {
      key: 'store',
      label: 'Tệp gốc',
      type: 'select',
      getValue: (source) => storeOptionOf(source).value,
      getLabel: (source) => storeOptionOf(source).label,
      options: SOURCE_STORE_OPTIONS,
    },
    { key: 'issuer', label: 'Chủ thể ban hành', type: 'text', getValue: (source) => source.issuer },
    { key: 'date', label: 'Ngày ban hành', type: 'datetime', getValue: (source) => source.date },
    {
      key: 'extract',
      label: 'Trích việc',
      type: 'select',
      getValue: (source) => source.extract,
      getLabel: (source) => SOURCE_EXTRACT_LABEL[source.extract],
      options: SOURCE_EXTRACT_STATUSES.map((status) => ({ value: status, label: SOURCE_EXTRACT_LABEL[status] })),
      getOrder: (source) => SOURCE_EXTRACT_STATUSES.indexOf(source.extract),
    },
    { key: 'createdBy', label: 'Người tạo', type: 'select', getValue: (source) => source.createdBy?.id ?? null, getLabel: (source) => source.createdBy?.name ?? '' },
    { key: 'createdAt', label: 'Ngày tạo', type: 'datetime', getValue: (source) => source.createdAt },
    // Tổ hợp chứa nguồn: chỉ để tìm, lọc (bản mẫu); giá trị ở máy chủ
    { key: 'group', label: 'Tổ hợp', type: 'text', getValue: () => null, sortable: false },
    sourceTagField(viewTeamId, tags),
  ];
  const ownerOption = (source: SourceSummary) => SOURCE_OWNER_OPTIONS[source.team.id === viewTeamId ? 0 : 1];
  if (viewTeamId === null) return [...fields, { key: 'team', label: 'Nhóm', type: 'select', getValue: (source) => source.team.id, getLabel: (source) => source.team.name }];
  return [
    ...fields,
    {
      key: 'owner',
      label: 'Thuộc',
      type: 'select',
      getValue: (source) => ownerOption(source).value,
      getLabel: (source) => ownerOption(source).label,
      options: SOURCE_OWNER_OPTIONS,
    },
  ];
}

/* ---------- Câu thông báo ---------- */

export const SOURCE_MESSAGES = {
  /** POST thêm nguồn (như bản mẫu) */
  created: 'Đã lưu nguồn mới',
  /** PUT sửa nguồn (như bản mẫu) */
  saved: 'Đã lưu nguồn',
  titleRequired: 'Nhập tên nguồn.',
  issuerRequired: 'Nhập chủ thể ban hành.',
  dateRequired: 'Nhập ngày ban hành.',
  dateInvalid: 'Ngày không hợp lệ.',
  fileRequired: 'Chọn tệp gốc.',
  fileType: (name: string) => `Tệp ${name} không đúng định dạng (${SOURCE_FILE_HINT}).`,
  fileTooBig: (name: string) => `Tệp ${name} lớn hơn ${SOURCE_FILE_MAX_MB} MB.`,
  /** PUT chia sẻ (như bản mẫu) */
  sharesSaved: 'Đã lưu chia sẻ',
  /** Ô Thuộc nhóm khi thêm nguồn từ form việc (như bản mẫu) */
  fromTaskHint: 'Nguồn thêm từ form việc thuộc nhóm của việc.',
  /** Tên mặc định của nguồn thêm từ form việc (defName của bản mẫu) */
  fromTaskTitle: (taskTitle: string) => `Nguồn cho việc mới${taskTitle ? ` – ${taskTitle}` : ''}`,
  /** Thuộc nhóm: nhóm cá nhân */
  personalTeam: 'Cá nhân',
  /** Form Sửa (việc, nguồn, tổ hợp, tin): ô Thuộc nhóm khóa (docs 09, mục Form) */
  ownerLocked: 'Không đổi được nhóm sau khi thêm.',
  /** Form Sửa nguồn, tổ hợp: ô Chia sẻ cho khóa (không có quyền Chia sẻ nguồn) */
  shareLocked: 'Cần quyền Chia sẻ nguồn để đổi.',
  /** Form Sửa nguồn, tổ hợp: chưa chia sẻ cho nhóm nào */
  notShared: 'Chưa chia sẻ cho nhóm nào.',
  /** Thuộc nhóm: nhóm cá nhân của người khác (teamLabel của bản mẫu) */
  personalTeamOf: (name: string) => `Cá nhân của ${name}`,
  /** Ô Chia sẻ cho, hộp Chia sẻ cho nhóm khác */
  shareHint: 'Nhóm được chia sẻ xem và trích việc được, không sửa, không xóa được.',
  /** Không có quyền Chia sẻ nguồn ở nhóm sở hữu (403) */
  shareForbidden: 'Bạn không có quyền chia sẻ nguồn của nhóm này.',
  /** Lưu transcript ở trình xem (như bản mẫu): đã có thì Đã lưu, chưa có thì Đã thêm */
  transcriptSaved: 'Đã lưu transcript.',
  transcriptAdded: 'Đã thêm transcript cho ghi âm.',
  /** Xóa transcript ở trình xem: dòng báo kèm Hoàn tác; bấm Hoàn tác */
  transcriptRemoved: 'Đã xóa transcript.',
  transcriptRestored: 'Đã hoàn tác, transcript vẫn còn.',
  transcriptEmpty: 'Transcript đang trống.',
  /** PUT / DELETE transcript khi tệp gốc không phải ghi âm (422) */
  transcriptNotAudio: 'Chỉ tệp ghi âm mới có transcript.',
  /** Ô Transcript (form nguồn, trình xem) */
  transcriptHint: 'Chuyển ghi âm thành chữ để AI trích việc và chọn đoạn trích. Không có AI thì tạo bằng công cụ khác rồi dán vào.',
  transcriptPlaceholder: 'Dán transcript lấy từ công cụ khác (phần mềm ghi âm, Word, Google Docs…). Mỗi dòng nên có mốc thời gian, vd [00:12:40].',
  /** DELETE xóa nguồn (như bản mẫu) */
  deleted: 'Đã xóa nguồn.',
  /** Còn việc gắn nguồn (mọi nhóm): nút xóa khóa, title; DELETE trả 409 */
  inUse: 'Đang có công việc gắn nguồn này',
  /** Không có quyền Thêm, sửa nguồn ở nhóm (403) */
  403: 'Bạn không có quyền thêm, sửa nguồn ở nhóm này.',
  /** Không có nguồn, hoặc không xem được (404) */
  404: 'Không có nguồn này, hoặc bạn không có quyền xem.',
  /** Body sai định dạng (422) */
  422: 'Thông tin nguồn chưa hợp lệ.',
} as const;

/** Body của PUT /sources/:sourceId/transcript: transcript không trống (sau SOURCE_MESSAGES để có câu báo). */
export const TranscriptRequestSchema = z.object({ transcript: z.string().trim().min(1, SOURCE_MESSAGES.transcriptEmpty).max(TRANSCRIPT_MAX_LENGTH) });
export type TranscriptRequest = z.infer<typeof TranscriptRequestSchema>;
