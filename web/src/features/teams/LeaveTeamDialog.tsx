/* Hộp hỏi lại khi rời nhóm (theo leaveTeam của bản mẫu). Nhóm duyệt lúc ra thì không hỏi, gửi yêu cầu luôn;
   trừ khi nhóm đang đọc tệp từ Google Drive của mình: hộp "Xin rời nhóm?" (nút Gửi yêu cầu) báo trước, như hộp Rời nhóm.
   Bước 4 thêm: việc đã giao cho mình về Chờ duyệt; bước 7 thêm: tệp Drive của mình được chép lên máy chủ của nhóm (docs 06, mục Trang Tôi, rời nhóm). */
import { DRIVE_MESSAGES, driveUsesText, type Team } from '@qlcv/shared';
import { useMyDriveUsesIn } from '../../api/drive';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import driveStyles from '../drive/Drive.module.css';
import styles from './TeamDialog.module.css';

/**
 * Hộp hỏi rời nhóm.
 * @param team       nhóm muốn rời; null = đang đóng
 * @param onClose    gọi khi đóng
 * @param onConfirm  gọi khi bấm Rời nhóm / Gửi yêu cầu
 * @returns          hộp thoại
 */
export function LeaveTeamDialog({ team, onClose, onConfirm }: { team: Team | null; onClose: () => void; onConfirm: (team: Team) => void }) {
  const driveUses = driveUsesText(useMyDriveUsesIn(team?.id ?? ''));
  const asksApproval = !!team?.approveOut;

  return (
    <Modal open={team !== null} onClose={onClose} title={asksApproval ? 'Xin rời nhóm?' : 'Rời nhóm?'}>
      <p className={styles.note}>
        {asksApproval ? (
          <>
            Gửi yêu cầu rời nhóm <b>{team?.name}</b>. Rời được khi yêu cầu được duyệt.
          </>
        ) : (
          <>
            Bạn sẽ rời nhóm <b>{team?.name}</b>.
          </>
        )}
      </p>
      {driveUses && <p className={driveStyles.uses}>{DRIVE_MESSAGES.leaveNote(driveUses)}</p>}
      <div className={styles.actions}>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant={asksApproval ? 'primary' : 'danger'} onClick={() => team && onConfirm(team)}>
          {asksApproval ? 'Gửi yêu cầu' : 'Rời nhóm'}
        </Button>
      </div>
    </Modal>
  );
}
