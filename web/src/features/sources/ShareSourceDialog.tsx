/* Hộp Chia sẻ cho nhóm khác (openShareForm của bản mẫu, docs 06 mục Chia sẻ) của nguồn, tổ hợp: tên, tích các nhóm (nhóm mình ở và nhóm công khai, trừ nhóm sở hữu), Lưu.
   Nhóm riêng tư mình không ở đã được chia sẻ không hiện; máy chủ giữ khi lưu. Bấm Lưu: đóng hộp, chờ 10 giây hoàn tác rồi gửi. */
import { useState, type FormEvent } from 'react';
import { useSourceShareTeams } from '../../api/sources';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import formStyles from '../tasks/TaskFormDialog.module.css';
import { ShareTeamChoices } from './ShareTeamChoices';
import { Form } from '../../components/Form';

/** Nguồn / tổ hợp đang chia sẻ: tên, nhóm sở hữu, các nhóm đang được chia sẻ. */
interface ShareTarget {
  title: string;
  team: { id: string };
  shared: { id: string }[];
}

interface ShareSourceDialogProps {
  /** nguồn / tổ hợp đang chia sẻ; đóng: null */
  item: ShareTarget | null;
  onClose: () => void;
  /** bấm Lưu: các nhóm tích */
  onSubmit: (teamIds: string[]) => void;
}

/**
 * Hộp Chia sẻ cho nhóm khác.
 * @param props  xem ShareSourceDialogProps
 * @returns      hộp thoại
 */
export function ShareSourceDialog({ item, onClose, onSubmit }: ShareSourceDialogProps) {
  return (
    <Modal open={!!item} onClose={onClose} title="Chia sẻ cho nhóm khác">
      {item && <ShareSourceForm item={item} onClose={onClose} onSubmit={onSubmit} />}
    </Modal>
  );
}

/**
 * Form trong hộp.
 * @param props  xem ShareSourceDialogProps (nguồn / tổ hợp đang mở)
 * @returns      form
 */
function ShareSourceForm({ item, onClose, onSubmit }: ShareSourceDialogProps & { item: ShareTarget }) {
  const teamsQuery = useSourceShareTeams(true);
  const teams = (teamsQuery.data ?? []).filter((team) => team.id !== item.team.id);
  const [checked, setChecked] = useState(() => item.shared.map((team) => team.id));

  /**
   * Bấm Lưu: đóng hộp, trang hẹn gửi sau 10 giây.
   * @param event  sự kiện gửi form
   */
  function submit(event: FormEvent) {
    event.preventDefault();
    onClose();
    onSubmit(checked);
  }

  return (
    <Form className={formStyles.form} onSubmit={submit}>
      <b>{item.title}</b>
      {teamsQuery.isPending ? <p>Đang tải các nhóm…</p> : teams.length ? <ShareTeamChoices label="Nhóm được chia sẻ" teams={teams} checked={checked} onChange={setChecked} /> : <p>Chưa có nhóm nào khác.</p>}
      <div className={formStyles.actions}>
        <Button variant="ghost" onClick={onClose}>
          Hủy
        </Button>
        <Button variant="primary" type="submit" disabled={teamsQuery.isPending}>
          Lưu
        </Button>
      </div>
    </Form>
  );
}
