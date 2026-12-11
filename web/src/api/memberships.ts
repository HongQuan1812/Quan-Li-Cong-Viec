/* Hook gọi API Vào, ra nhóm: lời mời, xin vào, xin rời, duyệt, rời nhóm, bỏ khỏi nhóm.
   Khóa đặt dưới TEAMS_KEY, nên mọi lệnh đổi nhóm (useTeamMutation) tải lại cả các danh sách này. */
import { useQuery } from '@tanstack/react-query';
import {
  ENDPOINTS,
  membershipPath,
  type InviteRequest,
  type JoinTeamResponse,
  type LeaveTeamResponse,
  type MembershipRequest,
  type MyMembershipRequestsResponse,
  type TeamMembershipRequestsResponse,
} from '@qlcv/shared';
import { apiFetch } from './client';
import { memberInfoBody, type MemberInfoSubmit } from './memberInfo';
import { listPath, toListPage, type ListSource } from './lists';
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
 * Nguồn các trang của khung Chờ xử lí của một nhóm (cũ trước).
 * @param teamId  id nhóm
 * @returns       ListSource; dùng useMemo để giữ nguyên tham chiếu
 */
export function teamRequestsSource(teamId: string): ListSource<MembershipRequest> {
  return {
    queryKey: [...TEAMS_KEY, 'team', teamId, 'requests'],
    fetchPage: async (listQuery) => {
      const page = await apiFetch<TeamMembershipRequestsResponse>(listPath(membershipPath('requests', { teamId }), listQuery));
      return toListPage(page.requests, page);
    },
  };
}

/** Nhận lời mời / tham gia nhóm công khai, kèm thông tin nhóm yêu cầu, tệp tự điền mới: mutateAsync({ teamId, submit }) → { status: joined | pending }. */
export const useJoinTeam = () =>
  useTeamMutation(({ teamId, submit }: { teamId: string; submit: MemberInfoSubmit }) =>
    apiFetch<JoinTeamResponse>(membershipPath('join', { teamId }), { method: 'POST', body: memberInfoBody(submit) }),
  );

/** Từ chối lời mời, hủy yêu cầu vào / rời của mình: mutateAsync(teamId). */
export const useWithdrawMyRequest = () =>
  useTeamMutation((teamId: string) => apiFetch<void>(membershipPath('myRequest', { teamId }), { method: 'DELETE' }));

/** Rời nhóm: mutateAsync(teamId) → { status: left | pending }. */
export const useLeaveTeam = () =>
  useTeamMutation((teamId: string) => apiFetch<LeaveTeamResponse>(membershipPath('leave', { teamId }), { method: 'POST' }));

/** Mời bằng email: mutateAsync({ teamId, inviteInput }) → lời mời vừa tạo. */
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

