/* Loại nguồn (docs 06): tính theo đuôi tệp gốc, người dùng không chọn. */

/** Các loại nguồn, theo thứ tự ở bảng, thẻ Dung lượng. */
export const SOURCE_TYPES = ['text', 'audio', 'image'] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

/** Tên loại nguồn. */
export const SOURCE_TYPE_LABEL: Record<SourceType, string> = {
  text: 'Văn bản',
  audio: 'Ghi âm',
  image: 'Hình ảnh',
};

/** Đuôi tệp gốc nhận được, theo loại nguồn (FILE_ACCEPT của bản mẫu). */
export const SOURCE_FILE_EXTENSIONS: Record<SourceType, readonly string[]> = {
  text: ['pdf', 'doc', 'docx', 'xls', 'xlsx'],
  audio: ['mp3', 'm4a', 'wav'],
  image: ['png', 'jpg', 'jpeg'],
};
