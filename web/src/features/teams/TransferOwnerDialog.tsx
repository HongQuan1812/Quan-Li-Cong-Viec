/* Hộp hỏi lại "Chuyển chủ nhóm?" (theo transferOwner của bản mẫu). Bấm Chuyển thì chờ 10 giây hoàn tác. */
import type { Team, TeamMember } from '@qlcv/shared';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import styles from './TeamDialog.module.css';

interface TransferOwnerDialogProps {
  team: Team;
  /** thành viên nhận chủ nhóm; null = đang đóng */
  member: TeamMember | null;
  onClose: () => void;
  /** bấm Chuyển */
  onConfirm: (member: TeamMember) => void;
}

/**
 * Hộp hỏi chuyển chủ nhóm.
 * @param props  xem TransferOwnerDialogProps
 * @returns      hộp thoại
 */
export function TransferOwnerDialog({ team, member, onClose, onConfirm }: TransferOwnerDialogProps) {
  return (
    <Modal open={member !== null} onClose={onClose} title="Chuyển chủ nhóm?">
      <p>
        Chuyển chủ nhóm <b>{team.name}</b> cho <b>{member?.name}</b>. Bạn sẽ không còn quyền xóa nhóm, chuyển chủ nhóm.
      </p>
      <div className={styles.actions}>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="primary" onClick={() => member && onConfirm(member)}>
          Chuyển
        </Button>
      </div>
    </Modal>
  );
}
