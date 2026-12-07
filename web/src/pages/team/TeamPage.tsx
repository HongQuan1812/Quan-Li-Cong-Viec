/* Trang của một nhóm (#/nhom/<id>, theo team-page.js của bản mẫu, docs 08):
   ‹ Quay lại Nhóm của tôi · đầu trang (nhãn Nhóm, tên #mã, nút Thông tin nhóm · Sửa · Xóa) · hàng thẻ · nội dung thẻ + khung Thông tin nhóm.
   Thẻ hiện theo quyền: Tin tức · Phân công · Lịch · Thành viên (xem / mời / duyệt được) · Kho nguồn (một trong ba quyền nguồn) · Thiết lập.
   Nội dung từng thẻ làm ở bước ghi trong TEAM_TAB_STEP; bước 3b thêm nút Rời nhóm, bước 4 thêm Việc chưa xong ở mục Số liệu. */
import { useState, type ReactNode } from 'react';
import { Navigate, Outlet, useNavigate, useOutletContext, useParams } from 'react-router';
import {
  TEAM_VISIBILITY_LABEL,
  canDeleteTeam,
  canManageTeam,
  canMembersTab,
  canSources,
  hasNews,
  joinModeText,
  teamAccessOf,
  type Team,
  type TeamAccess,
} from '@qlcv/shared';
import { useTeam } from '../../api/teams';
import { PAGE_ICON } from '../../app/pageIcons';
import { PAGE_LABEL, PAGE_PATH, TEAM_TABS, teamPagePath, type TeamTab } from '../../app/paths';
import { BackButton } from '../../components/BackButton';
import { Button } from '../../components/Button';
import { DetailHead } from '../../components/DetailHead';
import { InfoPanel, InfoPanelColumns, InfoPanelToggle, InfoSection, PanelSection, useInfoPanel } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { TabBar } from '../../components/TabBar';
import { Timeline } from '../../components/Timeline';
import { useAuth } from '../../features/auth/useAuth';
import { DeleteTeamDialog } from '../../features/teams/DeleteTeamDialog';
import { TeamDialog } from '../../features/teams/TeamDialog';
import { teamUndoKey, useTeamActions } from '../../features/teams/useTeamActions';
import { useUndoable } from '../../features/undo/UndoProvider';
import { FLASH_CLASS, useFlashing } from '../../lib/flash';
import pageStyles from '../../styles/page.module.css';
import { TeamTag } from '../teams/TeamTag';
import styles from './TeamPage.module.css';

/** Tên khung bên phải, cũng là chữ trên nút mở khung. */
const SIDE_PANEL_TITLE = 'Thông tin nhóm';

/** Khóa nhớ ẩn khung, nhớ thu gọn từng mục (dùng chung mọi nhóm). */
const SIDE_PANEL_STORAGE_KEY = 'teamPanel.hidden';
const SECTION_STORAGE_KEY = { general: 'teamPanel.general.collapsed', stats: 'teamPanel.stats.collapsed', history: 'teamPanel.history.collapsed' };

/** Tên thẻ. */
const TAB_LABEL: Record<TeamTab, string> = {
  news: 'Tin tức',
  tasks: 'Phân công',
  calendar: 'Lịch',
  members: 'Thành viên',
  sources: 'Kho nguồn',
  settings: 'Thiết lập',
};

/** Bước trong plan.md làm nội dung từng thẻ. */
const TEAM_TAB_STEP: Record<TeamTab, string> = { news: '8', tasks: '4', calendar: '5', members: '3c', sources: '6', settings: '3d' };

/** Thẻ nào hiện với quyền của mình. */
const TAB_VISIBLE: Record<TeamTab, (access: TeamAccess) => boolean> = {
  news: hasNews,
  tasks: () => true,
  calendar: () => true,
  members: canMembersTab,
  sources: canSources,
  settings: () => true,
};

/** Dữ liệu trang nhóm chuyền xuống nội dung thẻ. */
interface TeamOutletContext {
  team: Team;
  access: TeamAccess;
}

/* Hộp đang mở: sửa nhóm · hỏi xóa nhóm */
type OpenDialog = 'edit' | 'delete' | null;

/**
 * Trang nhóm: tải nhóm, vẽ khung trang; nội dung thẻ do router đặt vào Outlet.
 * @returns  trang nhóm, hoặc báo lỗi (không ở nhóm, nhóm không có)
 */
export function TeamPage() {
  const { teamId = '' } = useParams();
  const navigate = useNavigate();
  const teamQuery = useTeam(teamId);
  const loadError = loadErrorMessage(teamQuery);
  const backToTeams = <BackButton label={PAGE_LABEL.myTeams} onClick={() => navigate(PAGE_PATH.myTeams)} />;

  if (!teamQuery.data) {
    return (
      <div className={pageStyles.page}>
        {backToTeams}
        {loadError ? <LoadError message={loadError} /> : <p className={styles.muted}>Đang tải nhóm…</p>}
      </div>
    );
  }
  return <TeamLoaded team={teamQuery.data} backButton={backToTeams} />;
}

