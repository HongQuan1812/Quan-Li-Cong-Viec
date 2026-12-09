/* Hộp hỏi lại khi Ngừng chia sẻ một tài khoản Google Drive với một nhóm (trang Tôi, theo bản mẫu): nguồn, tổ hợp, tin của nhóm đó đọc tệp
   từ tài khoản này sẽ thành Mất tệp, nhóm khác không đổi. Lưu ngay, không hoàn tác được (docs 06). */
import { DRIVE_MESSAGES, driveUsesText, type DriveAccount, type DriveTeamUse } from '@qlcv/shared';
import { useStopDriveShare } from '../../api/drive';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import styles from './Drive.module.css';

/** Tài khoản và nhóm muốn ngừng chia sẻ. */
export interface StopDriveShareTarget {
  account: DriveAccount;
  use: DriveTeamUse;
}

/**
 * Hộp Ngừng chia sẻ.
 * @param target   tài khoản, nhóm; null = đang đóng
 * @param onClose  gọi khi đóng
 * @returns        hộp thoại
 */
export function StopDriveShareDialog({ target, onClose }: { target: StopDriveShareTarget | null; onClose: () => void }) {
  const toast = useToast();
  const stopDriveShare = useStopDriveShare();

  /** Bấm Ngừng chia sẻ: gửi, báo, đóng hộp. */
  const confirm = async () => {
    if (!target) return;
    try {
      await stopDriveShare.mutateAsync({ accountId: target.account.id, teamId: target.use.teamId });
      toast(DRIVE_MESSAGES.stoppedShare(target.account.email, target.use.name), 'success');
      onClose();
    } catch (stopError) {
      toast(stopError instanceof Error ? stopError.message : DRIVE_MESSAGES.accountNotFound, 'error');
    }
  };

  return (
    <Modal open={target !== null} onClose={onClose} title="Ngừng chia sẻ?">
      <p className={styles.note}>
        {target && driveUsesText(target.use)} của nhóm <b>{target?.use.name}</b> đang đọc tệp từ Drive <b>{target?.account.email}</b> sẽ thành Mất tệp. Nhóm khác
        không đổi.
      </p>
      <div className={styles.actions}>
        <Button variant="ghost" onClick={onClose} disabled={stopDriveShare.isPending}>
          Hủy
        </Button>
        <Button variant="danger" onClick={() => void confirm()} disabled={stopDriveShare.isPending}>
          {stopDriveShare.isPending ? 'Đang ngừng…' : 'Ngừng chia sẻ'}
        </Button>
      </div>
    </Modal>
  );
}
