/* Hộp hỏi lại khi xóa nhóm (openDeleteTeam của bản mẫu; docs 06, mục Xóa): kể những gì xóa theo (mọi việc, kể cả chưa xong, lịch, vai trò, thành viên);
   nhóm có nguồn, tổ hợp thì chọn Chuyển về cá nhân (mặc định) hoặc Xóa cùng nhóm. Bấm Xóa nhóm thì chờ 10 giây hoàn tác.
   Bước sau thêm: tin tức (bước 8). */
import { useState } from 'react';
import type { Team, TeamDeleteInfo, TeamDeleteSources } from '@qlcv/shared';
import { useTeamDeleteInfo } from '../../api/teams';
import { Button } from '../../components/Button';
import { ChoiceList, ChoiceOption } from '../../components/ChoiceList';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { Modal } from '../../components/Modal';
import styles from './TeamDialog.module.css';

/**
 * Câu kể những gì xóa theo nhóm.
 * @param info  số liệu của nhóm
 * @returns     vd "Xóa theo nhóm: 5 việc (2 chưa xong), cả lịch, vai trò, thành viên."
 */
function deletedWithText({ taskCount, openTaskCount }: TeamDeleteInfo): string {
  const open = openTaskCount === taskCount ? ' chưa xong' : openTaskCount ? ` (${openTaskCount} chưa xong)` : '';
  return `Xóa theo nhóm: ${taskCount ? `${taskCount} việc${open}, cả lịch, ` : ''}vai trò, thành viên.`;
}

/**
 * Hộp hỏi xóa nhóm.
 * @param team       nhóm cần xóa; null = đang đóng
 * @param onClose    gọi khi đóng
 * @param onConfirm  gọi khi bấm Xóa nhóm, kèm cách xử lí nguồn, tổ hợp
 * @returns          hộp thoại
 */
export function DeleteTeamDialog({ team, onClose, onConfirm }: { team: Team | null; onClose: () => void; onConfirm: (team: Team, sources: TeamDeleteSources) => void }) {
  return (
    <Modal open={team !== null} onClose={onClose} title={`Xóa nhóm ${team?.name ?? ''}`}>
      {team && <DeleteTeamBody key={team.id} team={team} onClose={onClose} onConfirm={onConfirm} />}
    </Modal>
  );
}

/**
 * Nội dung hộp: tải số liệu, chọn cách xử lí nguồn, tổ hợp (mỗi lần mở chọn lại từ Chuyển về cá nhân).
 * @param props  như DeleteTeamDialog, team đã có
 * @returns      câu kể, lựa chọn, nút
 */
function DeleteTeamBody({ team, onClose, onConfirm }: { team: Team; onClose: () => void; onConfirm: (team: Team, sources: TeamDeleteSources) => void }) {
  const infoQuery = useTeamDeleteInfo(team.id, true);
  const [sources, setSources] = useState<TeamDeleteSources>('personal');
  const info = infoQuery.data;
  const loadError = loadErrorMessage(infoQuery);
  const what = info ? [info.sourceCount ? `${info.sourceCount} nguồn` : '', info.groupCount ? `${info.groupCount} tổ hợp` : ''].filter(Boolean).join(', ') : '';

  return (
    <div className={styles.form}>
      {loadError ? <LoadError message={loadError} /> : <p className={styles.note}>{info ? deletedWithText(info) : 'Đang tải…'}</p>}
      {info && what && (
        <ChoiceList label={`Nguồn, tổ hợp của nhóm (${what})`}>
          <ChoiceOption
            type="radio"
            name="deleteTeamSources"
            checked={sources === 'personal'}
            onChange={() => setSources('personal')}
            title="Chuyển về cá nhân"
            description="Về mục Cá nhân của người tạo."
          />
          <ChoiceOption
            type="radio"
            name="deleteTeamSources"
            checked={sources === 'delete'}
            onChange={() => setSources('delete')}
            title="Xóa cùng nhóm"
            description={info.keptCount ? `${info.keptCount} nguồn, tổ hợp đang được việc ở nhóm khác dùng vẫn chuyển về cá nhân.` : 'Xóa hẳn.'}
          />
        </ChoiceList>
      )}
      <div className={styles.actions}>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="danger" disabled={!info} onClick={() => onConfirm(team, sources)}>
          Xóa nhóm
        </Button>
      </div>
    </div>
  );
}
