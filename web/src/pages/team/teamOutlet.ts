/* Dữ liệu trang nhóm chuyền xuống nội dung từng thẻ (Outlet của React Router). */
import { useOutletContext } from 'react-router';
import type { Team, TeamAccess } from '@qlcv/shared';

/** Nhóm đang mở và quyền của mình ở nhóm. */
export interface TeamOutletContext {
  team: Team;
  access: TeamAccess;
}

/**
 * Đọc nhóm đang mở trong nội dung một thẻ.
 * @returns  nhóm và quyền của mình
 */
export const useTeamOutlet = () => useOutletContext<TeamOutletContext>();
