/* HỢP ĐỒNG nhóm API tệp (files.ts của Cổng xử lí đơn): lấy nội dung một tệp đã lưu ở máy chủ, để xem, tải về; tải lên tệp của trường kiểu Tệp.
   Tệp của nguồn, tổ hợp tải lên đi chung với nguồn (sources.ts), tổ hợp (source-groups.ts). Thông tin một tệp gốc / tệp riêng (SourceFileSchema) dùng chung cho nguồn, tổ hợp, việc. */
import { z } from 'zod';
import { SourceFileCopiedSchema, SourceFileDriveSchema } from './drive';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const FILE_ENDPOINTS = {
  /** GET → nội dung tệp (không phải JSON): Content-Type theo đuôi tệp, tên tệp trong Content-Disposition.
      Xem được khi xem được nguồn chứa tệp gốc, tổ hợp chứa tệp riêng (xem được tổ hợp thì xem được tệp gốc của nguồn trong tổ hợp);
      tệp của trường kiểu Tệp: chính chủ, người xem được thông tin của người đó ở nhóm đang dùng tệp; tệp vừa tải lên chưa lưu vào đâu: người tải lên.
      Không có tệp, không được xem, hoặc mất tệp trên máy chủ: 404 */
  content: '/files/:fileId',
  /** POST multipart (phần 'file') → SourceFile (201): tải lên tệp cho trường kiểu Tệp (trang Tôi, điền thông tin cho nhóm), mọi định dạng của nguồn, tối đa 50 MB.
      Gửi id tệp khi lưu giá trị / câu trả lời; tệp chưa lưu vào đâu sau 1 giờ thì máy chủ xóa */
  infoUpload: '/files/info',
  /** Đã kiểm tra tệp đã sửa (docs 06, mục Mất tệp, tệp đã sửa): GET → FileCheckState (bấm được Đã kiểm tra không);
      PUT → SourceFile: bỏ cảnh báo Tệp đã sửa (tệp tải lên: lưu mã băm mới; tệp Drive: ghi lần sửa mới). Lưu ngay, không chờ 10 giây (docs 09).
      Chỉ người sửa được nguồn chứa tệp gốc / tổ hợp chứa tệp riêng (Thêm, sửa nguồn ở nhóm sở hữu).
      Không có tệp, không được xem: 404 · không sửa được: 403 · mất tệp: 404 (tệp Drive: kèm lí do) · Google lỗi: 502 */
  check: '/files/:fileId/check',
} as const;

/**
 * Đường dẫn API lấy nội dung một tệp.
 * @param fileId  id tệp
 * @returns       vd '/files/f-3f2c…'
 */
export function fileContentPath(fileId: string): string {
  return FILE_ENDPOINTS.content.replace(':fileId', encodeURIComponent(fileId));
}

/**
 * Đường dẫn API Đã kiểm tra tệp đã sửa.
 * @param fileId  id tệp
 * @returns       vd '/files/f-3f2c…/check'
 */
export function fileCheckPath(fileId: string): string {
  return FILE_ENDPOINTS.check.replace(':fileId', encodeURIComponent(fileId));
}

/** GET /files/:fileId/check: người xem bấm được Đã kiểm tra không. */
export const FileCheckStateSchema = z.object({
  /** sửa được nguồn chứa tệp gốc / tổ hợp chứa tệp riêng */
  canCheck: z.boolean(),
});
export type FileCheckState = z.infer<typeof FileCheckStateSchema>;

/* ---------- Câu thông báo ---------- */

export const FILE_MESSAGES = {
  /** GET /files/:fileId khi không có tệp, hoặc không được xem (404; không nói rõ để không lộ tệp của người khác) */
  notFound: 'Không có tệp này, hoặc bạn không có quyền xem.',
  /** GET /files/:fileId khi tệp đã mất trên máy chủ (404; tệp Drive: câu của DRIVE_MESSAGES.lost) */
  missing: 'Không còn tệp trên máy chủ.',
  /** POST /files/info không có tệp (422) */
  uploadMissing: 'Chọn tệp.',
  /** Lưu giá trị / câu trả lời với id tệp không phải tệp mình vừa tải lên, hoặc tệp đã bị xóa vì quá 1 giờ (422) */
  uploadGone: 'Tệp đã chọn không còn, chọn lại tệp.',
  /** PUT /files/:fileId/check khi không sửa được nguồn / tổ hợp chứa tệp (403) */
  checkForbidden: 'Bạn không sửa được nguồn chứa tệp này.',
  /** Đã kiểm tra xong */
  checked: 'Đã bỏ cảnh báo tệp đã sửa.',
  /** Đã kiểm tra lỗi (lỗi mạng, máy chủ) */
  checkFailed: 'Chưa bỏ được cảnh báo. Kiểm tra kết nối mạng rồi thử lại.',
  /** title của nút Đã kiểm tra */
  checkHint: 'Đã xem lại đoạn trích, bỏ cảnh báo',
} as const;

/** Tệp gốc của nguồn, tệp riêng của tổ hợp, tệp kiểu Tệp. Mất tệp, Tệp đã sửa máy chủ biết khi đọc tệp (docs 06, mục Mất tệp, tệp đã sửa). */
export const SourceFileSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** số byte lúc tải lên; tệp Drive: cỡ theo Drive (Docs, Sheets, Slides: 0) */
  size: z.number().int().min(0),
  /** không còn tệp trên máy chủ; tệp Drive: không đọc được (drive.lostReason) */
  missing: z.boolean(),
  /** tệp trên máy chủ đã khác lúc tải lên: lúc thấy khác (giờ Việt Nam); chưa thấy: null */
  changedAt: z.string().nullable(),
  /** tệp trên Google Drive (không lưu ở máy chủ): tài khoản, Mở trên Drive, lí do mất tệp; tệp tải lên: null */
  drive: SourceFileDriveSchema.nullable(),
  /** tệp Drive đã chép lên máy chủ khi người thêm rời nhóm (nhãn Bản sao từ Drive); còn lại null */
  copiedFromDrive: SourceFileCopiedSchema.nullable(),
});
export type SourceFile = z.infer<typeof SourceFileSchema>;
