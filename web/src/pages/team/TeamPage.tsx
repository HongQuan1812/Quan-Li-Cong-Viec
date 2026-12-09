/* Trang của một nhóm (#/nhom/<id>, theo team-page.js của bản mẫu, docs 08):
   ‹ Quay lại Nhóm của tôi · đầu trang (nhãn Nhóm, tên #mã, nút Thông tin nhóm · Sửa · Xóa) · hàng thẻ · nội dung thẻ + khung Thông tin nhóm.
   Thẻ hiện theo quyền: Tin tức · Phân công (xem Danh sách / Lịch) · Thành viên (xem / mời / duyệt được) · Kho nguồn (một trong ba quyền nguồn) · Thiết lập.
   Nút Rời nhóm (chủ nhóm, người quản lí cuối cùng: khóa kèm lí do); đã xin rời thì dải nhắc có Hủy yêu cầu. Thẻ Thành viên ghi số yêu cầu chờ mình duyệt.
   Còn thiếu thông tin bắt buộc (vd nhóm vừa thêm trường) thì hộp "Nhóm cần thông tin của bạn" chặn trang; Để sau / đóng hộp thì ra khỏi trang nhóm.
   Nội dung từng thẻ làm ở bước ghi trong TEAM_TAB_STEP; bước 4 thêm Việc chưa xong ở mục Số liệu. */
import { useState, type ReactNode } from 'react';
import { Navigate, Outlet, useNavigate, useParams } from 'react-router';
import {
  MEMBER_BLOCK_MESSAGES,
  TEAM_VISIBILITY_LABEL,
  canDeleteTeam,
  canManageTeam,
  canMembersTab,
  canSources,
  hasNews,
  joinModeText,
  missingRequiredInfoFields,
  myLeaveBlock,
  teamAccessOf,
  type Team,
  type TeamAccess,
} from '@qlcv/shared';
import { useMyDriveUsesIn } from '../../api/drive';
import { useTeam } from '../../api/teams';
import { PAGE_ICON } from '../../app/pageIcons';
import { PAGE_LABEL, PAGE_PATH, TEAM_TABS, teamPagePath, type TeamTab } from '../../app/paths';
import { BackButton } from '../../components/BackButton';
import { Button } from '../../components/Button';
import { DetailHead } from '../../components/DetailHead';
import { EditIcon, TrashIcon } from '../../components/FieldList';
import { InfoPanel, InfoPanelColumns, InfoPanelToggle, InfoSection, PanelSection, useInfoPanel } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { TabBar } from '../../components/TabBar';
import { Timeline } from '../../components/Timeline';
import { useAuth } from '../../features/auth/useAuth';
import { DeleteTeamDialog } from '../../features/teams/DeleteTeamDialog';
import { LeaveTeamDialog } from '../../features/teams/LeaveTeamDialog';
import { MyInfoDialog } from '../../features/teams/MyInfoDialog';
import { TeamDialog } from '../../features/teams/TeamDialog';
import { useMembershipActions } from '../../features/teams/useMembershipActions';
import { teamUndoKey, useTeamActions } from '../../features/teams/useTeamActions';
import { useUndoable } from '../../features/undo/UndoProvider';
import { FLASH_CLASS, useFlashing } from '../../lib/flash';
import { formatDateTime } from '../../lib/format';
import pageStyles from '../../styles/page.module.css';
import { TeamTag } from '../teams/TeamTag';
import styles from './TeamPage.module.css';
import { useTeamOutlet, type TeamOutletContext } from './teamOutlet';

/** Tên khung bên phải, cũng là chữ trên nút mở khung. */
const SIDE_PANEL_TITLE = 'Thông tin nhóm';

/** Khóa nhớ ẩn khung, nhớ thu gọn từng mục (dùng chung mọi nhóm). */
const SIDE_PANEL_STORAGE_KEY = 'teamPanel.hidden';
const SECTION_STORAGE_KEY = { general: 'teamPanel.general.collapsed', stats: 'teamPanel.stats.collapsed', history: 'teamPanel.history.collapsed' };

/** Tên thẻ. */
const TAB_LABEL: Record<TeamTab, string> = {
  news: 'Tin tức',
  tasks: 'Phân công',
  members: 'Thành viên',
  sources: 'Kho nguồn',
  settings: 'Thiết lập',
};

/** Bước trong plan.md làm nội dung từng thẻ. */
const TEAM_TAB_STEP: Record<Exclude<TeamTab, 'tasks' | 'members' | 'sources' | 'settings'>, string> = { news: '8' };

/** Thẻ nào hiện với quyền của mình. */
export const TAB_VISIBLE: Record<TeamTab, (access: TeamAccess) => boolean> = {
  news: hasNews,
  tasks: () => true,
  members: canMembersTab,
  sources: canSources,
  settings: () => true,
};

/* Hộp đang mở: sửa nhóm · hỏi xóa nhóm · hỏi rời nhóm */
type OpenDialog = 'edit' | 'delete' | 'leave' | null;

