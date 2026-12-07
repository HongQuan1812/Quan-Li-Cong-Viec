/* Trang Nhóm của tôi (#/nhom, theo teams-list.js của bản mẫu, docs 08):
   hàng đầu trang ô tìm nhóm (dài hết trang) + nút Tạo nhóm; các nhóm của bạn; nhóm công khai khác (chỉ hiện khi tìm).
   Ô tìm (từ 2 kí tự) lọc cả nhóm của bạn (kể cả riêng tư) lẫn nhóm công khai bạn chưa ở; nhóm riêng tư chỉ thành viên tìm thấy.
   Gõ tên, "#mã" hoặc cả hai "Phòng Đào tạo #2611" (nhiều nhóm trùng mã khác tên, hoặc trùng tên khác mã).
   Bước 3b thêm: Lời mời (Nhận lời · Từ chối), Đang chờ duyệt (Hủy yêu cầu), nút Tham gia trên kết quả tìm.
   Bước 4 thêm số việc chưa xong, việc của bạn trên thẻ nhóm. */
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { TEAM_SEARCH_MIN_LENGTH, TEAM_VISIBILITY_LABEL, teamMatchesSearch, type PublicTeam, type Team } from '@qlcv/shared';
import { useMyTeams, useSearchPublicTeams } from '../../api/teams';
import { PAGE_ICON } from '../../app/pageIcons';
import { teamPagePath } from '../../app/paths';
import { Button } from '../../components/Button';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { PageHead } from '../../components/PageHead';
import { SearchField } from '../../components/table/SearchField';
import { TeamDialog } from '../../features/teams/TeamDialog';
import { useTeamActions } from '../../features/teams/useTeamActions';
import { formatDate } from '../../lib/format';
import pageStyles from '../../styles/page.module.css';
import { TeamTag } from './TeamTag';
import styles from './TeamsPage.module.css';

/**
 * Trang Nhóm của tôi.
 * @returns  đầu trang, ô tìm, kết quả tìm, các nhóm của bạn, hộp Tạo nhóm
 */
export function TeamsPage() {
  const myTeamsQuery = useMyTeams();
  const [typed, setTyped] = useState('');
  const searchQuery = useSearchPublicTeams(typed);
  const [creating, setCreating] = useState(false);
  const { scheduleCreate } = useTeamActions();
  const searching = typed.trim().length >= TEAM_SEARCH_MIN_LENGTH;
  const myTeamsError = loadErrorMessage(myTeamsQuery);
  const searchError = loadErrorMessage(searchQuery);
  const publicFound = searchQuery.data ?? [];

  // Nhóm của bạn: đang tìm thì chỉ những nhóm khớp
  const myTeams = myTeamsQuery.data ?? [];
  const shownMyTeams = searching ? myTeams.filter((team) => teamMatchesSearch(team, typed)) : myTeams;

  return (
    <div className={pageStyles.page}>
      <PageHead title="Nhóm của tôi" lead="Các nhóm bạn đang ở và lời mời." />

      {/* Ô tìm nhóm, nút Tạo nhóm */}
      <div className={styles.searchBar}>
        <SearchField
          value={typed}
          onValueChange={setTyped}
          placeholder="Tìm nhóm theo tên, #mã, hoặc tên #mã"
          aria-label="Tìm nhóm"
          autoComplete="off"
        />
        <Button variant="primary" onClick={() => setCreating(true)}>
          + Tạo nhóm
        </Button>
      </div>

      {/* Nhóm của bạn (đang tìm thì chỉ nhóm khớp) */}
      {myTeamsError ? (
        <LoadError message={myTeamsError} />
      ) : !myTeamsQuery.data ? (
        <p className={styles.empty}>Đang tải các nhóm…</p>
      ) : shownMyTeams.length ? (
        <TeamSection title="Nhóm của bạn" count={shownMyTeams.length}>
          {shownMyTeams.map((team) => (
            <MyTeamCard key={team.id} team={team} />
          ))}
        </TeamSection>
      ) : (
        !searching && <p className={styles.empty}>Bạn chưa ở nhóm nào.</p>
      )}

      {/* Nhóm công khai bạn chưa ở: chỉ hiện khi tìm */}
      {searching &&
        (searchError ? (
          <LoadError message={searchError} />
        ) : publicFound.length ? (
          <TeamSection title="Nhóm công khai" count={publicFound.length}>
            {publicFound.map((team) => (
              <PublicTeamCard key={team.id} team={team} />
            ))}
          </TeamSection>
        ) : (
          searchQuery.isSuccess && shownMyTeams.length === 0 && <p className={styles.empty}>Không có nhóm nào khớp tìm kiếm.</p>
        ))}

      <TeamDialog
        open={creating}
        team={null}
        onClose={() => setCreating(false)}
        onSubmit={(teamInput) => {
          setCreating(false);
          scheduleCreate(teamInput);
        }}
      />
    </div>
  );
}

/**
 * Một mục của trang: tiêu đề nhỏ chữ hoa kèm số, lưới thẻ.
 * @param title     vd "Nhóm của bạn"
 * @param count     số thẻ
 * @param children  các thẻ
 * @returns         <section>
 */
function TeamSection({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>
        {title}
        <span className={styles.count}>{count}</span>
      </h2>
      <div className={styles.grid}>{children}</div>
    </section>
  );
}

/**
 * Phần đầu thẻ nhóm: biểu tượng, tên#mã, các nhãn.
 * @param team   nhóm
 * @param chips  các nhãn bên dưới tên
 * @returns      khối đầu thẻ
 */
function CardHead({ team, chips }: { team: PublicTeam; chips: ReactNode }) {
  return (
    <div className={styles.cardHead}>
      <span className={styles.icon}>{PAGE_ICON.myTeams}</span>
      <strong className={styles.cardTitle}>
        {team.name}
        <TeamTag tag={team.tag} />
      </strong>
      <div className={styles.chips}>{chips}</div>
    </div>
  );
}

/**
 * Thẻ một nhóm mình đang ở: bấm để mở trang nhóm.
 * @param team  nhóm
 * @returns     liên kết dạng thẻ
 */
function MyTeamCard({ team }: { team: Team }) {
  return (
    <Link to={teamPagePath(team.id)} className={`${styles.card} ${styles.link}`}>
      <CardHead team={team} chips={<span className={styles.chip}>{team.myRole.name}</span>} />
      <span className={styles.description}>{team.memberCount} thành viên</span>
      <div className={styles.foot}>
        <span>Tạo bởi {team.createdBy.name}</span>
        <span>{formatDate(team.createdAt)}</span>
      </div>
    </Link>
  );
}

/**
 * Thẻ một nhóm công khai mình chưa ở (kết quả tìm). Nút Tham gia làm ở bước 3b.
 * @param team  nhóm
 * @returns     thẻ
 */
function PublicTeamCard({ team }: { team: PublicTeam }) {
  return (
    <div className={styles.card}>
      <CardHead
        team={team}
        chips={
          <>
            <span className={styles.chip}>{TEAM_VISIBILITY_LABEL[team.visibility]}</span>
            <span className={styles.chip}>{team.approveIn ? 'Duyệt khi vào' : 'Vào tự do'}</span>
          </>
        }
      />
      <span className={styles.description}>
        {team.memberCount} thành viên · tạo bởi {team.createdBy.name}
      </span>
      <div className={styles.foot}>
        <span>{formatDate(team.createdAt)}</span>
      </div>
    </div>
  );
}
