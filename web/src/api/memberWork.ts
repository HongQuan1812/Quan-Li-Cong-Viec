/* Hook gọi API khung Công việc theo thành viên (thẻ Thành viên): số liệu, Xuất Excel.
   Khóa đặt dưới TASKS_KEY, nên mọi lệnh đổi việc (giao, tiếp nhận, báo xong…) tải lại khung. */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { memberWorkPath, type MemberWorkQuery, type MemberWorkResponse } from '@qlcv/shared';
import { apiFetch, fetchFile, type DownloadedFile } from './client';
import { TASKS_KEY } from './tasks';

/**
 * Số liệu của khung; đổi lựa chọn thì giữ bảng cũ tới khi có bảng mới.
 * @param teamId  id nhóm
 * @param query   các lựa chọn
 * @returns       query TanStack
 */
export function useMemberWork(teamId: string, query: MemberWorkQuery) {
  return useQuery({
    queryKey: [...TASKS_KEY, 'memberWork', teamId, query],
    queryFn: () => apiFetch<MemberWorkResponse>(memberWorkPath('table', teamId, query)),
    placeholderData: keepPreviousData,
  });
}

/**
 * Tải file Excel của khung (sheet Tổng, rồi mỗi việc đang chọn một sheet).
 * @param teamId  id nhóm
 * @param query   các lựa chọn
 * @returns       nội dung, tên file
 */
export function fetchMemberWorkExcel(teamId: string, query: MemberWorkQuery): Promise<DownloadedFile> {
  return fetchFile(memberWorkPath('export', teamId, query));
}
