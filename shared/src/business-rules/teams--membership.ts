/* Luật vào, ra nhóm (docs 08, 03): mời bằng Gmail, vai trò người mới, khi nào phải chờ duyệt, ai không rời / bị bỏ được, đổi vai trò.
   Frontend (khóa nút kèm lí do) và backend (kiểm lại) cùng dùng. */
import type { MemberBlock } from '../aux-schema/teams--requests';

/** Địa chỉ mời vào nhóm: Gmail (tài khoản đăng nhập bằng Google). */
export const TEAM_INVITE_EMAIL_PATTERN = /^[^\s@]+@gmail\.com$/i;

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

/**
 * Vào nhóm có phải chờ duyệt không: nhóm Duyệt lúc vào, trừ khi người mời có quyền Duyệt thành viên (hoặc Quản lí nhóm).
 * @param approveIn          nhóm duyệt lúc vào
 * @param inviterCanApprove  có lời mời và người mời (lúc nhận lời) duyệt được thành viên
 * @returns                  true = gửi yêu cầu chờ duyệt
 */
export function needsJoinReview(approveIn: boolean, inviterCanApprove: boolean): boolean {
  return approveIn && !inviterCanApprove;
}