/** Biểu tượng cửa ra của nút Rời nhóm (như bản mẫu). */
const LEAVE_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="m16 17 5-5-5-5" />
    <path d="M21 12H9" />
  </svg>
);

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
  const navigate = useNavigate();
  const access = teamAccessOf(team, user.id);
  const sidePanel = useInfoPanel(SIDE_PANEL_STORAGE_KEY);
  const undoable = useUndoable();
  const { scheduleUpdate, scheduleDelete } = useTeamActions();
  const { leave, withdraw, busy } = useMembershipActions();
  const leaveBlock = myLeaveBlock(team, user.id);
  // Nhóm đang đọc tệp Drive của mình: luôn hỏi lại (hộp báo sẽ chép lên máy chủ), kể cả nhóm duyệt khi rời
  const myDriveUses = useMyDriveUsesIn(team.id);
  const asksBeforeLeave = !team.approveOut || myDriveUses.sources + myDriveUses.groups > 0;
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const flashing = useFlashing(teamUndoKey(team.id));
  const pending = undoable.isPending(teamUndoKey(team.id));
  // Chặn trang: còn thiếu trường bắt buộc; vừa lưu xong thì đóng ngay (không chờ tải lại nhóm)
  const answeredKey = team.myAnsweredFieldIds.join('|');
  const [gateSavedFor, setGateSavedFor] = useState<string | null>(null);
  const gateOpen = missingRequiredInfoFields(team.infoFields, team.myAnsweredFieldIds).length > 0 && gateSavedFor !== answeredKey;

  /** Đóng hộp chặn mà chưa lưu: ra khỏi trang nhóm, về trang trước (không có thì Nhóm của tôi); vẫn là thành viên. */
  function leaveTeamPage() {
    if (((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0) navigate(-1);
    else navigate(PAGE_PATH.myTeams);
  }

  // Hàng thẻ theo quyền; thẻ Thành viên ghi số yêu cầu vào, rời chờ mình duyệt
  const tabs = TEAM_TABS.filter((tab) => TAB_VISIBLE[tab](access)).map((tab) => ({
    key: tab,
    label: TAB_LABEL[tab],
    to: teamPagePath(team.id, tab),
    count: tab === 'members' && team.reviewCount > 0 ? team.reviewCount : undefined,
    // Kho nguồn sáng cả ở thẻ Tổ hợp nguồn (/nguon/to-hop)
    end: tab !== 'sources',
  }));

  // Nút ở đầu trang: Thông tin nhóm (khi khung ẩn) · Rời nhóm (chưa xin rời) · Sửa (Quản lí nhóm) · Xóa (chủ nhóm)
  const actions = (
    <>
      <InfoPanelToggle panel={sidePanel} label={SIDE_PANEL_TITLE} />
      {!team.myLeaveRequestAt && (
        <Button
          variant="danger"
          disabled={!!leaveBlock || busy}
          title={leaveBlock ? MEMBER_BLOCK_MESSAGES.leave[leaveBlock] : team.approveOut ? 'Cần được duyệt mới rời được' : 'Rời ngay'}
          onClick={() => (asksBeforeLeave ? setDialog('leave') : leave(team))}
        >
          {LEAVE_ICON}
          Rời nhóm
        </Button>
      )}
      {canManageTeam(access) && (
        <Button onClick={() => setDialog('edit')} disabled={pending}>
          <EditIcon size={16} />
          Sửa
        </Button>
      )}
      {canDeleteTeam(access) && (
        <Button variant="danger" onClick={() => setDialog('delete')} disabled={pending}>
          <TrashIcon size={16} />
          Xóa
        </Button>
      )}
    </>
  );

  return (
    <div className={pageStyles.page}>
      {backButton}
      <DetailHead
        kind="team"
        icon={PAGE_ICON.myTeams}
        label="Nhóm"
        title={team.name}
        afterTitle={<TeamTag tag={team.tag} />}
        actions={actions}
        below={<TabBar label="Trang của nhóm" items={tabs} />}
        className={`${styles.headWrap} ${pending ? styles.pending : ''} ${flashing ? FLASH_CLASS : ''}`}
      />

      {/* Đã xin rời, chờ duyệt: dải nhắc, Hủy yêu cầu */}
      {team.myLeaveRequestAt && (
        <div className={styles.banner} role="status">
          <span>Đã gửi yêu cầu rời nhóm lúc {formatDateTime(team.myLeaveRequestAt)}. Chờ duyệt.</span>
          <Button variant="danger" size="sm" disabled={busy} onClick={() => withdraw(team, 'leave')}>
            Hủy yêu cầu
          </Button>
        </div>
      )}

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
              ['Vai trò', String(team.roles.length)],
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
      <LeaveTeamDialog
        team={dialog === 'leave' ? team : null}
        onClose={() => setDialog(null)}
        onConfirm={(teamToLeave) => {
          setDialog(null);
          leave(teamToLeave);
        }}
      />
      <MyInfoDialog team={gateOpen ? team : null} purpose={{ kind: 'gate' }} onClose={leaveTeamPage} onSaved={() => setGateSavedFor(answeredKey)} />
      <DeleteTeamDialog
        team={dialog === 'delete' ? team : null}
        onClose={() => setDialog(null)}
        onConfirm={(teamToDelete, sources) => {
          setDialog(null);
          scheduleDelete(teamToDelete, sources);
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
export function TeamTabPlaceholder({ tab }: { tab: Exclude<TeamTab, 'tasks' | 'members' | 'sources' | 'settings'> }) {
  const { team, access } = useTeamOutlet();
  if (!TAB_VISIBLE[tab](access)) return <Navigate to={teamPagePath(team.id)} replace />;
  return (
    <section className={pageStyles.card}>
      <p>
        Thẻ {TAB_LABEL[tab]} sẽ làm ở bước {TEAM_TAB_STEP[tab]}.
      </p>
    </section>
  );
}
