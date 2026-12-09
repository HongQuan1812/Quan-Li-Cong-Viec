/* HỢP ĐỒNG API: gửi báo cáo tiến độ (docs 04, mục Báo cáo tiến độ): nội dung, tệp đính kèm tải lên từ máy, hoặc cả hai.
   Đường dẫn: TASK_ENDPOINTS.taskReports; báo cáo đã gửi đọc ở TaskDetail.reports (TaskReportSchema của tasks.ts).
   Tách khỏi tasks.ts vì kiểm tệp dùng luật tệp gốc của sources.ts (sources.ts đã đọc tasks.ts). */
import { z } from 'zod';
import { RichTextDocSchema, isRichTextEmpty } from '../aux-schema/rich-text';
import { sourceFileError, type SourceFileChoice } from './sources';

/** Tên các trường của body multipart: 'report' là JSON AddTaskReportRequest, 'files' là tệp đính kèm. */
export const TASK_REPORT_FORM_PARTS = { report: 'report', files: 'files' } as const;

/** Số tệp đính kèm nhiều nhất của một báo cáo. */
export const TASK_REPORT_FILES_MAX = 10;

/** Phần chữ của POST báo cáo tiến độ (trường 'report'). */
export const AddTaskReportRequestSchema = z.object({ content: RichTextDocSchema });
export type AddTaskReportRequest = z.infer<typeof AddTaskReportRequestSchema>;

export const TASK_REPORT_MESSAGES = {
  required: 'Nhập nội dung báo cáo hoặc đính kèm tệp.',
  tooManyFiles: `Một báo cáo có tối đa ${TASK_REPORT_FILES_MAX} tệp đính kèm.`,
  /** Hộp Thêm báo cáo tiến độ, dưới tên việc (như bản mẫu) */
  formNote: 'Nhập nội dung, đính kèm tệp, hoặc cả hai.',
  /** Phần chữ thiếu, hỏng hoặc sai dạng */
  422: 'Báo cáo không hợp lệ.',
} as const;

export type TaskReportFormErrors = Partial<Record<'content' | 'files', string>>;

/**
 * Kiểm hộp Thêm báo cáo tiến độ như máy chủ: có nội dung hoặc tệp; tệp đúng định dạng, không quá cỡ (như tệp gốc), không quá số tệp.
 * @param reportInput  nội dung
 * @param files        tệp đính kèm (tên, cỡ)
 * @returns            lỗi theo ô; rỗng là đúng hết
 */
export function taskReportErrors(reportInput: AddTaskReportRequest, files: readonly SourceFileChoice[]): TaskReportFormErrors {
  const errors: TaskReportFormErrors = {};
  if (isRichTextEmpty(reportInput.content) && !files.length) errors.content = TASK_REPORT_MESSAGES.required;
  const fileError = files.map(sourceFileError).find(Boolean);
  if (fileError) errors.files = fileError;
  else if (files.length > TASK_REPORT_FILES_MAX) errors.files = TASK_REPORT_MESSAGES.tooManyFiles;
  return errors;
}
