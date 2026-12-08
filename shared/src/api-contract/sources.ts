/* HỢP ĐỒNG nhóm API Nguồn (docs 06): Nguồn của tôi, Kho nguồn của nhóm (kèm thẻ Dung lượng nguồn), trang nguồn, thêm, sửa nguồn, chủ thể ban hành gợi ý; tệp gốc.
   Thêm / sửa nguồn gửi multipart/form-data: trường 'source' là JSON (CreateSourceRequest / EditSourceRequest), trường 'file' là tệp gốc (sửa: không gửi thì giữ tệp cũ).
   Chưa có ở đây: chia sẻ (6c), gắn vào việc, trạng thái trích việc, lịch sử (6e), tổ hợp (6g), xóa (6h), tệp Google Drive (bước 7). */
import { z } from 'zod';
import { RichTextDocSchema } from '../aux-schema/rich-text';
import { SOURCE_TYPES, SOURCE_TYPE_LABEL, type SourceType } from '../aux-schema/sources';
import type { ListSortRule } from '../aux-schema/lists';
import type { TableField } from '../business-rules/lists--query';
import { SOURCE_FILE_HINT, SOURCE_FILE_MAX_MB, fileExtension, sourceTypeOf } from '../business-rules/sources';
import { ListPageMetaSchema, PersonSchema } from './common';
import { TaskTeamSchema, isVietnamTime } from './tasks';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const SOURCE_ENDPOINTS = {
  /** POST multipart (source: CreateSourceRequest, file) → SourceDetail (201): thêm nguồn vào nhóm đã chọn ở Thuộc nhóm (teamId null: nhóm cá nhân); cần Thêm, sửa nguồn ở nhóm đó */
  create: '/sources',
  /** GET ?<một trang> → SourcePageResponse: Nguồn của tôi, nguồn ở mọi nhóm mình vào được Kho nguồn (kể cả nhóm cá nhân), cột theo sourceListFields(true) */
  mine: '/sources/mine',
  /** GET → SourceStorageResponse: thẻ Dung lượng nguồn của Nguồn của tôi (mọi nguồn, không theo tìm, lọc) */
  mineStorage: '/sources/mine/storage',
  /** GET → SourceIssuersResponse: chủ thể ban hành gợi ý (có sẵn, rồi các chủ thể đã nhập ở nguồn mình xem được) */
  issuers: '/sources/issuers',
  /** GET → SourceDetail: trang nguồn (404 khi không xem được) · PUT multipart (source: EditSourceRequest, file nếu thay tệp) → SourceDetail: sửa nguồn, cần Thêm, sửa nguồn ở nhóm của nguồn */
  source: '/sources/:sourceId',
  /** GET ?<một trang> → SourcePageResponse: Kho nguồn của nhóm (một trong ba quyền nguồn), cột theo sourceListFields(false) */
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

/** Tệp gốc của nguồn. Mất tệp, Tệp đã sửa máy chủ biết khi đọc tệp (docs 06, mục Mất tệp, tệp đã sửa). */
export const SourceFileSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** số byte lúc tải lên */
  size: z.number().int().min(0),
  /** không còn tệp trên máy chủ */
  missing: z.boolean(),
  /** tệp trên máy chủ đã khác lúc tải lên: lúc thấy khác (giờ Việt Nam); chưa thấy: null */
  changedAt: z.string().nullable(),
});
export type SourceFile = z.infer<typeof SourceFileSchema>;

/** Một nguồn ở danh sách. Thời điểm là giờ Việt Nam 'YYYY-MM-DDTHH:mm'. */
export const SourceSummarySchema = z.object({
  id: z.string(),
  /** nhóm sở hữu (Thuộc nhóm); nhóm cá nhân: personal = true, tên "Cá nhân" */
  team: TaskTeamSchema,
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
});
export type SourceSummary = z.infer<typeof SourceSummarySchema>;

/** Trang nguồn: thêm nội dung tóm tắt. */
export const SourceDetailSchema = SourceSummarySchema.extend({ summary: RichTextDocSchema });
export type SourceDetail = z.infer<typeof SourceDetailSchema>;

/** Trả về từ GET danh sách nguồn: một trang, kèm tổng số và lựa chọn lọc. */
export const SourcePageResponseSchema = ListPageMetaSchema.extend({ sources: z.array(SourceSummarySchema) });
export type SourcePageResponse = z.infer<typeof SourcePageResponseSchema>;

/** Dung lượng một loại nguồn: số nguồn, dung lượng (byte). */
const StorageTypeSchema = z.object({ sources: z.number().int().min(0), size: z.number().int().min(0) });

