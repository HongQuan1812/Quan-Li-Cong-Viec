/* Mục Nhóm ở khung Tóm tắt của trang Tôi (docs 08): các nhóm mình đang ở (không có nhóm cá nhân), mỗi nhóm một mục
   (tên nhóm bấm để mở trang nhóm, vai trò của mình), các mục cách nhau bằng đường kẻ ngang, không viền khung.
   Bước 3e thêm vào mỗi mục thông tin đã cung cấp cho nhóm (Đủ / Thiếu) và nút Xem / đổi · Điền ngay. */
import { Link } from 'react-router';
import { useMyTeams } from '../../api/teams';
import { teamPagePath } from '../../app/paths';
import { PanelSection } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import styles from './MyTeamsSection.module.css';

/** Khóa nhớ thu gọn mục. */
const STORAGE_KEY = 'mePanel.teams.collapsed';

/**
 * Mục Nhóm.
 * @returns  mục thu gọn được, có số nhóm trên hàng tiêu đề
 */
export function MyTeamsSection() {
  const myTeamsQuery = useMyTeams();
  const loadError = loadErrorMessage(myTeamsQuery);
  const teams = myTeamsQuery.data ?? [];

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
            <li key={team.id} className={styles.item}>
              <Link to={teamPagePath(team.id)} className={styles.name}>
                {team.name}
              </Link>
              <span className={styles.role}>{team.myRole.name}</span>
            </li>
          ))}
        </ul>
      )}
    </PanelSection>
  );
}
