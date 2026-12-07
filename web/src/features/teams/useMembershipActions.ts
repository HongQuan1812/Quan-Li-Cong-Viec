/* Vào, ra nhóm (docs 08, 09). Lưu ngay: nhận lời, tham gia, từ chối lời mời, hủy yêu cầu của mình, rời nhóm.
   Chờ 10 giây hoàn tác: duyệt, từ chối, hủy lời mời ở khung Chờ xử lí. */
import { useNavigate } from 'react-router';
import { MEMBERSHIP_MESSAGES, type MembershipRequest, type MembershipRequestKind, type PublicTeam } from '@qlcv/shared';
import { useApproveMembershipRequest, useDismissMembershipRequest, useJoinTeam, useLeaveTeam, useWithdrawMyRequest } from '../../api/memberships';
import { PAGE_PATH, teamPagePath } from '../../app/paths';
import { useToast } from '../../components/Toast';
import { useUndoable } from '../undo/UndoProvider';

/**
 * Khóa chờ của một việc ở khung Chờ xử lí (dòng mờ đi khi đang chờ).
 * @param requestId  id việc chờ
 * @returns          vd 'yeucau:q1'
 */
export const requestUndoKey = (requestId: string) => `yeucau:${requestId}`;

/** Câu báo khi bỏ việc chờ của mình, theo loại. */
const WITHDRAWN_MESSAGE: Record<MembershipRequestKind, (teamName: string) => string> = {
  invite: MEMBERSHIP_MESSAGES.inviteDeclined,
  join: MEMBERSHIP_MESSAGES.joinCanceled,
  leave: () => MEMBERSHIP_MESSAGES.leaveCanceled,
};

/**
 * Lệnh vào, ra nhóm.
 * @returns  join, withdraw, leave (lưu ngay) · scheduleApprove, scheduleDismiss (chờ 10 giây)
 */
export function useMembershipActions() {
  const toast = useToast();
  const undoable = useUndoable();
  const navigate = useNavigate();
  const joinTeam = useJoinTeam();
  const withdrawMyRequest = useWithdrawMyRequest();
  const leaveTeam = useLeaveTeam();
  const approveRequest = useApproveMembershipRequest();
  const dismissRequest = useDismissMembershipRequest();

  /**
   * Báo lỗi từ máy chủ.
   * @param error  lỗi bắt được
   */
  const toastError = (error: unknown) => toast(error instanceof Error ? error.message : MEMBERSHIP_MESSAGES[422], 'error');

  /**
   * Nhận lời mời / tham gia nhóm công khai: vào luôn thì mở trang nhóm, phải chờ duyệt thì báo.
   * @param team  nhóm muốn vào
   */
  async function join(team: PublicTeam) {
    try {
      const { status } = await joinTeam.mutateAsync(team.id);
      if (status === 'pending') return toast(MEMBERSHIP_MESSAGES.joinRequested(team.name), 'success');
      toast(MEMBERSHIP_MESSAGES.joined(team.name), 'success');
      navigate(teamPagePath(team.id));
    } catch (error) {
      toastError(error);
    }
  }

  /**
   * Bỏ việc chờ của mình: từ chối lời mời, hủy yêu cầu vào, hủy yêu cầu rời.
   * @param team  nhóm
   * @param kind  loại việc chờ (để chọn câu báo)
   */
  async function withdraw(team: { id: string; name: string }, kind: MembershipRequestKind) {
    try {
      await withdrawMyRequest.mutateAsync(team.id);
      toast(WITHDRAWN_MESSAGE[kind](team.name), 'success');
    } catch (error) {
      toastError(error);
    }
  }

  /**
   * Rời nhóm: rời luôn thì về Nhóm của tôi; nhóm duyệt lúc ra thì báo đã gửi yêu cầu (dải nhắc hiện trên trang nhóm).
   * @param team  nhóm
   */
  async function leave(team: { id: string; name: string }) {
    try {
      const { status } = await leaveTeam.mutateAsync(team.id);
      if (status === 'pending') return toast(MEMBERSHIP_MESSAGES.leaveRequested, 'success');
      toast(MEMBERSHIP_MESSAGES.left(team.name), 'success');
      navigate(PAGE_PATH.myTeams);
    } catch (error) {
      toastError(error);
    }
  }

  /**
   * Duyệt yêu cầu vào / rời, chờ 10 giây.
   * @param teamId   id nhóm
   * @param request  yêu cầu
   */
  function scheduleApprove(teamId: string, request: MembershipRequest) {
    const doneMessage = request.kind === 'join' ? MEMBERSHIP_MESSAGES.joinApproved(request.user.name) : MEMBERSHIP_MESSAGES.leaveApproved(request.user.name);
    undoable.run({
      key: requestUndoKey(request.id),
      message: request.kind === 'join' ? `Duyệt ${request.user.name} vào nhóm` : `Duyệt ${request.user.name} rời nhóm`,
      perform: async () => {
        try {
          await approveRequest.mutateAsync({ teamId, requestId: request.id });
          toast(doneMessage, 'success');
        } catch (error) {
          toastError(error);
        }
      },
    });
  }

  /**
   * Từ chối yêu cầu vào / rời, hoặc hủy lời mời, chờ 10 giây.
   * @param teamId   id nhóm
   * @param request  việc chờ
   */
  function scheduleDismiss(teamId: string, request: MembershipRequest) {
    const isInvite = request.kind === 'invite';
    undoable.run({
      key: requestUndoKey(request.id),
      message: isInvite ? `Hủy lời mời ${request.user.name}` : `Từ chối yêu cầu của ${request.user.name}`,
      perform: async () => {
        try {
          await dismissRequest.mutateAsync({ teamId, requestId: request.id });
          toast(isInvite ? MEMBERSHIP_MESSAGES.inviteCanceled(request.user.name) : MEMBERSHIP_MESSAGES.rejected(request.user.name), 'success');
        } catch (error) {
          toastError(error);
        }
      },
    });
  }

  return { join, withdraw, leave, scheduleApprove, scheduleDismiss, busy: joinTeam.isPending || withdrawMyRequest.isPending || leaveTeam.isPending };
}