/** Trả về từ GET thẻ Dung lượng nguồn (sourceStorageOf của shared): theo loại, tổng tải lên, số nguồn, số tệp, số tệp mất. */
export const SourceStorageResponseSchema = z.object({
  types: z.object(Object.fromEntries(SOURCE_TYPES.map((type) => [type, StorageTypeSchema])) as Record<SourceType, typeof StorageTypeSchema>),
  size: z.number().int().min(0),
  sourceCount: z.number().int().min(0),
  fileCount: z.number().int().min(0),
  lostCount: z.number().int().min(0),
});
export type SourceStorageResponse = z.infer<typeof SourceStorageResponseSchema>;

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
};

/** Trường 'source' của POST /sources. teamId: nhóm ở Thuộc nhóm; null = nhóm cá nhân. Không đổi được sau khi thêm. */
export const CreateSourceRequestSchema = z.object({ teamId: z.string().nullable(), ...sourceFields });
export type CreateSourceRequest = z.infer<typeof CreateSourceRequestSchema>;

/** Trường 'source' của PUT /sources/:sourceId. */
export const EditSourceRequestSchema = z.object(sourceFields);
export type EditSourceRequest = z.infer<typeof EditSourceRequestSchema>;

/** Tệp gốc chọn ở form, đủ để kiểm: tên, cỡ. */
export interface SourceFileChoice {
  name: string;
  size: number;
}

export type SourceFormErrors = Partial<Record<'title' | 'issuer' | 'date' | 'file', string>>;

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
export function sourceFormErrors(sourceInput: EditSourceRequest, file: SourceFileChoice | null, fileRequired: boolean): SourceFormErrors {
  const errors: SourceFormErrors = {};
  if (!sourceInput.title.trim()) errors.title = SOURCE_MESSAGES.titleRequired;
  if (!sourceInput.issuer.trim()) errors.issuer = SOURCE_MESSAGES.issuerRequired;
  if (!sourceInput.date) errors.date = SOURCE_MESSAGES.dateRequired;
  else if (!isVietnamTime(sourceInput.date)) errors.date = SOURCE_MESSAGES.dateInvalid;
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
  { key: 'createdBy', type: 'select' },
  { key: 'createdAt', type: 'datetime' },
  { key: 'team', type: 'select' },
] as const;

/** Cột Tệp gốc: nơi lưu (giá trị của ô, sắp xếp theo đây). Google Drive: bước 7. */
export const SOURCE_STORE_UPLOAD = 'upload';

/** Lựa chọn lọc cột Tệp gốc: Tải lên (kể cả nguồn đã mất tệp), Mất tệp, Tệp đã sửa (docs 06). Google Drive: bước 7. */
export const SOURCE_STORE_OPTIONS = [
  { value: SOURCE_STORE_UPLOAD, label: 'Tải lên' },
  { value: 'lost', label: 'Mất tệp' },
  { value: 'edited', label: 'Tệp đã sửa' },
] as const;

/** Thứ tự bảng nguồn khi chưa chọn sắp xếp: ngày ban hành mới trước. */
export const SOURCE_LIST_DEFAULT_SORTING: ListSortRule[] = [{ id: 'date', desc: true }];

/**
 * Các cột của bảng nguồn (sources() của bản mẫu: Tên nguồn, Loại kèm đuôi tệp, Tệp gốc, Ban hành, Tạo).
 * @param mine  Nguồn của tôi: thêm cột Nhóm (dòng phụ dưới tên nguồn)
 * @returns     cột theo thứ tự ở bảng Sắp xếp / Lọc
 */
export function sourceListFields(mine: boolean): TableField<SourceSummary>[] {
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
      getValue: () => SOURCE_STORE_UPLOAD,
      getLabel: () => SOURCE_STORE_OPTIONS[0].label,
      options: SOURCE_STORE_OPTIONS,
    },
    { key: 'issuer', label: 'Chủ thể ban hành', type: 'text', getValue: (source) => source.issuer },
    { key: 'date', label: 'Ngày ban hành', type: 'datetime', getValue: (source) => source.date },
    { key: 'createdBy', label: 'Người tạo', type: 'select', getValue: (source) => source.createdBy?.id ?? null, getLabel: (source) => source.createdBy?.name ?? '' },
    { key: 'createdAt', label: 'Ngày tạo', type: 'datetime', getValue: (source) => source.createdAt },
  ];
  return mine ? [...fields, { key: 'team', label: 'Nhóm', type: 'select', getValue: (source) => source.team.id, getLabel: (source) => source.team.name }] : fields;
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
  /** Thuộc nhóm: nhóm cá nhân */
  personalTeam: 'Cá nhân',
  /** Không có quyền Thêm, sửa nguồn ở nhóm (403) */
  403: 'Bạn không có quyền thêm, sửa nguồn ở nhóm này.',
  /** Không có nguồn, hoặc không xem được (404) */
  404: 'Không có nguồn này, hoặc bạn không có quyền xem.',
  /** Body sai định dạng (422) */
  422: 'Thông tin nguồn chưa hợp lệ.',
} as const;
