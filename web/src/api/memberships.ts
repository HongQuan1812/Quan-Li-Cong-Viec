/* Hook gọi API Vào, ra nhóm: lời mời, xin vào, xin rời, duyệt, rời nhóm, bỏ khỏi nhóm.
   Khóa đặt dưới TEAMS_KEY, nên mọi lệnh đổi nhóm (useTeamMutation) tải lại cả các danh sách này. */
import { useQuery } from '@tanstack/react-query';
import {
  ENDPOINTS,
  membershipPath,
  type InviteRequest,
  type JoinTeamRequest,
  type JoinTeamResponse,
  type LeaveTeamResponse,
  type MembershipRequest,
  type MyMembershipRequestsResponse,
  type TeamMembershipRequestsResponse,
} from '@qlcv/shared';
import { apiFetch } from './client';
import { TEAMS_KEY, useTeamMutation } from './teams';

/**
 * Lời mời gửi tới mình, nhóm mình đã xin vào đang chờ duyệt (Nhóm của tôi).
 * @returns  kết quả useQuery; data = { invites, joinRequests }
 */
export function useMyMembershipRequests() {
  return useQuery({
    queryKey: [...TEAMS_KEY, 'my-requests'],
    queryFn: () => apiFetch<MyMembershipRequestsResponse>(ENDPOINTS.memberships.mine),
  });
}

/**
 * Khung Chờ xử lí của một nhóm.
 * @param teamId  id nhóm
 * @returns       kết quả useQuery; data = các việc chờ, cũ trước
 */
export function useTeamMembershipRequests(teamId: string) {
  return useQuery({
    queryKey: [...TEAMS_KEY, 'team', teamId, 'requests'],
    queryFn: () => apiFetch<TeamMembershipRequestsResponse>(membershipPath('requests', { teamId })),
    select: (response) => response.requests,
  });
}

/** Nhận lời mời / tham gia nhóm công khai, kèm thông tin nhóm yêu cầu: mutateAsync({ teamId, infoInput }) → { status: joined | pending }. */
export const useJoinTeam = () =>
  useTeamMutation(({ teamId, infoInput }: { teamId: string; infoInput: JoinTeamRequest }) =>
    apiFetch<JoinTeamResponse>(membershipPath('join', { teamId }), { method: 'POST', body: JSON.stringify(infoInput) }),
  );

/** Từ chối lời mời, hủy yêu cầu vào / rời của mình: mutateAsync(teamId). */
export const useWithdrawMyRequest = () =>
  useTeamMutation((teamId: string) => apiFetch<void>(membershipPath('myRequest', { teamId }), { method: 'DELETE' }));

/** Rời nhóm: mutateAsync(teamId) → { status: left | pending }. */
export const useLeaveTeam = () =>
  useTeamMutation((teamId: string) => apiFetch<LeaveTeamResponse>(membershipPath('leave', { teamId }), { method: 'POST' }));

/** Mời bằng Gmail: mutateAsync({ teamId, inviteInput }) → lời mời vừa tạo. */
export const useInviteToTeam = () =>
  useTeamMutation(({ teamId, inviteInput }: { teamId: string; inviteInput: InviteRequest }) =>
    apiFetch<MembershipRequest>(membershipPath('invites', { teamId }), { method: 'POST', body: JSON.stringify(inviteInput) }),
  );

/** Duyệt yêu cầu vào / rời: mutateAsync({ teamId, requestId }). */
export const useApproveMembershipRequest = () =>
  useTeamMutation(({ teamId, requestId }: { teamId: string; requestId: string }) =>
    apiFetch<void>(membershipPath('approve', { teamId, requestId }), { method: 'POST' }),
  );

/** Từ chối yêu cầu, hủy lời mời: mutateAsync({ teamId, requestId }). */
export const useDismissMembershipRequest = () =>
  useTeamMutation(({ teamId, requestId }: { teamId: string; requestId: string }) =>
    apiFetch<void>(membershipPath('request', { teamId, requestId }), { method: 'DELETE' }),
  );

