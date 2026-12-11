/* Trang Nhóm của tôi (#/nhom, theo teams-list.js của bản mẫu, docs 08):
   hàng đầu trang ô tìm nhóm (dài hết trang) + nút Tạo nhóm; lời mời; các nhóm của bạn; đang chờ duyệt; nhóm công khai khác (chỉ hiện khi tìm).
   Ô tìm (từ 2 kí tự) lọc mọi mục trên trang: lời mời, nhóm của bạn (kể cả riêng tư), đang chờ duyệt, và tìm nhóm công khai bạn chưa ở (gõ đủ "Tên #mã"; máy chủ tìm, cuộn tới đâu tải tới đó).
   Gõ tên, "#mã" hoặc cả hai "Phòng Đào tạo #2611" (nhiều nhóm trùng mã khác tên, hoặc trùng tên khác mã).
   Bấm vào ô tìm mà chưa gõ gì: xổ xuống nhóm tìm kiếm gần đây (nhóm đã bấm vào khi đang tìm, lưu trên trình duyệt).
   Nhận lời, Tham gia, Từ chối, Hủy yêu cầu: lưu ngay (docs 09). Nhóm yêu cầu thông tin thì điền trước khi vào (useJoinFlow); bước 4 thêm số việc trên thẻ nhóm. */
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { SCROLL_PAGE_SIZE, TEAM_SEARCH_MIN_LENGTH, TEAM_VISIBILITY_LABEL, teamMatchesSearch, type PublicTeam, type Team } from '@qlcv/shared';
import { useMyMembershipRequests } from '../../api/memberships';
import { PUBLIC_TEAM_SEARCH_SOURCE, useMyTeams } from '../../api/teams';
import { PAGE_ICON } from '../../app/pageIcons';
import { teamPagePath } from '../../app/paths';
import { Button } from '../../components/Button';
import { LoadMore } from '../../components/list/LoadMore';
import { NO_LIST_CRITERIA, useScrollList } from '../../components/list/useScrollList';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { PageHead } from '../../components/PageHead';
import { SearchField } from '../../components/table/SearchField';
import { useAuth } from '../../features/auth/useAuth';
import { useRecentTeams, type RecentTeam } from '../../features/teams/recentTeams';
import { TeamDialog } from '../../features/teams/TeamDialog';
import { useJoinFlow } from '../../features/teams/useJoinFlow';
import { useMembershipActions } from '../../features/teams/useMembershipActions';
import { useTeamActions } from '../../features/teams/useTeamActions';
import { formatDate, formatDateTime } from '../../lib/format';
import pageStyles from '../../styles/page.module.css';
import { RecentTeamsMenu } from './RecentTeamsMenu';
import { TeamTag } from './TeamTag';
import styles from './TeamsPage.module.css';

/**
 * Trang Nhóm của tôi.
 * @returns  đầu trang, ô tìm, lời mời, các nhóm của bạn, đang chờ duyệt, kết quả tìm, hộp Tạo nhóm
 */
