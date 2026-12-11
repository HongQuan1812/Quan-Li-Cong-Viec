/* Tệp mới chọn ở form nguồn (tệp gốc) và form tổ hợp (tệp riêng): tải lên từ máy (gửi kèm multipart) hoặc chọn trên Google Drive
   (gửi lựa chọn trong source.drive / group.driveFiles, máy chủ đọc từ Drive). Dùng ở form và nơi giữ nguồn, tổ hợp mới chưa lưu (form việc, form tổ hợp). */
import { SOURCE_TYPE_LABEL, driveFilePath, formatDateTime, sourceTypeOf, type CreateSourceRequest, type DriveFileChoice, type SetItemTagsRequest } from '@qlcv/shared';
import type { DriveFilePick } from '../drive/DriveFilePane';
import { localFilePreview, type PreviewFile } from '../file-preview/FilePreview';

/** Tệp gốc mới. */
export type NewSourceFile = { kind: 'upload'; upload: File } | { kind: 'drive'; picked: DriveFilePick };

/**
 * Tệp tải lên gửi kèm form (tệp Drive đi trong source.drive).
 * @param file  tệp mới; giữ tệp cũ: null
 * @returns     File; không có: null
 */
export const uploadOf = (file: NewSourceFile | null): File | null => (file?.kind === 'upload' ? file.upload : null);

/**
 * Các tệp tải lên trong danh sách tệp mới (tệp riêng của tổ hợp).
 * @param files  tệp mới
 * @returns      File, theo thứ tự
 */
export const uploadsOf = (files: readonly NewSourceFile[]): File[] => files.flatMap((file) => (file.kind === 'upload' ? [file.upload] : []));

/**
 * Lựa chọn trên Drive trong danh sách tệp mới (tệp riêng của tổ hợp).
 * @param files  tệp mới
 * @returns      tài khoản, id tệp, theo thứ tự
 */
export const driveChoicesOf = (files: readonly NewSourceFile[]): DriveFileChoice[] => files.flatMap((file) => (file.kind === 'drive' ? [file.picked.choice] : []));

/**
 * Tên, cỡ của tệp mới (kiểm định dạng, loại nguồn, hiện ở dòng tệp).
 * @param file  tệp mới
 * @returns     tên, cỡ
 */
export const newFileInfo = (file: NewSourceFile): { name: string; size: number } =>
  file.kind === 'upload' ? { name: file.upload.name, size: file.upload.size } : { name: file.picked.name, size: file.picked.size };

/**
 * Tệp mới để hiện ở dòng tệp, mở trình xem: tệp tải lên xem thẳng trong trình duyệt; tệp Drive đọc qua máy chủ bằng token của chính mình.
 * @param file  tệp mới
 * @returns     PreviewFile
 */
export function newFilePreview(file: NewSourceFile): PreviewFile {
  if (file.kind === 'upload') return localFilePreview(file.upload);
  return {
    name: file.picked.name,
    size: file.picked.size,
    drive: { email: file.picked.email, url: null, lostReason: null },
    contentPath: driveFilePath(file.picked.choice),
  };
}

/** Nguồn mới chưa lưu (form việc, form tổ hợp): các ô, tệp gốc, các ô tag lưu sau khi thêm (Tag cá nhân). */
interface NewSourceLike {
  sourceInput: CreateSourceRequest;
  file: NewSourceFile;
  tagChanges: readonly SetItemTagsRequest[];
}

/**
 * Dòng mô tả của nguồn mới chưa lưu ở danh sách chọn nguồn: loại theo tệp, ngày ban hành.
 * @param draft  nguồn mới
 * @returns      vd "Văn bản · 05/12/2026 09:00"
 */
export const newSourceDescription = (draft: NewSourceLike) =>
  `${SOURCE_TYPE_LABEL[sourceTypeOf(newFileInfo(draft.file).name) ?? 'text']} · ${formatDateTime(draft.sourceInput.date)}`;

/**
 * Dữ liệu gửi khi lưu nguồn mới (useCreateSource): các ô (tệp Drive ở sourceInput.drive), tệp tải lên.
 * @param draft  nguồn mới
 * @returns      sourceInput, file
 */
export const createSourceInputOf = (draft: NewSourceLike) => ({ sourceInput: draft.sourceInput, file: uploadOf(draft.file) });
