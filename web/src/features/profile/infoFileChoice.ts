/* Tệp của ô kiểu Tệp (trang Tôi, điền thông tin cho nhóm): tệp đã lưu ở máy chủ, hoặc tệp vừa chọn chỉ ở trình duyệt tới lúc bấm lưu. */
import type { SourceFile } from '@qlcv/shared';
import { localFilePreview, type PreviewFile } from '../file-preview/FilePreview';

/** Tệp đã lưu (SourceFile) hoặc tệp vừa chọn (File). */
export type InfoFileChoice = SourceFile | File;

/**
 * Tệp vừa chọn, cần gửi kèm lúc lưu.
 * @param file  tệp của ô; chưa có: null
 * @returns     File nếu là tệp vừa chọn; tệp đã lưu hoặc chưa có: null
 */
export const newInfoFileOf = (file: InfoFileChoice | null): File | null => (file instanceof File ? file : null);

/**
 * Tệp để mở trình xem: tệp vừa chọn xem thẳng trong trình duyệt, tệp đã lưu đọc qua máy chủ.
 * @param file  tệp của ô
 * @returns     PreviewFile
 */
export const infoFilePreview = (file: InfoFileChoice): PreviewFile => (file instanceof File ? localFilePreview(file) : file);
