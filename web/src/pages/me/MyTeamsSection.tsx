/* Mục Nhóm ở khung Tóm tắt của trang Tôi (docs 08): các nhóm mình đang ở (không có nhóm cá nhân), mỗi nhóm một mục,
   các mục cách nhau bằng đường kẻ ngang, không viền khung. Mỗi mục: tên nhóm (bấm để mở trang nhóm) + nút Xem / đổi · Điền ngay,
   vai trò của mình, thông tin đã cung cấp cho nhóm: chấm xanh "Đủ N trường bắt buộc" / chấm đỏ "Thiếu <tên các trường>",
   "Chưa điền N trường không bắt buộc" (chỉ khi có); nhóm không có trường nào: "Nhóm không yêu cầu thông tin", không có nút. */
import { useState } from 'react';
import { Link } from 'react-router';
import { missingRequiredInfoFields, type Team } from '@qlcv/shared';
import { useMyTeams } from '../../api/teams';
import { teamPagePath } from '../../app/paths';
import { PanelSection } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { MyInfoDialog } from '../../features/teams/MyInfoDialog';
import styles from './MyTeamsSection.module.css';

/** Khóa nhớ thu gọn mục. */
const STORAGE_KEY = 'mePanel.teams.collapsed';

/**
 * Mục Nhóm.
 * @returns  mục thu gọn được, có số nhóm trên hàng tiêu đề; hộp điền thông tin cho một nhóm
 */
export function MyTeamsSection() {
  const myTeamsQuery = useMyTeams();
  const loadError = loadErrorMessage(myTeamsQuery);
  const teams = myTeamsQuery.data ?? [];
  const [filling, setFilling] = useState<Team | null>(null);

  return (
    <PanelSection title="Nhóm" count={myTeamsQuery.data ? teams.length : undefined} storageKey={STORAGE_KEY}>
      {loadError ? (
        <LoadError message={loadError} compact />
      ) : !myTeamsQuery.data ? (
        <p className={styles.muted}>Đang tải…</p>
      ) : teams.length === 0 ? (
        <p className={styles.muted}>Bạn chưa ở nhóm nào.</p>
      ) : (
        <ul className={styles.list}>
          {teams.map((team) => (
            <TeamItem key={team.id} team={team} onFill={() => setFilling(team)} />
          ))}
        </ul>
      )}
      <MyInfoDialog team={filling} purpose={{ kind: 'fill' }} onClose={() => setFilling(null)} onSaved={() => setFilling(null)} />
    </PanelSection>
  );
}

/**
 * Một nhóm: tên + nút, vai trò, thông tin đã cung cấp.
 * @param team    nhóm
 * @param onFill  bấm Xem / đổi · Điền ngay
 * @returns       <li>
 */
function TeamItem({ team, onFill }: { team: Team; onFill: () => void }) {
  const required = team.infoFields.filter((field) => field.required);
  const missing = missingRequiredInfoFields(team.infoFields, team.myAnsweredFieldIds);
  const optionalLeft = team.infoFields.filter((field) => !field.required && !team.myAnsweredFieldIds.includes(field.id)).length;

  return (
    <li className={styles.item}>
      <div className={styles.head}>
        <Link to={teamPagePath(team.id)} className={styles.name}>
          {team.name}
        </Link>
        {team.infoFields.length > 0 && (
          <button type="button" className={styles.linkButton} onClick={onFill}>
            {missing.length ? 'Điền ngay' : 'Xem / đổi'}
          </button>
        )}
      </div>
      <span className={styles.role}>{team.myRole.name}</span>
      {team.infoFields.length === 0 ? (
        <span className={styles.role}>Nhóm không yêu cầu thông tin</span>
      ) : missing.length ? (
        <span className={`${styles.state} ${styles.missing}`}>Thiếu {missing.map((field) => field.label).join(', ')}</span>
      ) : (
        <span className={styles.state}>{required.length ? `Đủ ${required.length} trường bắt buộc` : 'Không có trường bắt buộc'}</span>
      )}
      {optionalLeft > 0 && <span className={styles.optional}>Chưa điền {optionalLeft} trường không bắt buộc</span>}
    </li>
  );
}
