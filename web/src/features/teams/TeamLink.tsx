/* Tên nhóm bấm được (docs 09, Bấm tên để sang trang của nó): sang trang nhóm khi mình ở nhóm đó;
   nhóm cá nhân, nhóm mình không ở (vd nhóm sở hữu nguồn được chia sẻ cho mình): chữ thường.
   Kiểu chữ như tên nhóm ở mục Nhóm của trang Tôi. */
import { Link } from 'react-router';
import { useMyTeams } from '../../api/teams';
import { teamPagePath } from '../../app/paths';
import styles from './TeamLink.module.css';

/**
 * Tên nhóm.
 * @param team  nhóm: id, tên, nhóm cá nhân không (nhóm của tôi: không có)
 * @returns     liên kết sang trang nhóm, hoặc tên nhóm
 */
export function TeamLink({ team }: { team: { id: string; name: string; personal?: boolean } }) {
  const isMine = useMyTeams().data?.some((myTeam) => myTeam.id === team.id) ?? false;
  if (team.personal || !isMine) return <>{team.name}</>;
  return (
    <Link to={teamPagePath(team.id)} className={styles.name}>
      {team.name}
    </Link>
  );
}

/**
 * Danh sách tên nhóm, cách nhau bằng dấu phẩy.
 * @param teams  các nhóm
 * @returns      các TeamLink
 */
export function TeamLinkList({ teams }: { teams: readonly { id: string; name: string; personal?: boolean }[] }) {
  return teams.map((team, index) => (
    <span key={team.id}>
      {index > 0 && ', '}
      <TeamLink team={team} />
    </span>
  ));
}
