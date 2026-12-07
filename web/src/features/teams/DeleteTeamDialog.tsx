/* Hộp hỏi lại khi xóa nhóm (theo openDeleteTeam của bản mẫu): kể những gì xóa theo. Bấm Xóa nhóm thì chờ 10 giây hoàn tác.
   Bước sau thêm: số việc (bước 4), tin (bước 8), chọn giữ nguồn / tổ hợp về cá nhân hay xóa cùng nhóm (bước 6). */
import type { Team } from '@qlcv/shared';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import styles from './TeamDialog.module.css';

/**
 * Hộp hỏi xóa nhóm.
 * @param team       nhóm cần xóa; null = đang đóng
 * @param onClose    gọi khi đóng
 * @param onConfirm  gọi khi bấm Xóa nhóm
 * @returns          hộp thoại
 */
export function DeleteTeamDialog({ team, onClose, onConfirm }: { team: Team | null; onClose: () => void; onConfirm: (team: Team) => void }) {
  return (
    <Modal open={team !== null} onClose={onClose} title={`Xóa nhóm ${team?.name ?? ''}`}>
      <p className={styles.note}>Xóa theo nhóm: vai trò, thành viên ({team?.memberCount ?? 0} người).</p>
      <div className={styles.actions}>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="danger" onClick={() => team && onConfirm(team)}>
          Xóa nhóm
        </Button>
      </div>
    </Modal>
  );
}
