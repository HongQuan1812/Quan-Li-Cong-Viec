/* Hộp hỏi lại khi ngắt kết nối một tài khoản Google Drive (trang Tôi, theo bản mẫu): kèm số nguồn, tổ hợp, tin, số nhóm sẽ thành Mất tệp.
   Lưu ngay, không hoàn tác được (docs 06). Tin: bước 8. */
import { DRIVE_MESSAGES, driveUsesSummary, type DriveAccountUses } from '@qlcv/shared';
import { useDisconnectDrive } from '../../api/drive';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import styles from './Drive.module.css';

/**
 * Hộp ngắt kết nối.
 * @param account  tài khoản muốn ngắt; null = đang đóng
 * @param onClose  gọi khi đóng
 * @returns        hộp thoại
 */
export function DisconnectDriveDialog({ account, onClose }: { account: DriveAccountUses | null; onClose: () => void }) {
  const toast = useToast();
  const disconnectDrive = useDisconnectDrive();

  /** Bấm Ngắt kết nối: gửi, báo, đóng hộp. */
  const confirm = async () => {
    if (!account) return;
    try {
      await disconnectDrive.mutateAsync(account);
      toast(DRIVE_MESSAGES.disconnected(account.email), 'success');
      onClose();
    } catch (disconnectError) {
      toast(disconnectError instanceof Error ? disconnectError.message : DRIVE_MESSAGES.accountNotFound, 'error');
    }
  };

  return (
    <Modal open={account !== null} onClose={onClose} title="Ngắt kết nối Google Drive?">
      <p className={styles.note}>
        Ứng dụng sẽ không đọc được Drive <b>{account?.email}</b> nữa.
        {account?.teams.length ? ` ${DRIVE_MESSAGES.disconnectUses(driveUsesSummary(account.teams))}` : ''}
      </p>
      <div className={styles.actions}>
        <Button variant="ghost" onClick={onClose} disabled={disconnectDrive.isPending}>
          Hủy
        </Button>
        <Button variant="danger" onClick={() => void confirm()} disabled={disconnectDrive.isPending}>
          {disconnectDrive.isPending ? 'Đang ngắt…' : 'Ngắt kết nối'}
        </Button>
      </div>
    </Modal>
  );
}
