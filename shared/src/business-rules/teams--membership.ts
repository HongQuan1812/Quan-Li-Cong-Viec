/* Luật vào, ra nhóm (docs 08, 03): vai trò người mới, khi nào phải chờ duyệt, ai không rời / bị bỏ được, đổi vai trò.
   Frontend (khóa nút kèm lí do) và backend (kiểm lại) cùng dùng. */
import type { MemberBlock } from '../aux-schema/teams--requests';

/** Lí do chặn (hiện ở nút khóa, cũng là câu báo 422 của API). */
export const MEMBER_BLOCK_MESSAGES = {
  /** mình rời nhóm */
  leave: {
    owner: 'Bạn là chủ nhóm. Chuyển chủ nhóm cho người khác trước',
    lastManager: 'Bạn là người quản lí cuối cùng. Giao quyền Quản lí nhóm cho người khác trước',
  },
  /** bỏ người khác khỏi nhóm */
  remove: {
    owner: 'Không bỏ được chủ nhóm',
    lastManager: 'Không bỏ được người quản lí cuối cùng',
  },
  /** duyệt yêu cầu rời nhóm của người khác */
  approveLeave: {
    owner: (name: string) => `${name} là chủ nhóm`,
    lastManager: (name: string) => `${name} là người quản lí cuối cùng`,
  },
} as const;

/**
 * Một thành viên có rời / bị bỏ khỏi nhóm được không. Nhóm luôn phải còn chủ nhóm và ít nhất một người có quyền Quản lí nhóm.
 * @param member        isOwner: là chủ nhóm · isManager: vai trò có quyền Quản lí nhóm
 * @param managerCount  số thành viên có quyền Quản lí nhóm (tính cả người này)
 * @returns             lí do chặn, null = rời / bỏ được
 */
export function memberBlock(member: { isOwner: boolean; isManager: boolean }, managerCount: number): MemberBlock | null {
  if (member.isOwner) return 'owner';
  if (member.isManager && managerCount <= 1) return 'lastManager';
  return null;
}

/** Đổi vai trò làm nhóm hết người có quyền Quản lí nhóm (hiện dưới ô Vai trò, cũng là câu báo 422 của API). */
export const LAST_MANAGER_ROLE_MESSAGE = 'Nhóm phải còn ít nhất một người có quyền Quản lí nhóm.';

/**
 * Đổi vai trò có làm nhóm hết người quản lí không: người quản lí cuối cùng đổi sang vai trò không có quyền Quản lí nhóm.
 * @param member           isManager: vai trò hiện tại có quyền Quản lí nhóm
 * @param newRoleIsManager vai trò mới có quyền Quản lí nhóm
 * @param managerCount     số thành viên có quyền Quản lí nhóm (tính cả người này)
 * @returns                true = không đổi được
 */
export function roleChangeLeavesNoManager(member: { isManager: boolean }, newRoleIsManager: boolean, managerCount: number): boolean {
  return member.isManager && !newRoleIsManager && managerCount <= 1;
}

/**
 * Vai trò cho người mới vào khi không ai chọn sẵn (hoặc vai trò đã chọn không còn): vai trò chưa có quyền nào, không có thì vai trò cuối.
 * @param roles  các vai trò của nhóm, theo thứ tự ở thẻ Thiết lập (nhóm luôn có ít nhất một vai trò)
 * @returns      id vai trò
 */
export function defaultJoinRoleId(roles: readonly { id: string; permissions: readonly unknown[] }[]): string {
  return (roles.find((role) => role.permissions.length === 0) ?? roles[roles.length - 1]!).id;
}

/* ---------- Bầu chủ nhóm (docs 08): chủ nhóm bị xóa tài khoản ---------- */

/** Bầu mở trong 1 ngày. */
export const OWNER_VOTE_HOURS = 24;

/**
 * Người làm chủ nhóm khi chốt bầu: nhiều phiếu nhất; hòa (kể cả không ai bầu: mọi người 0 phiếu) thì bốc ngẫu nhiên trong số người hòa.
 * @param memberIds  các thành viên (ứng viên), ít nhất 1
 * @param votes      phiếu: người được bầu của từng phiếu (phiếu cho người không còn ở nhóm bị bỏ qua)
 * @param random     số ngẫu nhiên trong [0, 1) (Math.random; test truyền số cố định)
 * @returns          id người làm chủ nhóm
 */
export function ownerVoteWinner(memberIds: readonly string[], votes: readonly string[], random: number): string {
  const tally = new Map(memberIds.map((memberId) => [memberId, 0]));
  for (const candidateId of votes) {
    const count = tally.get(candidateId);
    if (count !== undefined) tally.set(candidateId, count + 1);
  }
  const top = Math.max(...tally.values());
  const tied = memberIds.filter((memberId) => tally.get(memberId) === top);
  const winner = tied[Math.min(tied.length - 1, Math.floor(random * tied.length))];
  if (winner === undefined) throw new Error('ownerVoteWinner: nhóm không có thành viên');
  return winner;
}