export function TeamsPage() {
  const myTeamsQuery = useMyTeams();
  const myRequestsQuery = useMyMembershipRequests();
  const [typed, setTyped] = useState('');
  const [creating, setCreating] = useState(false);
  const { scheduleCreate } = useTeamActions();
  const { withdraw, busy: withdrawing } = useMembershipActions();
  const { startJoin, joinDialog, joining } = useJoinFlow();
  const busy = withdrawing || joining;
  const { user } = useAuth();
  const navigate = useNavigate();
  const recentTeams = useRecentTeams(user.id);
  const [searchFocused, setSearchFocused] = useState(false);
  const searching = typed.trim().length >= TEAM_SEARCH_MIN_LENGTH;
  // Nhóm công khai khớp chữ gõ: máy chủ tìm, cuộn tới đâu tải tới đó; đang tìm thì giữ kết quả cũ cho khỏi nháy
  const searchList = useScrollList({
    source: PUBLIC_TEAM_SEARCH_SOURCE,
    criteria: { ...NO_LIST_CRITERIA, search: typed.trim() },
    pageSize: SCROLL_PAGE_SIZE,
    getRowId: (team) => team.id,
    enabled: searching,
  });
  const myTeamsError = loadErrorMessage(myTeamsQuery);
  const searchError = loadErrorMessage(searchList.query);
  const publicFound = searchList.rows;

  // Đang tìm thì mỗi mục chỉ còn nhóm khớp
  const matches = (team: PublicTeam) => !searching || teamMatchesSearch(team, typed);
  const shownMyTeams = (myTeamsQuery.data ?? []).filter(matches);
  const invites = (myRequestsQuery.data?.invites ?? []).filter((invite) => matches(invite.team));
  const joinRequests = (myRequestsQuery.data?.joinRequests ?? []).filter((joinRequest) => matches(joinRequest.team));
  const nothingMatches = shownMyTeams.length + invites.length + joinRequests.length + publicFound.length === 0;

  /**
   * Đang tìm mà bấm vào một nhóm (mở trang nhóm, Nhận lời, Tham gia): ghi vào tìm kiếm gần đây.
   * @param team  nhóm vừa bấm
   */
  const rememberTeam = (team: RecentTeam) => {
    if (searching) recentTeams.add(team);
  };

  /**
   * Bấm một nhóm ở tìm kiếm gần đây: nhóm mình đang ở thì mở trang nhóm, không thì điền "Tên #mã" vào ô tìm.
   * @param team  nhóm
   */
  const openRecentTeam = (team: RecentTeam) => {
    if (myTeamsQuery.data?.some((myTeam) => myTeam.id === team.id)) return navigate(teamPagePath(team.id));
    setTyped(`${team.name} #${team.tag}`);
  };

  return (
    <div className={pageStyles.page}>
      <PageHead title="Nhóm của tôi" lead="Các nhóm bạn đang ở và lời mời." />

      {/* Ô tìm nhóm, nút Tạo nhóm */}
      <div className={styles.searchBar}>
        <div className={styles.searchBox}>
          <SearchField
            value={typed}
            onValueChange={setTyped}
            placeholder="Tìm nhóm theo tên, #mã, hoặc tên #mã"
            aria-label="Tìm nhóm"
            autoComplete="off"
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            onKeyDown={(event) => event.key === 'Escape' && setSearchFocused(false)}
          />
          {searchFocused && !typed.trim() && recentTeams.teams.length > 0 && (
            <RecentTeamsMenu teams={recentTeams.teams} onOpen={openRecentTeam} onRemove={recentTeams.remove} />
          )}
        </div>
        <Button variant="primary" onClick={() => setCreating(true)}>
          + Tạo nhóm
        </Button>
      </div>

      {/* Lời mời: Từ chối · Nhận lời */}
      {invites.length > 0 && (
        <TeamSection title="Lời mời" count={invites.length}>
          {invites.map((invite) => (
            <JoinCard
              key={invite.team.id}
              team={invite.team}
              description={
                <>
                  <b>{invite.invitedBy.name}</b> mời bạn vào nhóm{joinParts(memberCountText(invite.team), invite.needsReview && 'nhận lời xong chờ duyệt')}
                </>
              }
              foot={formatDateTime(invite.at)}
              actions={
                <>
                  <Button size="sm" variant="danger" disabled={busy} onClick={() => withdraw(invite.team, 'invite')}>
                    Từ chối
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={busy}
                    onClick={() => {
                      rememberTeam(invite.team);
                      void startJoin(invite.team, invite.needsReview);
                    }}
                  >
                    Nhận lời
                  </Button>
                </>
              }
            />
          ))}
        </TeamSection>
      )}

      {/* Nhóm của bạn */}
      {myTeamsError ? (
        <LoadError message={myTeamsError} />
      ) : !myTeamsQuery.data ? (
        <p className={styles.empty}>Đang tải các nhóm…</p>
      ) : shownMyTeams.length ? (
        <TeamSection title="Nhóm của bạn" count={shownMyTeams.length}>
          {shownMyTeams.map((team) => (
            <MyTeamCard key={team.id} team={team} onOpen={() => rememberTeam(team)} />
          ))}
        </TeamSection>
      ) : (
        !searching && <p className={styles.empty}>Bạn chưa ở nhóm nào.</p>
      )}

      {/* Đã xin vào, chờ duyệt: Hủy yêu cầu */}
      {joinRequests.length > 0 && (
        <TeamSection title="Đang chờ duyệt" count={joinRequests.length}>
          {joinRequests.map((joinRequest) => (
            <JoinCard
              key={joinRequest.team.id}
              team={joinRequest.team}
              description={`Đã gửi yêu cầu tham gia nhóm${joinParts(memberCountText(joinRequest.team))}`}
              foot={formatDateTime(joinRequest.at)}
              actions={
                <Button size="sm" variant="danger" disabled={busy} onClick={() => withdraw(joinRequest.team, 'join')}>
                  Hủy yêu cầu
                </Button>
              }
            />
          ))}
        </TeamSection>
      )}

      {/* Nhóm công khai bạn chưa ở, chưa được mời, chưa xin vào: chỉ hiện khi tìm · Tham gia (vào luôn hoặc chờ duyệt) */}
      {searching &&
        (searchError ? (
          <LoadError message={searchError} />
        ) : publicFound.length ? (
          <>
            <TeamSection title="Nhóm công khai" count={searchList.total ?? publicFound.length}>
              {publicFound.map((team) => (
                <JoinCard
                  key={team.id}
                  team={team}
                  description={[memberCountText(team), `tạo bởi ${team.createdBy.name}`].filter(Boolean).join(' · ')}
                  foot={formatDate(team.createdAt)}
                  actions={
                    <Button
                      size="sm"
                      variant={team.approveIn ? 'default' : 'primary'}
                      disabled={busy}
                      onClick={() => {
                        rememberTeam(team);
                        void startJoin(team, team.approveIn);
                      }}
                    >
                      Tham gia
                    </Button>
                  }
                />
              ))}
            </TeamSection>
            <LoadMore hasMore={searchList.hasMore} loading={searchList.isLoadingMore} onLoadMore={searchList.loadMore} shownCount={publicFound.length} />
          </>
        ) : (
          searchList.total !== undefined && nothingMatches && <p className={styles.empty}>Không có nhóm nào khớp tìm kiếm.</p>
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
      {joinDialog}
    </div>
  );
}

/**
 * Số thành viên bằng chữ; nhóm riêng tư mình chưa ở thì không có (máy chủ không gửi).
 * @param team  nhóm
 * @returns     vd "14 thành viên", hoặc null
 */
const memberCountText = (team: PublicTeam) => (team.memberCount === null ? null : `${team.memberCount} thành viên`);

/**
 * Nối thêm các ý vào sau dòng mô tả, mỗi ý cách " · "; ý trống bỏ qua.
 * @param parts  các ý
 * @returns      vd " · 2 thành viên · nhận lời xong chờ duyệt", không có ý nào thì ''
 */
const joinParts = (...parts: (string | null | false)[]) => parts.filter(Boolean).map((part) => ` · ${part}`).join('');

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
 * Thẻ một nhóm mình đang ở: bấm để mở trang nhóm. Đã xin rời, chờ duyệt thì có nhãn vàng.
 * @param team    nhóm
 * @param onOpen  gọi khi bấm thẻ (ghi tìm kiếm gần đây)
 * @returns       liên kết dạng thẻ
 */
function MyTeamCard({ team, onOpen }: { team: Team; onOpen: () => void }) {
  return (
    <Link to={teamPagePath(team.id)} className={`${styles.card} ${styles.link}`} onClick={onOpen}>
      <CardHead
        team={team}
        chips={
          <>
            <span className={styles.chip}>{team.myRole.name}</span>
            {team.myLeaveRequestAt && <span className={`${styles.chip} ${styles.leaving}`}>Chờ duyệt rời</span>}
          </>
        }
      />
      <span className={styles.description}>{team.memberCount} thành viên</span>
      <div className={styles.foot}>
        <span>Tạo bởi {team.createdBy.name}</span>
        <span>{formatDate(team.createdAt)}</span>
      </div>
    </Link>
  );
}

/**
 * Thẻ một nhóm mình chưa ở (lời mời, đang chờ duyệt, nhóm công khai): tên, nhãn Công khai / Riêng tư và cách vào, dòng mô tả, nút ở chân thẻ.
 * @param team         nhóm
 * @param description  dòng mô tả
 * @param foot         chữ bên trái chân thẻ (giờ mời, giờ gửi yêu cầu, ngày tạo nhóm)
 * @param actions      các nút bên phải chân thẻ
 * @returns            thẻ
 */
function JoinCard({ team, description, foot, actions }: { team: PublicTeam; description: ReactNode; foot: string; actions: ReactNode }) {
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
      <span className={styles.description}>{description}</span>
      <div className={`${styles.foot} ${styles.joinFoot}`}>
        <span>{foot}</span>
        <span className={styles.joinActions}>{actions}</span>
      </div>
    </div>
  );
}
