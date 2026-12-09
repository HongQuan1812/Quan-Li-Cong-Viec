/* Hook gọi API Thông tin thành viên: thông tin của mình cho nhóm (điền, lưu), thông tin một thành viên (xem).
   Khóa đặt dưới TEAMS_KEY, nên mọi lệnh đổi nhóm tải lại cả thông tin. Lưu xong tải lại nhóm (trường đã điền), bảng thành viên (cột Thông tin),
   hồ sơ Tôi (nhóm đang dùng mỗi giá trị). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MEMBER_INFO_FORM_PARTS, memberInfoFilePart, memberInfoPath, type MemberInfoSheet, type SaveMemberInfoRequest } from '@qlcv/shared';
import { apiFetch, multipartBody } from './client';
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

/** Thông tin gửi lên khi lưu, tham gia nhóm: câu trả lời, tệp tự điền mới theo id trường (chỉ ở trình duyệt tới lúc bấm lưu). */
export interface MemberInfoSubmit {
  infoInput: SaveMemberInfoRequest;
  files: ReadonlyMap<string, File>;
}

/**
 * Body multipart khi lưu thông tin, tham gia nhóm.
 * @param submit  câu trả lời, tệp mới
 * @returns       FormData
 */
export const memberInfoBody = ({ infoInput, files }: MemberInfoSubmit): FormData =>
  multipartBody(
    MEMBER_INFO_FORM_PARTS.request,
    infoInput,
    [...files].map(([fieldId, file]) => [memberInfoFilePart(fieldId), file] as const),
  );

/**
 * Lưu thông tin của mình cho một nhóm: tải lại dữ liệu nhóm, hồ sơ.
 * @returns  kết quả useMutation; mutateAsync({ teamId, submit })
 */
export function useSaveMyMemberInfo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ teamId, submit }: { teamId: string; submit: MemberInfoSubmit }) =>
      apiFetch<MemberInfoSheet>(memberInfoPath('mine', { teamId }), { method: 'PUT', body: memberInfoBody(submit) }),
    onSuccess: (sheet) => {
      queryClient.setQueryData(myMemberInfoKey(sheet.team.id), sheet);
      void queryClient.invalidateQueries({ queryKey: TEAMS_KEY });
      void queryClient.invalidateQueries({ queryKey: PROFILE_KEY });
    },
  });
}
