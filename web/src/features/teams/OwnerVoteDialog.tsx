/* Hộp Bầu chủ nhóm (docs 08): chủ nhóm bị xóa tài khoản, mình chưa bầu thì hộp chặn trang nhóm (như hộp "Nhóm cần thông tin của bạn").
   Tìm thành viên theo tên · chọn một thành viên (bầu cho mình được; người đã chọn bị lọc khỏi danh sách vẫn giữ lựa chọn) · Bầu: lưu ngay, không hoàn tác. Không hiện ai được bao nhiêu phiếu. Để sau / đóng hộp: ra khỏi trang nhóm. */
import { useState } from 'react';
import { normalizeText, TEAM_MESSAGES, type Team } from '@qlcv/shared';
import { useVoteOwner } from '../../api/teams';
import { Button } from '../../components/Button';
import { ChoiceEmpty, ChoiceList, ChoiceOption } from '../../components/ChoiceList';
import { Modal } from '../../components/Modal';
import { PickSearch } from '../../components/PickSearch';
import { useToast } from '../../components/Toast';
import { formatDateTime } from '../../lib/format';
import styles from './TeamDialog.module.css';

/**
 * Hộp bầu chủ nhóm.
 * @param team     nhóm đang bầu, mình chưa bầu; null = đóng
 * @param myId     id của mình (nhãn "Bạn")
 * @param onClose  Để sau / đóng hộp
 * @returns        hộp thoại
 */
export function OwnerVoteDialog({ team, myId, onClose }: { team: Team | null; myId: string; onClose: () => void }) {
  const vote = team?.ownerVote;
  return (
    <Modal open={!!vote} onClose={onClose} title={TEAM_MESSAGES.voteTitle}>
      {team && vote && <OwnerVoteBody key={team.id} team={team} vote={vote} myId={myId} onClose={onClose} />}
    </Modal>
  );
}

/**
 * Nội dung hộp: giới thiệu, số người đã bầu, ô tìm, danh sách thành viên, nút.
 * @param props  như OwnerVoteDialog, đã có nhóm và cuộc bầu
 * @returns      form
 */
function OwnerVoteBody({ team, vote, myId, onClose }: { team: Team; vote: NonNullable<Team['ownerVote']>; myId: string; onClose: () => void }) {
  const toast = useToast();
  const voteOwner = useVoteOwner();
  const [candidateId, setCandidateId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const candidate = vote.candidates.find((person) => person.id === candidateId);
  const words = normalizeText(query.trim());
  const shown = vote.candidates.filter((person) => normalizeText(person.name).includes(words));

  /** Bầu: lưu ngay; xong thì báo (hộp đóng khi nhóm tải lại), lỗi thì báo đỏ. */
  async function submit() {
    if (!candidate) return;
    try {
      await voteOwner.mutateAsync({ teamId: team.id, userId: candidate.id });
      toast(TEAM_MESSAGES.voted(candidate.name), 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : TEAM_MESSAGES.voteClosed, 'error');
    }
  }

  return (
    <div className={styles.form}>
      <p className={styles.note}>
        {TEAM_MESSAGES.voteIntro(formatDateTime(vote.endsAt))} {TEAM_MESSAGES.voteProgress(vote.votedCount, vote.candidates.length)}.
      </p>
      <ChoiceList
        label={`Thành viên của ${team.name}`}
        scroll
        before={<PickSearch value={query} onChange={setQuery} label="Tìm thành viên" placeholder="Tìm thành viên theo tên…" />}
      >
        {shown.map((person) => (
          <ChoiceOption
            key={person.id}
            type="radio"
            name="ownerVote"
            checked={candidateId === person.id}
            onChange={() => setCandidateId(person.id)}
            title={person.id === myId ? `${person.name} (Bạn)` : person.name}
            description={person.roleName}
          />
        ))}
        {!shown.length && <ChoiceEmpty>Không có thành viên nào khớp.</ChoiceEmpty>}
      </ChoiceList>
      <div className={styles.actions}>
        <Button onClick={onClose}>Để sau</Button>
        <Button variant="primary" disabled={!candidate || voteOwner.isPending} onClick={() => void submit()}>
          Bầu
        </Button>
      </div>
    </div>
  );
}
