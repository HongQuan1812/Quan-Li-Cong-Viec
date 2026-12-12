/* Hook gọi API Nhóm: nhóm của tôi, một nhóm, tìm nhóm công khai, tạo, sửa, xóa (kèm số liệu hộp Xóa nhóm). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ENDPOINTS,
  teamDeleteInfoPath,
  teamOwnerVotePath,
  teamPath,
  type MyTeamsResponse,
  type PublicTeam,
  type PublicTeamsResponse,
  type Team,
  type TeamDeleteInfo,
  type TeamDeleteSources,
  type TeamRequest,
} from '@qlcv/shared';
import { apiFetch } from './client';
import { listPath, toListPage, type ListSource } from './lists';
import { SOURCES_KEY } from './sources';
import { TASKS_KEY } from './tasks';

/** Khóa lưu tạm mọi dữ liệu nhóm trong TanStack Query. */
export const TEAMS_KEY = ['teams'] as const;

/** Khóa một nhóm. */
const teamKey = (teamId: string) => [...TEAMS_KEY, 'team', teamId] as const;

/**
 * Các nhóm mình đang ở (trừ nhóm cá nhân), cũ trước. Dùng ở Nhóm của tôi.
 * @returns  kết quả useQuery; data = các nhóm
 */
export function useMyTeams() {
  return useQuery({
    queryKey: [...TEAMS_KEY, 'mine'],
    queryFn: () => apiFetch<MyTeamsResponse>(ENDPOINTS.teams.list),
    select: (response) => response.teams,
  });
}

/**
 * Một nhóm mình đang ở.
 * @param teamId  id nhóm
 * @returns       kết quả useQuery; lỗi 404 khi không ở nhóm, nhóm không có
 */
export function useTeam(teamId: string) {
  return useQuery({ queryKey: teamKey(teamId), queryFn: () => apiFetch<Team>(teamPath(teamId)) });
}

/**
 * Số liệu cho hộp Xóa nhóm (chủ nhóm): số việc, nguồn, tổ hợp của nhóm.
 * @param teamId   id nhóm
 * @param enabled  true: tải (hộp đang mở)
 * @returns        kết quả useQuery
 */
export function useTeamDeleteInfo(teamId: string, enabled: boolean) {
  return useQuery({ queryKey: [...teamKey(teamId), 'delete-info'], queryFn: () => apiFetch<TeamDeleteInfo>(teamDeleteInfoPath(teamId)), enabled });
}

/** Nguồn các trang kết quả tìm nhóm công khai mình chưa ở (cũ trước); chữ gõ là search của lần hỏi trang, máy chủ chỉ tìm khi từ 2 kí tự. */
export const PUBLIC_TEAM_SEARCH_SOURCE: ListSource<PublicTeam> = {
  queryKey: [...TEAMS_KEY, 'search'],
  fetchPage: async (listQuery) => {
    const page = await apiFetch<PublicTeamsResponse>(listPath(ENDPOINTS.teams.search, listQuery));
    return toListPage(page.teams, page);
  },
};

/**
 * Lệnh đổi nhóm: xong thì tải lại mọi dữ liệu nhóm (nhóm của tôi, trang nhóm, việc chờ vào / ra nhóm, trang Tôi)
 * và việc (người rời nhóm làm việc về Chờ duyệt; đổi vai trò đổi việc thấy được, quyền với việc).
 * @param request  hàm gửi lên
 * @returns        kết quả useMutation
 */
export function useTeamMutation<Variables, Result>(request: (variables: Variables) => Promise<Result>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: TEAMS_KEY }), queryClient.invalidateQueries({ queryKey: TASKS_KEY })]),
  });
}

/** Tạo nhóm: mutateAsync(TeamRequest) → nhóm vừa tạo. */
export const useCreateTeam = () =>
  useTeamMutation((teamInput: TeamRequest) => apiFetch<Team>(ENDPOINTS.teams.list, { method: 'POST', body: JSON.stringify(teamInput) }));

/** Sửa nhóm: mutateAsync({ teamId, teamInput }) → nhóm sau khi sửa. */
export const useUpdateTeam = () =>
  useTeamMutation(({ teamId, teamInput }: { teamId: string; teamInput: TeamRequest }) =>
    apiFetch<Team>(teamPath(teamId), { method: 'PUT', body: JSON.stringify(teamInput) }),
  );

/** Bầu chủ nhóm: mutateAsync({ teamId, userId }) (docs 08). */
export const useVoteOwner = () =>
  useTeamMutation(({ teamId, userId }: { teamId: string; userId: string }) => apiFetch<void>(teamOwnerVotePath(teamId), { method: 'POST', body: JSON.stringify({ userId }) }));

/**
 * Xóa nhóm: mutateAsync({ teamId, sources }). Tải lại cả nguồn (nguồn, tổ hợp của nhóm về cá nhân hoặc bị xóa).
 * @returns  kết quả useMutation
 */
export function useDeleteTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ teamId, sources }: { teamId: string; sources: TeamDeleteSources }) =>
      apiFetch<void>(`${teamPath(teamId)}?${new URLSearchParams({ sources })}`, { method: 'DELETE' }),
    onSuccess: () =>
      Promise.all([TEAMS_KEY, TASKS_KEY, SOURCES_KEY].map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}
