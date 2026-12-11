/* Đọc body multipart gồm một trường chữ là chuỗi JSON và các tệp (multer đưa vào bộ nhớ).
   Tệp mới chỉ đến máy chủ khi bấm lưu, cùng một lần với thứ chứa nó: báo cáo tiến độ, giá trị ở trang Tôi, thông tin cho nhóm. */
import type { z } from 'zod';
import type { UploadedFile } from '../files/files.service';
import { ZodValidationPipe } from './zod-validation.pipe';

/** Tệp multer đưa vào bộ nhớ (chỉ các trường dùng tới). */
export interface MulterFile {
  /** tên trường multipart chứa tệp */
  fieldname: string;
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
 * Các tệp tải lên theo tên trường multipart (AnyFilesInterceptor: mỗi tệp một trường riêng); trường gửi nhiều tệp thì lấy tệp đầu.
 * @param files  tệp multer; không gửi: undefined
 * @returns      tệp theo tên trường
 */
export function uploadsByPart(files: readonly MulterFile[] | undefined): Map<string, UploadedFile> {
  const uploads = new Map<string, UploadedFile>();
  for (const file of files ?? []) if (!uploads.has(file.fieldname)) uploads.set(file.fieldname, uploadOfMulter(file));
  return uploads;
}

/**
 * Đọc phần chữ (chuỗi JSON) và các tệp của body multipart. Phần chữ kiểm như body JSON (ZodValidationPipe: câu lỗi của ô đầu tiên bị sai);
 * không gửi phần chữ thì kiểm undefined (schema có giá trị mặc định thì dùng mặc định).
 * @param jsonText      chuỗi JSON của trường chữ
 * @param files         tệp multer; không gửi: undefined
 * @param schema        schema của phần chữ
 * @param errorMessage  câu báo khi phần chữ hỏng, hoặc sai mà schema không có câu riêng
 * @returns             phần chữ đã kiểm, các tệp theo thứ tự gửi
 * @throws              422 phần chữ thiếu, hỏng hoặc sai dạng
 */
export function readMultipartForm<Schema extends z.ZodType>(
  jsonText: unknown,
  files: readonly MulterFile[] | undefined,
  schema: Schema,
  errorMessage: string,
): { input: z.output<Schema>; uploads: UploadedFile[] } {
  let json: unknown;
  try {
    json = typeof jsonText === 'string' ? JSON.parse(jsonText) : undefined;
  } catch {
    json = null;
  }
  return { input: new ZodValidationPipe(schema, errorMessage).transform(json), uploads: (files ?? []).map(uploadOfMulter) };
}

/**
 * Đọc body gửi được hai cách: JSON như thường, hoặc multipart gồm một trường chữ là chuỗi JSON và một tệp (vd thêm / sửa việc có tệp riêng tải lên).
 * Có tệp, hoặc có trường chữ dạng chuỗi thì coi là multipart. Phần chữ kiểm như body JSON (ZodValidationPipe).
 * @param body          body đã đọc (JSON, hoặc các trường chữ của multipart)
 * @param part          tên trường chữ của multipart
 * @param file          tệp multer; không gửi: undefined
 * @param schema        schema của phần chữ
 * @param errorMessage  câu báo khi phần chữ hỏng, hoặc sai mà schema không có câu riêng
 * @returns             phần chữ đã kiểm, tệp tải lên (không có: null)
 * @throws              422 phần chữ thiếu, hỏng hoặc sai dạng
 */
export function readJsonOrMultipart<Schema extends z.ZodType>(
  body: unknown,
  part: string,
  file: MulterFile | undefined,
  schema: Schema,
  errorMessage: string,
): { input: z.output<Schema>; upload: UploadedFile | null } {
  const partText = body && typeof body === 'object' ? (body as Record<string, unknown>)[part] : undefined;
  const input = file || typeof partText === 'string' ? readMultipartForm(partText, undefined, schema, errorMessage).input : new ZodValidationPipe(schema, errorMessage).transform(body);
  return { input, upload: file ? uploadOfMulter(file) : null };
}
