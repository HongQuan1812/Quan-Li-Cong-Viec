/* Luật của nguồn (docs 06, 03): loại nguồn theo tệp gốc, nhãn đuôi tệp, ai thêm / sửa được nguồn. */
import { SOURCE_FILE_EXTENSIONS, SOURCE_TYPES, type SourceType } from '../aux-schema/sources';
import { can, type TeamAccess } from './teams--permissions';

/** Tệp gốc lớn nhất (MB): ghi âm cuộc họp có thể dài. */
export const SOURCE_FILE_MAX_MB = 50;

/** Thuộc tính accept của ô chọn tệp gốc, vd '.pdf,.doc,…'. */
export const SOURCE_FILE_ACCEPT = SOURCE_TYPES.flatMap((type) => SOURCE_FILE_EXTENSIONS[type].map((extension) => `.${extension}`)).join(',');

/** Câu gợi ý dưới khung chọn tệp gốc (FILE_HINT của bản mẫu). */
export const SOURCE_FILE_HINT = 'PDF, Word, Excel, ghi âm (MP3, M4A, WAV), hình ảnh (PNG, JPG)';

/** Chủ thể ban hành gợi ý sẵn, trước các chủ thể đã nhập (docs 06). */
export const DEFAULT_SOURCE_ISSUERS: readonly string[] = ['Ban giám hiệu', 'Trưởng phòng Đào tạo', 'Phòng Đào tạo'];

/**
 * Đuôi tệp, chữ thường.
 * @param fileName  tên tệp, vd 'Kết luận.PDF'
 * @returns         vd 'pdf'; không có đuôi: ''
 */
export function fileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? fileName.slice(dot + 1).toLowerCase() : '';
}

/**
 * Nhãn đuôi tệp ở dòng tệp, cột Loại (fileExtLabel của bản mẫu).
 * @param fileName  tên tệp
 * @returns         vd 'PDF', 'M4A'; không có đuôi: 'TỆP'
 */
export function fileExtLabel(fileName: string): string {
  return fileExtension(fileName).toUpperCase() || 'TỆP';
}

/**
 * Loại nguồn theo tệp gốc: ghi âm → Ghi âm, ảnh → Hình ảnh, còn lại → Văn bản.
 * @param fileName  tên tệp gốc
 * @returns         loại nguồn; đuôi tệp không nhận: null
 */
export function sourceTypeOf(fileName: string): SourceType | null {
  const extension = fileExtension(fileName);
  return SOURCE_TYPES.find((type) => SOURCE_FILE_EXTENSIONS[type].includes(extension)) ?? null;
}

/** Thêm nguồn vào nhóm, sửa nguồn của nhóm: quyền Thêm, sửa nguồn ở nhóm đó (nhóm cá nhân: luôn có). */
export const canEditSources = (access: TeamAccess) => can(access, 'editSources');

/**
 * Cỡ tệp dễ đọc (fileSizeText của bản mẫu).
 * @param bytes  số byte
 * @returns      vd '248 KB', '1.7 MB'
 */
export function formatFileSize(bytes: number): string {
  return bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
}
