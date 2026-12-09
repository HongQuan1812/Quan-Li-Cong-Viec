/* JUST FOR DEMO: START · bản giả dev-google-drive: Drive mẫu (DEMO_DRIVE_FILES của shared) thay cho Google Drive thật, dùng cho tài khoản kết nối bằng bản giả
   (không có refresh token). Nội dung tệp: seed chép lên thư mục tệp của máy chủ (demo-drive/<id tệp>.<đuôi>). Bản thật: DriveFilesService gọi Drive API. */
import { DEMO_DRIVE_FILES, fileExtension, type DemoDriveFile, type DemoDriveFileSeed } from '@qlcv/shared';
import { fromVietnamTime } from '../common/vietnam-time';
import type { FileStorageService } from '../files/file-storage.service';
import type { DriveFileMeta } from './drive-files.service';

/** Thư mục (trong thư mục tệp của máy chủ) chứa nội dung Drive mẫu. */
export const DEMO_DRIVE_DIR = 'demo-drive';

/**
 * Đường dẫn nội dung một tệp Drive mẫu trong thư mục tệp.
 * @param file  tệp Drive mẫu có nội dung
 * @returns     vd 'demo-drive/gd6.docx'
 */
export const demoDrivePath = (file: Pick<DemoDriveFileSeed, 'id' | 'name'>) => `${DEMO_DRIVE_DIR}/${file.id}.${fileExtension(file.name)}`;

/**
 * Thông tin một tệp Drive mẫu như Drive API trả.
 * @param storage  đọc nội dung (đo cỡ)
 * @param fileId   id tệp trên Drive mẫu
 * @returns        thông tin tệp; không có hoặc đã xóa khỏi Drive: null
 */
export async function demoDriveMeta(storage: FileStorageService, fileId: string): Promise<DriveFileMeta | null> {
  const file = DEMO_DRIVE_FILES.find((demoFile) => demoFile.id === fileId);
  if (!file?.content) return null;
  const content = await storage.read(demoDrivePath(file));
  if (!content) return null;
  return {
    fileId: file.id,
    name: file.name,
    mimeType: file.mimeType,
    size: content.byteLength,
    modifiedAt: fromVietnamTime(file.modifiedAt),
    webViewLink: `https://drive.google.com/file/d/${file.id}/view`,
  };
}

/**
 * Nội dung một tệp Drive mẫu.
 * @param storage  đọc nội dung
 * @param fileId   id tệp
 * @returns        nội dung; không có: null
 */
export async function demoDriveContent(storage: FileStorageService, fileId: string): Promise<Buffer | null> {
  const file = DEMO_DRIVE_FILES.find((demoFile) => demoFile.id === fileId);
  return file?.content ? storage.read(demoDrivePath(file)) : null;
}

/**
 * Các tệp ở Picker giả lập: tệp Drive mẫu chưa bị xóa.
 * @param storage  đo cỡ tệp
 * @returns        tệp theo DemoDriveFileSchema
 */
export async function demoDriveFiles(storage: FileStorageService): Promise<DemoDriveFile[]> {
  const files = await Promise.all(
    DEMO_DRIVE_FILES.map(async (file) => {
      const meta = await demoDriveMeta(storage, file.id);
      return meta && { id: file.id, name: file.name, size: meta.size, folder: file.folder, modifiedAt: file.modifiedAt };
    }),
  );
  return files.filter((file): file is DemoDriveFile => !!file);
}
/* JUST FOR DEMO: END */
