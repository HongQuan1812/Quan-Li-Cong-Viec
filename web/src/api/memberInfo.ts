/* Hook gọi API Thông tin thành viên: thông tin của mình cho nhóm (điền, lưu), thông tin một thành viên (xem).
   Khóa đặt dưới TEAMS_KEY, nên mọi lệnh đổi nhóm tải lại cả thông tin. Lưu xong tải lại nhóm (trường đã điền), bảng thành viên (cột Thông tin),
   hồ sơ Tôi (nhóm đang dùng mỗi giá trị). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { memberInfoPath, type MemberInfoSheet, type SaveMemberInfoRequest } from '@qlcv/shared';
import { apiFetch } from './client';
import { PROFILE_KEY } from './profile';
import { TEAMS_KEY } from './teams';

/**
 * Khóa lưu tạm thông tin của mình cho một nhóm.
 * @param teamId  id nhóm
 * @returns       khóa TanStack Query
 */
export const myMemberInfoKey = (teamId: string) => [...TEAMS_KEY, 'team', teamId, 'my-info'] as const;

/**
 * Đọc thông tin của mình cho một nhóm (kèm gợi ý). Dùng được cả khi chưa ở nhóm (điền để tham gia).
 * @param teamId  id nhóm
 * @returns       câu gọi API
 */
export const fetchMyMemberInfo = (teamId: string) => apiFetch<MemberInfoSheet>(memberInfoPath('mine', { teamId }));

/**
 * Thông tin của mình cho một nhóm.
 * @param teamId   id nhóm
 * @param enabled  true = tải (hộp đang mở)
 * @returns        kết quả useQuery
 */
export function useMyMemberInfo(teamId: string, enabled: boolean) {
  return useQuery({ queryKey: myMemberInfoKey(teamId), queryFn: () => fetchMyMemberInfo(teamId), enabled });
}

/**
 * Thông tin một thành viên (hoặc người đang xin vào).
 * @param teamId    id nhóm
 * @param userId    người cần xem; null = không tải
 * @param showCccd  true = lấy CCCD đủ
 * @returns         kết quả useQuery
 */
export function useMemberInfo(teamId: string, userId: string | null, showCccd: boolean) {
  return useQuery({
    queryKey: [...TEAMS_KEY, 'team', teamId, 'member-info', userId, showCccd],
    queryFn: () => apiFetch<MemberInfoSheet>(`${memberInfoPath('member', { teamId, userId: userId ?? '' })}${showCccd ? '?showCccd=true' : ''}`),
    enabled: userId !== null,
  });
}

/**
 * Lưu thông tin của mình cho một nhóm: tải lại dữ liệu nhóm, hồ sơ.
 * @returns  kết quả useMutation; mutateAsync({ teamId, infoInput })
 */
export function useSaveMyMemberInfo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ teamId, infoInput }: { teamId: string; infoInput: SaveMemberInfoRequest }) =>
      apiFetch<MemberInfoSheet>(memberInfoPath('mine', { teamId }), { method: 'PUT', body: JSON.stringify(infoInput) }),
    onSuccess: (sheet) => {
      queryClient.setQueryData(myMemberInfoKey(sheet.team.id), sheet);
      void queryClient.invalidateQueries({ queryKey: TEAMS_KEY });
      void queryClient.invalidateQueries({ queryKey: PROFILE_KEY });
    },
  });
}
