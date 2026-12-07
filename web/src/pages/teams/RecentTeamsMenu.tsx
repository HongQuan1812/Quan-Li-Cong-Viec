/* Danh sách nhóm tìm kiếm gần đây, xổ xuống ngay dưới ô tìm nhóm khi bấm vào ô mà chưa gõ gì.
   Bấm một nhóm: nhóm mình đang ở thì mở trang nhóm; nhóm khác thì điền "Tên #mã" vào ô tìm để hiện thẻ nhóm. Nút × bỏ nhóm khỏi danh sách. */
import type { RecentTeam } from '../../features/teams/recentTeams';
import { TeamTag } from './TeamTag';
import styles from './TeamsPage.module.css';

/**
 * Danh sách xổ xuống.
 * @param teams     các nhóm, mới nhất trước
 * @param onOpen    bấm một nhóm
 * @param onRemove  bấm × của một nhóm
 * @returns         khung danh sách (đặt trong khung bọc ô tìm, position: relative)
 */
export function RecentTeamsMenu({ teams, onOpen, onRemove }: { teams: readonly RecentTeam[]; onOpen: (team: RecentTeam) => void; onRemove: (teamId: string) => void }) {
  return (
    // Nhấn chuột trong khung không làm ô tìm mất con trỏ (mất con trỏ là khung đóng trước khi kịp bấm)
    <div className={styles.recent} onMouseDown={(event) => event.preventDefault()}>
      <div className={styles.recentTitle}>Tìm kiếm gần đây</div>
      <ul>
        {teams.map((team) => (
          <li key={team.id} className={styles.recentItem}>
            <button type="button" className={styles.recentOpen} onClick={() => onOpen(team)}>
              {team.name}
              <TeamTag tag={team.tag} />
            </button>
            <button type="button" className={styles.recentRemove} aria-label={`Bỏ ${team.name} khỏi tìm kiếm gần đây`} title="Bỏ khỏi danh sách" onClick={() => onRemove(team.id)}>
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
