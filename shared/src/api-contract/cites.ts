/* HỢP ĐỒNG nhóm API Đoạn trích (docs 06, mục Đoạn trích, Trình Preview).
   Trình Preview lấy mọi đoạn trích trong một tệp, gom theo việc, chỉ việc mình xem được (docs 03); kèm các việc nhận được đoạn trích mới.
   Thêm / sửa chữ / xóa đoạn trích lưu ngay, không chờ 10 giây (docs 09); cần sửa được đoạn trích của việc (canEditTask, canEditCites của bản mẫu).
   Thêm vào việc chưa gắn nguồn chứa tệp thì gắn luôn. Đoạn trích của việc đang soạn ở form việc: ghi ở form, lưu ngay sau khi lưu việc (PUT task).
   Trình Preview của tổ hợp (groupId; tệp riêng luôn là của tổ hợp): các tệp là tệp gốc của mọi nguồn trong tổ hợp, rồi tệp riêng. */
import { z } from 'zod';
import { SourceFileSchema } from './files';
import { CitePlaceSchema } from '../aux-schema/cites';
import { TASK_STATUSES } from '../aux-schema/tasks--status';
import { CITE_TEXT_MAX_LENGTH } from '../business-rules/cites';
import { PersonSchema } from './common';
import { TaskTeamSchema } from './tasks';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const CITE_ENDPOINTS = {
  /** GET ?taskId=<việc đang mở> &teamId=<nhóm đang xem> &groupId=<tổ hợp đang xem> → FileCitesResponse: đoạn trích trong tệp, gom theo việc.
   *  Giới hạn nhóm: có taskId thì nhóm của việc (việc đó lên đầu); không thì teamId; không có cả hai thì mọi nhóm.
   *  groupId: Trình Preview của tổ hợp (files gồm tệp gốc của mọi nguồn rồi tệp riêng); tệp riêng không gửi groupId thì lấy tổ hợp chứa nó.
   *  Không xem được tệp, tổ hợp; tệp không thuộc tổ hợp: 404 */
  file: '/files/:fileId/cites',
  /** GET → TaskCitesResponse: đoạn trích của một việc (mục Nguồn ở trang việc, form sửa việc). Không thấy việc: 404 ·
   *  POST CreateCiteRequest → Cite (201): thêm đoạn trích vào việc. Không sửa được đoạn trích: 403 · tệp không dùng được cho việc, vị trí sai loại tệp: 422 ·
   *  PUT SaveTaskCitesRequest → TaskCitesResponse: lưu đoạn trích của form việc (lưu cùng việc): giữ / sửa chữ đoạn có id, thêm đoạn mới, xóa đoạn không gửi.
   *  Không sửa được đoạn trích: 403 · tệp không thuộc nguồn đang gắn với việc, vị trí sai loại tệp: 422 */
  task: '/tasks/:taskId/cites',
  /** PUT EditCiteRequest → Cite: sửa chữ · DELETE (204): xóa. Không sửa được đoạn trích của việc: 403 */
  cite: '/cites/:citeId',
} as const;

/**
 * Đường dẫn API đoạn trích trong một tệp.
 * @param fileId  id tệp
 * @returns       vd '/files/df1/cites'
 */
export const fileCitesPath = (fileId: string) => CITE_ENDPOINTS.file.replace(':fileId', encodeURIComponent(fileId));

/**
 * Đường dẫn API thêm đoạn trích vào một việc.
 * @param taskId  id việc
 * @returns       vd '/tasks/5/cites'
 */
export const taskCitesPath = (taskId: number) => CITE_ENDPOINTS.task.replace(':taskId', String(taskId));

/**
 * Đường dẫn API một đoạn trích.
 * @param citeId  id đoạn trích
 * @returns       vd '/cites/c-1'
 */
export const citePath = (citeId: string) => CITE_ENDPOINTS.cite.replace(':citeId', encodeURIComponent(citeId));

/* ---------- Schema ---------- */

/** Chữ của đoạn trích: bỏ khoảng trắng hai đầu, không trống. */
const CiteTextSchema = z.string().trim().min(1, 'Nhập nội dung đoạn trích').max(CITE_TEXT_MAX_LENGTH);

/** Một đoạn trích. */
export const CiteSchema = z.object({
  id: z.string(),
  fileId: z.string(),
  place: CitePlaceSchema,
  text: z.string(),
  /** người thêm; AI trích, tài khoản đã xóa: null */
  by: PersonSchema.nullable(),
  /** AI trích (hiện "AI trích" thay cho "Trích bởi …") */
  ai: z.boolean(),
  /** lúc thêm, giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  at: z.string(),
});
export type Cite = z.infer<typeof CiteSchema>;

/** Việc ở bảng Đoạn trích: tên, trạng thái hiện (nhãn), mình sửa được đoạn trích của việc không (nút Sửa, Xóa). */
export const CiteTaskSchema = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  status: z.enum(TASK_STATUSES),
  canEditCites: z.boolean(),
});
export type CiteTask = z.infer<typeof CiteTaskSchema>;

/** Các đoạn trích của một việc trong tệp, theo lúc thêm. */
export const FileCiteGroupSchema = z.object({ task: CiteTaskSchema, cites: z.array(CiteSchema) });
export type FileCiteGroup = z.infer<typeof FileCiteGroupSchema>;

/** Việc nhận được đoạn trích mới (bước Cho công việc). */
export const CiteTargetSchema = z.object({ id: z.number().int().positive(), title: z.string() });
export type CiteTarget = z.infer<typeof CiteTargetSchema>;

