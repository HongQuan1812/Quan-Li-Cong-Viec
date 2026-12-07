/* Thẻ Thành viên của nhóm (theo members.js của bản mẫu, docs 08). Bước 3b: khung Chờ xử lí và nút Mời thành viên.
   Chờ xử lí: xin vào, xin rời (người duyệt: Duyệt / Từ chối), lời mời chưa nhận (người mời, người duyệt: Hủy lời mời); chỉ hiện khi có việc chờ.
   Người chỉ mời / duyệt được mà không xem được danh sách: thẻ chỉ có khung Chờ xử lí (không có gì thì báo trống), nút Mời ở khung này.
   Bước 3c thêm khung Danh sách thành viên (bảng, nút ⋯, Xuất Excel); nút Mời thành viên chuyển lên khung đó. */
import { useState, type ReactNode } from 'react';
import { Navigate } from 'react-router';
import {
  MEMBERSHIP_REQUEST_KIND_LABEL,
  MEMBER_BLOCK_MESSAGES,
  canApproveMembers,
  canInvite,
  canMembersTab,
  canViewMembers,
  type MembershipRequest,
} from '@qlcv/shared';
import { useTeamMembershipRequests } from '../../api/memberships';
import { teamPagePath } from '../../app/paths';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { RefreshButton } from '../../components/RefreshButton';
import { useAuth } from '../../features/auth/useAuth';
import { InviteDialog } from '../../features/teams/InviteDialog';
import { requestUndoKey, useMembershipActions } from '../../features/teams/useMembershipActions';
import { useUndoable } from '../../features/undo/UndoProvider';
import { formatDateTime } from '../../lib/format';
import styles from './MembersTab.module.css';
import { useTeamOutlet } from './teamOutlet';

/**
 * Thẻ Thành viên. Không xem được thẻ (mở thẳng đường dẫn) thì về Phân công.
 * @returns  khung Chờ xử lí (khi có việc chờ, hoặc khi không xem được danh sách), khung Danh sách thành viên (tạm)
 */
export function MembersTab() {
  const { team, access } = useTeamOutlet();
  const requestsQuery = useTeamMembershipRequests(team.id);
  const [inviting, setInviting] = useState(false);
  if (!canMembersTab(access)) return <Navigate to={teamPagePath(team.id)} replace />;

  const requests = requestsQuery.data ?? [];
  const loadError = loadErrorMessage(requestsQuery);
  const inviteButton = canInvite(access) && (
    <Button variant="primary" onClick={() => setInviting(true)}>
      + Mời thành viên
    </Button>
  );
  const seesList = canViewMembers(access);

  return (
    <>
      {/* Chờ xử lí: luôn hiện khi không xem được danh sách; xem được thì chỉ hiện khi có việc chờ */}
      {(loadError || requests.length > 0 || !seesList) && (
        <Card
          title="Chờ xử lí"
          count={requests.length || undefined}
          refresh={<RefreshButton query={requestsQuery} label="Chờ xử lí" size="small" />}
          actions={seesList ? null : inviteButton}
        >
          {loadError ? (
            <LoadError message={loadError} />
          ) : !requestsQuery.data ? (
            <p className={styles.empty}>Đang tải…</p>
          ) : requests.length ? (
            <ul className={styles.list}>
              {requests.map((request) => (
                <RequestItem key={request.id} teamId={team.id} request={request} approver={canApproveMembers(access)} />
              ))}
            </ul>
          ) : (
            <p className={styles.empty}>Không có gì chờ xử lí.</p>
          )}
        </Card>
      )}

      {/* Danh sách thành viên: làm ở bước 3c; nút Mời thành viên đặt ở đây */}
      {seesList && (
        <Card title="Danh sách thành viên" count={team.memberCount} actions={inviteButton}>
          <p className={styles.empty}>Bảng thành viên sẽ làm ở bước 3c.</p>
        </Card>
      )}

      <InviteDialog open={inviting} team={team} access={access} onClose={() => setInviting(false)} />
    </>
  );
}

/**
 * Khung của thẻ: tiêu đề + số + nút tải lại, nút bên phải, nội dung.
 * @param title     tên khung
 * @param count     số nhỏ cạnh tên; bỏ trống = không có
 * @param refresh   nút ↻ cạnh tên
 * @param actions   nút bên phải tiêu đề
 * @param children  nội dung
 * @returns         <section>
 */
function Card({ title, count, refresh, actions, children }: { title: string; count?: number; refresh?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className={styles.card}>
      <div className={styles.head}>
        <div className={styles.titleGroup}>
          <h2 className={styles.title}>{title}</h2>
          {count !== undefined && <span className={styles.count}>{count}</span>}
          {refresh}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

/**
 * Một việc chờ: chữ cái đại diện, tên + nhãn loại (+ Bạn), dòng phụ (việc gì, lúc nào), các nút. Đang chờ 10 giây thì mờ đi.
 * @param teamId    id nhóm
 * @param request   việc chờ
 * @param approver  mình duyệt được thành viên
 * @returns         <li>
 */
function RequestItem({ teamId, request, approver }: { teamId: string; request: MembershipRequest; approver: boolean }) {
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
