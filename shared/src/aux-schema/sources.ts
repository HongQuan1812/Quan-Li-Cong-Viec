/* Loại nguồn (docs 06): tính theo đuôi tệp gốc, người dùng không chọn. */

/** Các loại nguồn, theo thứ tự ở bảng, thẻ Dung lượng. */
export const SOURCE_TYPES = ['text', 'audio', 'video', 'image'] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

/** Tên loại nguồn. */
export const SOURCE_TYPE_LABEL: Record<SourceType, string> = {
  text: 'Văn bản',
  audio: 'Ghi âm',
  video: 'Video',
  image: 'Hình ảnh',
};

/** Trạng thái trích việc của nguồn (docs 06): Đã trích việc khi có ít nhất một việc mình xem được gắn nguồn. */
export const SOURCE_EXTRACT_STATUSES = ['new', 'done'] as const;
export type SourceExtractStatus = (typeof SOURCE_EXTRACT_STATUSES)[number];

/** Tên trạng thái trích việc (SRC_STS của bản mẫu). */
export const SOURCE_EXTRACT_LABEL: Record<SourceExtractStatus, string> = {
  new: 'Chưa trích việc',
  done: 'Đã trích việc',
};

/** Đuôi tệp gốc nhận được, theo loại nguồn (FILE_ACCEPT của bản mẫu). */
export const SOURCE_FILE_EXTENSIONS: Record<SourceType, readonly string[]> = {
  text: ['pdf', 'doc', 'docx', 'xls', 'xlsx'],
  audio: ['mp3', 'm4a', 'wav'],
  video: ['mp4', 'mov', 'webm'],
  image: ['png', 'jpg', 'jpeg'],
};
