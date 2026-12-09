/* Đọc body multipart gồm một trường chữ là chuỗi JSON và các tệp (multer đưa vào bộ nhớ). Dùng ở báo cáo tiến độ (tệp đính kèm). */
import type { ZodType } from 'zod';
import type { UploadedFile } from '../files/files.service';
import { ApiException } from './api-exception';

/** Tệp multer đưa vào bộ nhớ (chỉ các trường dùng tới). */
export interface MulterFile {
  originalname: string;
  buffer: Buffer;
}

/**
 * Đổi tệp multer sang tệp tải lên. Multer đọc tên tệp theo latin1; trình duyệt gửi UTF-8, nên đổi lại để chữ có dấu không bị vỡ.
 * @param file  tệp multer
 * @returns     tên, nội dung
 */
export const uploadOfMulter = (file: MulterFile): UploadedFile => ({ name: Buffer.from(file.originalname, 'latin1').toString('utf8'), content: file.buffer });

/**
 * Đọc phần chữ (chuỗi JSON) và các tệp của body multipart.
 * @param jsonText      chuỗi JSON của trường chữ
 * @param files         tệp multer; không gửi: undefined
 * @param schema        schema của phần chữ
 * @param errorMessage  câu báo khi phần chữ thiếu, hỏng hoặc sai dạng
 * @returns             phần chữ đã kiểm, các tệp theo thứ tự gửi
 * @throws              422 phần chữ thiếu, hỏng hoặc sai dạng
 */
export function readMultipartForm<Input>(jsonText: unknown, files: readonly MulterFile[] | undefined, schema: ZodType<Input>, errorMessage: string): { input: Input; uploads: UploadedFile[] } {
  let json: unknown = null;
  try {
    json = typeof jsonText === 'string' ? JSON.parse(jsonText) : null;
  } catch {
    json = null;
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ApiException(422, errorMessage);
  return { input: parsed.data, uploads: (files ?? []).map(uploadOfMulter) };
}
