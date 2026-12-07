/* Hook gọi API thẻ Thành viên: bảng thành viên, Xuất Excel, đổi vai trò, chuyển chủ nhóm, bỏ khỏi nhóm.
   Khóa bảng đặt dưới TEAMS_KEY, nên mọi lệnh đổi nhóm (useTeamMutation: duyệt vào, rời…) tải lại cả bảng. */
import {
  memberPath,
  membershipPath,
  membersExportPath,
  teamOwnerPath,
  type ChangeRoleRequest,
  type ListQuery,
  type Team,
  type TeamMember,
  type TeamMembersResponse,
} from '@qlcv/shared';
import { apiFetch, fetchFile, type DownloadedFile } from './client';
import { listPath, toListPage, type ListSource } from './lists';
import { TEAMS_KEY, useTeamMutation } from './teams';

/**
 * Nguồn bảng thành viên của một nhóm (giữ nguyên tham chiếu bằng useMemo theo teamId).
 * @param teamId  id nhóm
 * @returns       khóa lưu tạm, cách lấy một trang
 */
export function teamMembersSource(teamId: string): ListSource<TeamMember> {
  return {
    queryKey: [...TEAMS_KEY, 'team', teamId, 'members'],
    fetchPage: async (listQuery) => {
      const { members, ...pageMeta } = await apiFetch<TeamMembersResponse>(listPath(memberPath('list', { teamId }), listQuery));
      return toListPage(members, pageMeta);
    },
  };
}

/**
 * Tải file Excel các thành viên đang khớp tìm kiếm, bộ lọc.
 * @param teamId     id nhóm
 * @param listQuery  tìm kiếm, sắp xếp, lọc của bảng (trang bỏ qua)
 * @returns          nội dung, tên file
 */
export function fetchMembersExcel(teamId: string, listQuery: ListQuery): Promise<DownloadedFile> {
  return fetchFile(membersExportPath(teamId, listQuery));
}

/** Đổi vai trò: mutateAsync({ teamId, userId, roleInput }). */
export const useChangeMemberRole = () =>
  useTeamMutation(({ teamId, userId, roleInput }: { teamId: string; userId: string; roleInput: ChangeRoleRequest }) =>
    apiFetch<void>(memberPath('role', { teamId, userId }), { method: 'PUT', body: JSON.stringify(roleInput) }),
  );

/** Chuyển chủ nhóm: mutateAsync({ teamId, userId }) → nhóm sau khi chuyển. */
export const useTransferOwner = () =>
  useTeamMutation(({ teamId, userId }: { teamId: string; userId: string }) =>
    apiFetch<Team>(teamOwnerPath(teamId), { method: 'PUT', body: JSON.stringify({ userId }) }),
  );

/** Bỏ khỏi nhóm: mutateAsync({ teamId, userId }). */
export const useRemoveMember = () =>
  useTeamMutation(({ teamId, userId }: { teamId: string; userId: string }) => apiFetch<void>(membershipPath('member', { teamId, userId }), { method: 'DELETE' }));
