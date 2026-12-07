/* Nút quay lại của trang việc (backBtn của bản mẫu): ghi tên trang vừa rời. Danh sách việc gửi trang đang đứng theo đường dẫn (state của React Router);
   mở thẳng đường dẫn thì về trang Phân công của nhóm (việc cá nhân: Việc của tôi). */
import { useLocation } from 'react-router';
import type { TaskSummary } from '@qlcv/shared';
import { PAGE_LABEL, PAGE_PATH, teamPagePath } from '../../app/paths';

/** Trang để quay về. */
export interface BackTarget {
  /** tên trang, vd 'Bảng phân công' → "‹ Quay lại Bảng phân công" */
  label: string;
  path: string;
}

/** Tên trang Phân công của nhóm ở nút quay lại (như bản mẫu). */
export const TEAM_TASKS_BACK_LABEL = 'Bảng phân công';

/**
 * Trang để quay về từ trang việc.
 * @param task  việc đang xem (chưa tải xong: null)
 * @returns     trang vừa rời; không có thì trang mặc định của việc; chưa biết việc thì Việc của tôi
 */
export function useTaskBackTarget(task: Pick<TaskSummary, 'team'> | null): BackTarget {
  const state = useLocation().state as { backTo?: BackTarget } | null;
  if (state?.backTo) return state.backTo;
  if (task && !task.team.personal) return { label: TEAM_TASKS_BACK_LABEL, path: teamPagePath(task.team.id) };
  return { label: PAGE_LABEL.myTasks, path: PAGE_PATH.myTasks };
}
