/* Thẻ Thành viên của nhóm (theo members.js của bản mẫu, docs 08). Bước 3b: khung Chờ xử lí và nút Mời thành viên.
   Chờ xử lí: xin vào, xin rời (người duyệt: Duyệt / Từ chối), lời mời chưa nhận (người mời, người duyệt: Hủy lời mời); chỉ hiện khi có việc chờ; cuộn tới đâu tải tới đó.
   Người chỉ mời / duyệt được mà không xem được danh sách: thẻ chỉ có khung Chờ xử lí (không có gì thì báo trống), nút Mời ở khung này.
   Xem được danh sách: khung Danh sách thành viên (MembersListCard: bảng, nút ⋯, Xuất Excel), nút Mời thành viên ở khung đó; khung Công việc theo thành viên (MemberWorkCard).
   Thông tin thành viên: Xem thông tin người xin vào (người duyệt, nhóm có yêu cầu thông tin), Xem thông tin / Điền thông tin ở bảng; hai hộp đặt ở đây. */
import { useMemo, useState } from 'react';
import { Navigate } from 'react-router';
import {
  MEMBERSHIP_REQUEST_KIND_LABEL,
  MEMBER_BLOCK_MESSAGES,
  SCROLL_PAGE_SIZE,
  canApproveMembers,
  canInvite,
  canMembersTab,
  canViewMembers,
  type MembershipRequest,
} from '@qlcv/shared';
import { teamRequestsSource } from '../../api/memberships';
import { teamPagePath } from '../../app/paths';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { LoadMore } from '../../components/list/LoadMore';
import { NO_LIST_CRITERIA, useScrollList } from '../../components/list/useScrollList';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { RefreshButton } from '../../components/RefreshButton';
import { useAuth } from '../../features/auth/useAuth';
import { InviteDialog } from '../../features/teams/InviteDialog';
import { MemberInfoViewDialog } from '../../features/teams/MemberInfoViewDialog';
import { MyInfoDialog } from '../../features/teams/MyInfoDialog';
import { requestUndoKey, useMembershipActions } from '../../features/teams/useMembershipActions';
import { useUndoable } from '../../features/undo/UndoProvider';
import { formatDateTime } from '../../lib/format';
import tableStyles from '../../components/table/table.module.css';
import { MemberWorkCard } from './MemberWorkCard';
import { MembersListCard } from './MembersListCard';
import styles from './MembersTab.module.css';
import { ListCard } from '../../components/ListCard';
import { useTeamOutlet } from './teamOutlet';

/**
 * Thẻ Thành viên. Không xem được thẻ (mở thẳng đường dẫn) thì về Phân công.
 * @returns  khung Chờ xử lí (khi có việc chờ, hoặc khi không xem được danh sách), khung Danh sách thành viên
 */
export function MembersTab() {
  const { team, access } = useTeamOutlet();
  const requestsSource = useMemo(() => teamRequestsSource(team.id), [team.id]);
  const requestsList = useScrollList({ source: requestsSource, criteria: NO_LIST_CRITERIA, pageSize: SCROLL_PAGE_SIZE, getRowId: (request) => request.id });
  const [inviting, setInviting] = useState(false);
  // Hộp thông tin đang mở: xem thông tin một người · điền thông tin của mình
  const [viewing, setViewing] = useState<{ id: string; name: string } | null>(null);
  const [filling, setFilling] = useState(false);
  if (!canMembersTab(access)) return <Navigate to={teamPagePath(team.id)} replace />;

  const requests = requestsList.rows;
  const requestCount = requestsList.total ?? 0;
  const loadError = loadErrorMessage(requestsList.query);
  const inviteButton = canInvite(access) && (
    <Button variant="primary" onClick={() => setInviting(true)}>
      + Mời thành viên
    </Button>
  );
  const seesList = canViewMembers(access);

  return (
    <>
      {/* Chờ xử lí: luôn hiện khi không xem được danh sách; xem được thì chỉ hiện khi có việc chờ */}
      {(loadError || requestCount > 0 || !seesList) && (
        <ListCard
          title="Chờ xử lí"
          count={requestCount || undefined}
          refresh={<RefreshButton query={requestsList.query} label="Chờ xử lí" size="small" />}
          actions={seesList ? null : inviteButton}
        >
          {loadError ? (
            <LoadError message={loadError} />
          ) : requestsList.total === undefined ? (
            <p className={styles.empty}>Đang tải…</p>
          ) : requests.length ? (
            <>
              <ul className={styles.list}>
                {requests.map((request) => (
                  <RequestItem
                    key={request.id}
                    teamId={team.id}
                    request={request}
                    approver={canApproveMembers(access)}
                    onViewInfo={team.infoFields.length ? () => setViewing(request.user) : undefined}
                  />
                ))}
              </ul>
              <LoadMore hasMore={requestsList.hasMore} loading={requestsList.isLoadingMore} onLoadMore={requestsList.loadMore} shownCount={requests.length} />
            </>
          ) : (
            <p className={styles.empty}>Không có gì chờ xử lí.</p>
          )}
        </ListCard>
      )}

      {/* Danh sách thành viên: nút Mời thành viên đặt ở đây */}
      {seesList && (
        <MembersListCard team={team} access={access} inviteButton={inviteButton} onViewInfo={setViewing} onFillInfo={() => setFilling(true)} />
      )}

      {/* Công việc theo thành viên: cùng quyền với danh sách */}
      {seesList && <MemberWorkCard teamId={team.id} />}

      <InviteDialog open={inviting} team={team} access={access} onClose={() => setInviting(false)} />
      <MemberInfoViewDialog teamId={team.id} teamName={team.name} person={viewing} onClose={() => setViewing(null)} />
      <MyInfoDialog team={filling ? team : null} purpose={{ kind: 'fill' }} onClose={() => setFilling(false)} onSaved={() => setFilling(false)} />
    </>
  );
}

