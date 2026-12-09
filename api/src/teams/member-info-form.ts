/* Body multipart của lưu thông tin cho nhóm (PUT my-info) và tham gia nhóm (POST join): phần chữ (MEMBER_INFO_FORM_PARTS.request),
   tệp tự điền mới mỗi trường một phần (memberInfoFilePart). Tệp chỉ đến máy chủ khi bấm lưu, cùng một lần với câu trả lời. */
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import { INFO_FILE_MAX_MB_LIMIT, MEMBER_INFO_FORM_PARTS } from '@qlcv/shared';
import type { z } from 'zod';
import { readMultipartForm, uploadsByPart, type MulterFile } from '../common/multipart-form';

/** Số tệp nhiều nhất một lần lưu (mỗi trường kiểu Tệp một tệp). */
const MEMBER_INFO_FILES_MAX = 50;

/** Nhận tệp tự điền tới hơn cỡ tối đa của trường kiểu Tệp một chút (tệp quá cỡ của trường báo bằng câu của shared, 422). */
export const memberInfoFilesInterceptor = AnyFilesInterceptor({ limits: { fileSize: (INFO_FILE_MAX_MB_LIMIT + 1) * 1048576, files: MEMBER_INFO_FILES_MAX } });

/**
 * Đọc body: phần chữ đã kiểm, tệp theo tên trường multipart.
 * @param body          body (trường chữ)
 * @param files         tệp multer; không gửi: undefined
 * @param schema        schema của phần chữ
 * @param errorMessage  câu báo khi phần chữ hỏng, sai
 * @returns             phần chữ, tệp theo tên trường
 * @throws              422 phần chữ hỏng, sai
 */
export function readMemberInfoForm<Schema extends z.ZodType>(body: Record<string, unknown> | undefined, files: MulterFile[] | undefined, schema: Schema, errorMessage: string) {
  const { input } = readMultipartForm(body?.[MEMBER_INFO_FORM_PARTS.request], undefined, schema, errorMessage);
  return { input, uploads: uploadsByPart(files) };
}