/** Trả về từ GET đoạn trích trong tệp. */
export const FileCitesResponseSchema = z.object({
  /** nhóm đang giới hạn (dòng phụ "Nhóm A" / "Cá nhân"); mọi nhóm: null */
  team: TaskTeamSchema.nullable(),
  /** các tệp đang xem, theo thứ tự: tệp gốc của nguồn; Trình Preview của tổ hợp: tệp gốc của mọi nguồn rồi tệp riêng (dải tab) */
  files: z.array(SourceFileSchema),
  /** gom theo việc: việc đang mở lên đầu, rồi việc thuộc tổ hợp đang xem, còn lại theo lúc thêm việc; đoạn trích trong mọi tệp của files; việc không có đoạn trích thì không có */
  groups: z.array(FileCiteGroupSchema),
  /** Trình Preview của tổ hợp: mọi việc mình xem được thuộc tổ hợp, kể cả việc chưa có đoạn trích (mục Công việc của tổ hợp ở Lọc theo việc), thứ tự như groups; không phải tổ hợp: null */
  groupTasks: z.array(CiteTaskSchema).nullable(),
  /** việc mình sửa được đoạn trích, cùng nhóm: đang gắn nguồn chứa tệp (kể cả việc thuộc tổ hợp chứa nguồn), và việc khác (sẽ gắn thêm nguồn; trừ việc thuộc tổ hợp);
      tệp riêng của tổ hợp: chỉ việc thuộc tổ hợp, không có việc khác; tính theo tệp đang mở (fileId); việc đang mở lên đầu */
  targets: z.object({ linked: z.array(CiteTargetSchema), other: z.array(CiteTargetSchema) }),
});
export type FileCitesResponse = z.infer<typeof FileCitesResponseSchema>;

/** Body POST thêm đoạn trích. */
export const CreateCiteRequestSchema = z.object({ fileId: z.string().min(1), place: CitePlaceSchema, text: CiteTextSchema });
export type CreateCiteRequest = z.infer<typeof CreateCiteRequestSchema>;

/** Body PUT sửa chữ đoạn trích. */
export const EditCiteRequestSchema = z.object({ text: CiteTextSchema });
export type EditCiteRequest = z.infer<typeof EditCiteRequestSchema>;

/** Đoạn trích của một việc. */
export const TaskCitesResponseSchema = z.object({
  /** mình sửa được đoạn trích của việc (canEditCites): nút ×, + Thêm đoạn trích */
  canEditCites: z.boolean(),
  /** theo lúc thêm */
  cites: z.array(CiteSchema),
});
export type TaskCitesResponse = z.infer<typeof TaskCitesResponseSchema>;

/** Một đoạn trích của form việc: đoạn đã lưu (id) hoặc đoạn mới (id null). */
export const TaskCiteInputSchema = z.object({ id: z.string().nullable(), fileId: z.string().min(1), place: CitePlaceSchema, text: CiteTextSchema });
export type TaskCiteInput = z.infer<typeof TaskCiteInputSchema>;

/** Body PUT lưu đoạn trích của form việc: mọi đoạn trích việc sẽ có. */
export const SaveTaskCitesRequestSchema = z.object({ cites: z.array(TaskCiteInputSchema).max(200) });
export type SaveTaskCitesRequest = z.infer<typeof SaveTaskCitesRequestSchema>;

/* ---------- Câu thông báo ---------- */

export const CITE_MESSAGES = {
  /** PUT sửa chữ */
  saved: 'Đã lưu đoạn trích.',
  /** DELETE xong (sau 10 giây chờ Hoàn tác) */
  removed: 'Đã xóa đoạn trích.',
  /** 403: không sửa được đoạn trích của việc */
  forbidden: 'Bạn không sửa được đoạn trích của việc này.',
  /** 422: body sai dạng (vị trí sai dạng, chữ trống, quá dài) */
  422: 'Đoạn trích không hợp lệ.',
  /** 404: không có đoạn trích, hoặc việc chứa nó mình không xem được */
  notFound: 'Không có đoạn trích này, hoặc bạn không có quyền xem.',
  /** 422: tệp không thuộc nguồn mà nhóm của việc dùng được */
  fileNotAllowed: 'Không trích được từ tệp này cho việc này.',
  /** 422: vị trí không đúng dạng của loại tệp (vd trang cho tệp Excel) */
  placeNotFit: 'Vị trí đoạn trích không hợp với loại tệp.',
  /** Mất tệp: nút Thêm đoạn trích khóa (title), bước 1 */
  fileLost: 'Mất tệp, không chọn được đoạn trích.',
  /** Ghi âm chưa có transcript: bước 1 */
  noTranscript: 'Ghi âm chưa có transcript, chưa chọn được đoạn trích.',
  /** Video chưa có transcript: vẫn trích phần hình được (bước 1) */
  videoNoTranscript: 'Dừng ở khung hình cần trích rồi kéo khung trên video. Muốn trích lời nói thì dán transcript trước.',
  /** Video: đang có khung chưa thêm nên khóa phát, tua (title) */
  frameLocked: 'Đang chọn khung trên hình. Bỏ khung để phát tiếp.',
  /** Vùng chọn trên Excel không có chữ */
  emptyRange: 'Vùng đang chọn không có chữ.',
  /**
   * Thêm xong, vẫn ở chế độ Thêm.
   * @param taskTitle  tên việc nhận đoạn trích
   * @returns          câu báo
   */
  added: (taskTitle: string) => `Đã thêm vào ${taskTitle}. Chọn tiếp nếu cần trích thêm.`,
} as const;