/**
 * Trang nhóm khi đã tải xong.
 * @param team        nhóm
 * @param backButton  nút ‹ Quay lại Nhóm của tôi
 * @returns           khung trang
 */
function TeamLoaded({ team, backButton }: { team: Team; backButton: ReactNode }) {
  const { user } = useAuth();
  const access = teamAccessOf(team, user.id);
  const sidePanel = useInfoPanel(SIDE_PANEL_STORAGE_KEY);
  const undoable = useUndoable();
  const { scheduleUpdate, scheduleDelete } = useTeamActions();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const flashing = useFlashing(teamUndoKey(team.id));
  const pending = undoable.isPending(teamUndoKey(team.id));

  // Hàng thẻ theo quyền
  const tabs = TEAM_TABS.filter((tab) => TAB_VISIBLE[tab](access)).map((tab) => ({ key: tab, label: TAB_LABEL[tab], to: teamPagePath(team.id, tab) }));

  // Nút ở đầu trang: Thông tin nhóm (khi khung ẩn) · Sửa (Quản lí nhóm) · Xóa (chủ nhóm)
  const actions = (
    <>
      <InfoPanelToggle panel={sidePanel} label={SIDE_PANEL_TITLE} />
      {canManageTeam(access) && (
        <Button onClick={() => setDialog('edit')} disabled={pending}>
          Sửa
        </Button>
      )}
      {canDeleteTeam(access) && (
        <Button variant="danger" onClick={() => setDialog('delete')} disabled={pending}>
          Xóa
        </Button>
      )}
    </>
  );

  return (
    <div className={pageStyles.page}>
      {backButton}
      <div className={`${styles.headWrap} ${pending ? styles.pending : ''} ${flashing ? FLASH_CLASS : ''}`}>
        <DetailHead
          kind="team"
          icon={PAGE_ICON.myTeams}
          label="Nhóm"
          title={team.name}
          afterTitle={<TeamTag tag={team.tag} />}
          actions={actions}
          below={<TabBar label="Trang của nhóm" items={tabs} />}
        />
      </div>

      <InfoPanelColumns panel={sidePanel}>
        <div className={styles.main}>
          <Outlet context={{ team, access } satisfies TeamOutletContext} />
        </div>

        <InfoPanel panel={sidePanel} title={SIDE_PANEL_TITLE}>
          <InfoSection
            title="Thông tin chung"
            storageKey={SECTION_STORAGE_KEY.general}
            rows={[
              ['Chủ nhóm', team.owner.name],
              ['Hiển thị', TEAM_VISIBILITY_LABEL[team.visibility]],
              ['Duyệt vào, ra', joinModeText(team)],
            ]}
          />
          <InfoSection
            title="Số liệu"
            storageKey={SECTION_STORAGE_KEY.stats}
            rows={[
              ['Thành viên', String(team.memberCount)],
              ['Vai trò', String(team.roleCount)],
            ]}
          />
          <PanelSection title="Lịch sử" count={1} storageKey={SECTION_STORAGE_KEY.history}>
            <Timeline events={[{ what: 'Tạo nhóm', who: team.createdBy.name, at: team.createdAt }]} />
          </PanelSection>
        </InfoPanel>
      </InfoPanelColumns>

      <TeamDialog
        open={dialog === 'edit'}
        team={team}
        onClose={() => setDialog(null)}
        onSubmit={(teamInput) => {
          setDialog(null);
          scheduleUpdate(team, teamInput);
        }}
      />
      <DeleteTeamDialog
        team={dialog === 'delete' ? team : null}
        onClose={() => setDialog(null)}
        onConfirm={(teamToDelete) => {
          setDialog(null);
          scheduleDelete(teamToDelete);
        }}
      />
    </div>
  );
}

/**
 * Nội dung tạm của một thẻ (chưa làm). Thẻ không có quyền xem (mở thẳng đường dẫn) thì về Phân công.
 * @param tab  thẻ
 * @returns    khung báo thẻ làm ở bước nào
 */
export function TeamTabPlaceholder({ tab }: { tab: TeamTab }) {
  const { team, access } = useOutletContext<TeamOutletContext>();
  if (!TAB_VISIBLE[tab](access)) return <Navigate to={teamPagePath(team.id)} replace />;
  return (
    <section className={pageStyles.card}>
      <p>
        Thẻ {TAB_LABEL[tab]} sẽ làm ở bước {TEAM_TAB_STEP[tab]}.
      </p>
    </section>
  );
}
