/* Nhóm tìm kiếm gần đây (trang Nhóm của tôi): gõ tìm rồi bấm vào một nhóm (mở trang nhóm, Nhận lời, Tham gia) thì nhóm đó vào danh sách.
   Lưu trên trình duyệt (localStorage), riêng từng tài khoản; đổi máy thì không còn. Mới nhất trước, tối đa RECENT_TEAMS_LIMIT nhóm. */
import { useCallback, useState } from 'react';

/** Số nhóm giữ lại. */
export const RECENT_TEAMS_LIMIT = 5;

/** Một nhóm trong danh sách gần đây: đủ để hiện "Tên #mã" và mở lại. */
export interface RecentTeam {
  id: string;
  name: string;
  tag: string;
}

/**
 * Khóa localStorage của một tài khoản.
 * @param userId  id tài khoản
 * @returns       vd 'recentTeams.u1'
 */
const storageKey = (userId: string) => `recentTeams.${userId}`;

/**
 * Đọc danh sách đã lưu; trình duyệt chặn localStorage hoặc dữ liệu hỏng thì coi như trống.
 * @param userId  id tài khoản
 * @returns       các nhóm, mới nhất trước
 */
export function readRecentTeams(userId: string): RecentTeam[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey(userId)) ?? '[]');
    return Array.isArray(saved) ? (saved as RecentTeam[]).filter((team) => typeof team?.id === 'string').slice(0, RECENT_TEAMS_LIMIT) : [];
  } catch {
    return [];
  }
}

/**
 * Ghi danh sách; trình duyệt chặn localStorage thì bỏ qua.
 * @param userId  id tài khoản
 * @param teams   các nhóm, mới nhất trước
 */
function writeRecentTeams(userId: string, teams: readonly RecentTeam[]) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(teams));
  } catch {
    // Không lưu được thì thôi, danh sách chỉ mất khi tải lại trang
  }
}

/**
 * Đưa một nhóm lên đầu danh sách (đã có thì chuyển lên đầu, cập nhật tên, mã), cắt còn RECENT_TEAMS_LIMIT nhóm.
 * @param teams  danh sách cũ
 * @param team   nhóm vừa bấm
 * @returns      danh sách mới
 */
export function pushRecentTeam(teams: readonly RecentTeam[], team: RecentTeam): RecentTeam[] {
  return [{ id: team.id, name: team.name, tag: team.tag }, ...teams.filter((recent) => recent.id !== team.id)].slice(0, RECENT_TEAMS_LIMIT);
}

/**
 * Danh sách nhóm tìm kiếm gần đây của một tài khoản.
 * @param userId  id tài khoản
 * @returns       teams, add (nhóm vừa bấm), remove (bấm ×)
 */
export function useRecentTeams(userId: string) {
  const [saved, setSaved] = useState(() => ({ userId, teams: readRecentTeams(userId) }));

  // Đổi người dùng thử mà trang vẫn mở: đọc lại danh sách của người mới
  if (saved.userId !== userId) setSaved({ userId, teams: readRecentTeams(userId) });

  // Ghi cả vào state lẫn localStorage
  const save = useCallback(
    (nextTeams: RecentTeam[]) => {
      setSaved({ userId, teams: nextTeams });
      writeRecentTeams(userId, nextTeams);
    },
    [userId],
  );

  const add = useCallback((team: RecentTeam) => save(pushRecentTeam(readRecentTeams(userId), team)), [save, userId]);
  const remove = useCallback((teamId: string) => save(readRecentTeams(userId).filter((team) => team.id !== teamId)), [save, userId]);
  return { teams: saved.teams, add, remove };
}
