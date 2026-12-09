/* Nhãn nơi lưu Drive (driveTag của bản mẫu), nhãn Bản sao từ Drive (tệp đã chép lên máy chủ khi người thêm rời nhóm)
   và nút ↗ Mở trên Drive (driveOpenBtn) của một tệp trên Google Drive.
   Dùng ở dòng tệp, cột Tệp gốc. Mở trên Drive: webViewLink máy chủ lấy từ Google, chỉ mở khi đúng tên miền của Google (docs 10, Bảo mật điểm 4). */
import { DRIVE_MESSAGES, formatDateTime, isDriveLink, type SourceFileCopied, type SourceFileDrive } from '@qlcv/shared';
import { GoogleDriveIcon } from './driveIcons';
import styles from './DriveFileTag.module.css';

/**
 * Nhãn "Drive" (di chuột: Drive của ai).
 * @param drive  phần Drive của tệp
 * @returns      <span>
 */
export function DriveFileTag({ drive }: { drive: Pick<SourceFileDrive, 'email'> }) {
  return (
    <span className={styles.tag} title={DRIVE_MESSAGES.storedOn(drive.email)}>
      <GoogleDriveIcon size={13} />
      Drive
    </span>
  );
}

/**
 * Nhãn xám "Bản sao từ Drive" (di chuột: chép từ Drive nào, lúc nào, khi ai rời nhóm).
 * @param copied  tài khoản, người rời, lúc chép
 * @returns       <span>
 */
export function CopiedFromDriveTag({ copied }: { copied: SourceFileCopied }) {
  return (
    <span className={styles.tag} title={DRIVE_MESSAGES.copiedFrom({ ...copied, at: formatDateTime(copied.at) })}>
      Bản sao từ Drive
    </span>
  );
}

/**
 * Mở tệp trên Google Drive ở thẻ mới (bằng tài khoản Google đang đăng nhập trên trình duyệt).
 * @param url  webViewLink
 */
export function openOnDrive(url: string) {
  if (isDriveLink(url)) window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * Nút ↗ Mở trên Drive ở cuối dòng tệp; tệp đã xóa trên Drive (không có đường dẫn): không có nút.
 * @param drive     phần Drive của tệp
 * @param fileName  tên tệp (cho trình đọc màn hình)
 * @returns         <button> hoặc null
 */
export function DriveOpenButton({ drive, fileName }: { drive: Pick<SourceFileDrive, 'email' | 'url'>; fileName: string }) {
  if (!drive.url || !isDriveLink(drive.url)) return null;
  const url = drive.url;
  return (
    <button type="button" className={styles.open} title={DRIVE_MESSAGES.openOn(drive.email)} aria-label={`Mở ${fileName} trên Google Drive`} onClick={() => openOnDrive(url)}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
      </svg>
    </button>
  );
}
