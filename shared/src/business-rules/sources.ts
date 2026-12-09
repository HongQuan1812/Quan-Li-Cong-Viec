/* Luật của nguồn, tổ hợp (docs 06, 03): loại nguồn theo tệp gốc, nhãn đuôi tệp, ai thêm / sửa / chia sẻ được nguồn, dòng phụ nhóm sở hữu, thẻ Dung lượng nguồn. */
import { SOURCE_FILE_EXTENSIONS, SOURCE_TYPES, type SourceType } from '../aux-schema/sources';
import type { SourceStorageResponse, SourceSummary } from '../api-contract/sources';
import { can, type TeamAccess } from './teams--permissions';

/** Tệp gốc lớn nhất (MB): ghi âm cuộc họp có thể dài. */
export const SOURCE_FILE_MAX_MB = 50;

/** Thuộc tính accept của ô chọn tệp gốc, vd '.pdf,.doc,…'. */
export const SOURCE_FILE_ACCEPT = SOURCE_TYPES.flatMap((type) => SOURCE_FILE_EXTENSIONS[type].map((extension) => `.${extension}`)).join(',');

/** Câu gợi ý dưới khung chọn tệp gốc (FILE_HINT của bản mẫu). */
export const SOURCE_FILE_HINT = 'PDF, Word, Excel, ghi âm (MP3, M4A, WAV), hình ảnh (PNG, JPG)';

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

/** Chia sẻ nguồn của nhóm cho nhóm khác (ô Chia sẻ cho, hộp Chia sẻ cho nhóm khác): quyền Chia sẻ nguồn ở nhóm sở hữu (nhóm cá nhân: luôn có). */
export const canShareSources = (access: TeamAccess) => can(access, 'shareSources');

/**
 * Dòng phụ dưới tên nguồn ở danh sách (sharedFrom của bản mẫu).
 * @param source      nguồn
 * @param viewTeamId  Kho nguồn đang xem; Nguồn của tôi: null
 * @returns           Nguồn của tôi: "Nhóm A · chia sẻ cho B, C" · Kho nguồn, nguồn nhóm khác chia sẻ: "Nhóm A chia sẻ" · nguồn của nhóm: null
 */
export function sourceOwnerLine(source: Pick<SourceSummary, 'team' | 'shared'>, viewTeamId: string | null): string | null {
  if (viewTeamId === null) return `Nhóm ${source.team.name}${source.shared.length ? ` · chia sẻ cho ${source.shared.map((team) => team.name).join(', ')}` : ''}`;
  return source.team.id === viewTeamId ? null : `Nhóm ${source.team.name} chia sẻ`;
}

/**
 * Cỡ tệp dễ đọc (fileSizeText của bản mẫu).
 * @param bytes  số byte
 * @returns      vd '248 KB', '1.7 MB'
 */
export function formatFileSize(bytes: number): string {
  return bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
}

/**
 * Dung lượng dễ đọc ở thẻ Dung lượng nguồn (storageSize của bản mẫu): như cỡ tệp, thêm GB; 0 byte ghi '0 KB'.
 * @param bytes  số byte
 * @returns      vd '0 KB', '7.5 MB', '1.25 GB'
 */
export function formatStorageSize(bytes: number): string {
  if (!bytes) return '0 KB';
  return bytes >= 1073741824 ? `${(bytes / 1073741824).toFixed(2)} GB` : formatFileSize(bytes);
}

/** Một tệp khi đếm dung lượng: cỡ, mất tệp không. */
export interface StorageFileItem {
  size: number;
  missing: boolean;
}

/** Một nguồn khi đếm dung lượng: loại, cỡ tệp gốc, mất tệp không. */
export interface SourceStorageItem extends StorageFileItem {
  type: SourceType;
}

/** Các tổ hợp khi đếm dung lượng: số tổ hợp, tệp riêng của mọi tổ hợp. */
export interface GroupStorageItems {
  groupCount: number;
  files: readonly StorageFileItem[];
}

/**
 * Đếm dung lượng nguồn (storageCard của bản mẫu): mỗi nguồn một tệp; phần Tổ hợp tính tệp riêng của tổ hợp (tệp của nguồn trong tổ hợp đã tính ở loại của nguồn đó).
 * Tệp đã mất không còn chiếm chỗ nên không tính dung lượng, chỉ đếm số tệp mất. Chưa có ở đây: phần Google Drive (bước 7).
 * @param items   các nguồn của danh sách
 * @param groups  các tổ hợp của danh sách
 * @returns       theo SourceStorageResponseSchema: dung lượng theo loại, phần Tổ hợp, tổng, số nguồn, số tổ hợp, số tệp, số tệp mất
 */
export function sourceStorageOf(items: readonly SourceStorageItem[], groups: GroupStorageItems): SourceStorageResponse {
  const types = Object.fromEntries(SOURCE_TYPES.map((type) => [type, { sources: 0, size: 0 }])) as SourceStorageResponse['types'];
  for (const item of items) {
    types[item.type].sources += 1;
    if (!item.missing) types[item.type].size += item.size;
  }
  const sizeOf = (files: readonly StorageFileItem[]) => files.reduce((sum, file) => sum + (file.missing ? 0 : file.size), 0);
  const groupFiles = { files: groups.files.length, size: sizeOf(groups.files) };
  const allFiles = [...items, ...groups.files];
  return {
    types,
    groupFiles,
    size: SOURCE_TYPES.reduce((sum, type) => sum + types[type].size, 0) + groupFiles.size,
    sourceCount: items.length,
    groupCount: groups.groupCount,
    fileCount: allFiles.length,
    lostCount: allFiles.filter((file) => file.missing).length,
  };
}