/**
 * Một việc chờ: chữ cái đại diện, tên + nhãn loại (+ Bạn), dòng phụ (việc gì, lúc nào), các nút. Đang chờ 10 giây thì mờ đi.
 * @param teamId      id nhóm
 * @param request     việc chờ
 * @param approver    mình duyệt được thành viên
 * @param onViewInfo  bấm Xem thông tin người xin vào (nhóm có yêu cầu thông tin); không có = không có link
 * @returns           <li>
 */
function RequestItem({ teamId, request, approver, onViewInfo }: { teamId: string; request: MembershipRequest; approver: boolean; onViewInfo?: () => void }) {
  const { user } = useAuth();
  const undoable = useUndoable();
  const { scheduleApprove, scheduleDismiss } = useMembershipActions();
  const pending = undoable.isPending(requestUndoKey(request.id));

  // Dòng phụ: việc gì
  const what =
    request.kind === 'join'
      ? request.invitedBy
        ? `Yêu cầu tham gia · ${request.invitedBy.name} mời`
        : 'Yêu cầu tham gia'
      : request.kind === 'leave'
        ? 'Xin rời nhóm'
        : `${request.user.email} · ${request.invitedBy?.name ?? 'Người đã xóa tài khoản'} mời · chờ nhận lời`;

  // Nút: lời mời thì Hủy lời mời; yêu cầu vào / rời thì người duyệt có Từ chối · Duyệt (xin rời của chủ nhóm, người quản lí cuối cùng: Duyệt khóa)
  const leaveBlockText = request.leaveBlock && MEMBER_BLOCK_MESSAGES.approveLeave[request.leaveBlock](request.user.name);
  const buttons =
    request.kind === 'invite' ? (
      <Button size="sm" variant="danger" disabled={pending} onClick={() => scheduleDismiss(teamId, request)}>
        Hủy lời mời
      </Button>
    ) : (
      approver && (
        <>
          {request.kind === 'join' && onViewInfo && (
            <button type="button" className={tableStyles.linkButton} onClick={onViewInfo}>
              Xem thông tin
            </button>
          )}
          <Button size="sm" variant="danger" disabled={pending} onClick={() => scheduleDismiss(teamId, request)}>
            Từ chối
          </Button>
          <Button size="sm" variant="primary" disabled={pending || !!leaveBlockText} title={leaveBlockText || undefined} onClick={() => scheduleApprove(teamId, request)}>
            Duyệt
          </Button>
        </>
      )
    );

  return (
    <li className={`${styles.item} ${pending ? styles.pending : ''}`}>
      <Avatar name={request.user.name} />
      <div className={styles.main}>
        <strong>
          {request.user.name}
          <small className={`${styles.kind} ${styles[request.kind]}`}>{MEMBERSHIP_REQUEST_KIND_LABEL[request.kind]}</small>
          {request.user.id === user.id && <small className={styles.you}>Bạn</small>}
        </strong>
        <div className={styles.sub}>
          <span>{what}</span>
          <span>{formatDateTime(request.at)}</span>
        </div>
      </div>
      <div className={styles.actions}>{buttons}</div>
    </li>
  );
}
