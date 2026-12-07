/* Hộp hỏi lại khi rời nhóm vào, ra tự do (theo leaveTeam của bản mẫu). Nhóm duyệt lúc ra thì không hỏi, gửi yêu cầu luôn.
   Bước 4 thêm: việc đã giao cho mình về Chờ duyệt; bước 7 thêm: tệp Drive của mình được chép lên máy chủ. */
import type { Team } from '@qlcv/shared';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import styles from './TeamDialog.module.css';

/**
 * Hộp hỏi rời nhóm.
 * @param team       nhóm muốn rời; null = đang đóng
 * @param onClose    gọi khi đóng
 * @param onConfirm  gọi khi bấm Rời nhóm
 * @returns          hộp thoại
 */
export function LeaveTeamDialog({ team, onClose, onConfirm }: { team: Team | null; onClose: () => void; onConfirm: (team: Team) => void }) {
  return (
    <Modal open={team !== null} onClose={onClose} title="Rời nhóm?">
      <p className={styles.note}>
        Bạn sẽ rời nhóm <b>{team?.name}</b>.
      </p>
      <div className={styles.actions}>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="danger" onClick={() => team && onConfirm(team)}>
          Rời nhóm
        </Button>
      </div>
    </Modal>
  );
}
