/* HỢP ĐỒNG nhóm API tệp (files.ts của Cổng xử lí đơn): lấy nội dung một tệp đã lưu ở máy chủ, để xem, tải về.
   Tải tệp lên đi chung với nguồn (sources.ts), không có API riêng. Thông tin một tệp gốc / tệp riêng (SourceFileSchema) dùng chung cho nguồn, tổ hợp, việc. */
import { z } from 'zod';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const FILE_ENDPOINTS = {
  /** GET → nội dung tệp (không phải JSON): Content-Type theo đuôi tệp, tên tệp trong Content-Disposition.
      Xem được khi xem được nguồn chứa tệp gốc, tổ hợp chứa tệp riêng (xem được tổ hợp thì xem được tệp gốc của nguồn trong tổ hợp). Không có tệp, không được xem, hoặc mất tệp trên máy chủ: 404 */
  content: '/files/:fileId',
} as const;

/**
 * Đường dẫn API lấy nội dung một tệp.
 * @param fileId  id tệp
 * @returns       vd '/files/f-3f2c…'
 */
export function fileContentPath(fileId: string): string {
  return FILE_ENDPOINTS.content.replace(':fileId', encodeURIComponent(fileId));
}

/* ---------- Câu thông báo ---------- */

export const FILE_MESSAGES = {
  /** GET /files/:fileId khi không có tệp, hoặc không được xem (404; không nói rõ để không lộ tệp của người khác) */
  notFound: 'Không có tệp này, hoặc bạn không có quyền xem.',
  /** GET /files/:fileId khi tệp đã mất trên máy chủ (404) */
  missing: 'Không còn tệp trên máy chủ.',
} as const;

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
