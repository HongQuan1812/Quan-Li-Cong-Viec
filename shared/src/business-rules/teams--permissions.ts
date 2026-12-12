/* Luật quyền trong nhóm (docs 03): ai làm được gì ở một nhóm. Frontend (ẩn / khóa nút) và backend (kiểm lại) cùng dùng.
   Ba tầng độc lập: Admin ứng dụng (không có quyền gì thêm trong nhóm) · chủ nhóm (xóa nhóm, chuyển chủ nhóm) · vai trò trong nhóm (14 quyền). */
import { TEAM_PERMISSION_IDS, type TeamPermission } from '../aux-schema/teams--permissions';

/** Quyền của một người ở một nhóm: máy chủ dựng từ database, giao diện dựng từ nhóm API trả về (teamAccessOf). */
export interface TeamAccess {
  /** người này là chủ nhóm */
  isOwner: boolean;
  /** nhóm cá nhân (mỗi người một nhóm, chỉ mình mình) */
  personal: boolean;
  /** quyền của vai trò người này trong nhóm */
  permissions: readonly TeamPermission[];
}

/** Câu báo khi thiếu quyền (403), cũng là lí do hiện ở nút bị khóa. */
export const TEAM_PERMISSION_MESSAGES = {
  manage: 'Bạn cần quyền Quản lí nhóm để làm việc này.',
  owner: 'Chỉ chủ nhóm làm được việc này.',
  invite: 'Bạn cần quyền Mời thành viên để làm việc này.',
  approveMembers: 'Bạn cần quyền Duyệt thành viên để làm việc này.',
  viewMembers: 'Bạn cần quyền Xem thành viên để làm việc này.',
  membersTab: 'Bạn cần quyền Xem thành viên, Mời thành viên hoặc Duyệt thành viên để làm việc này.',
  settings: 'Bạn cần quyền Sửa thiết lập để làm việc này.',
  sources: 'Bạn cần quyền Xem nguồn, Thêm, sửa nguồn hoặc Chia sẻ nguồn để làm việc này.',
} as const;

/**
 * Quyền thật của một người ở nhóm: quyền của vai trò, cộng quyền Quản lí nhóm tạm thời khi người đó là chủ nhóm
 * và nhóm không còn ai có quyền Quản lí nhóm (người quản lí cuối cùng bị xóa tài khoản, docs 03).
 * @param rolePermissions  quyền của vai trò
 * @param isOwner          là chủ nhóm
 * @param managerCount     số thành viên có vai trò mang quyền Quản lí nhóm
 * @returns                quyền dùng để kiểm
 */
export function effectivePermissions(rolePermissions: readonly TeamPermission[], isOwner: boolean, managerCount: number): TeamPermission[] {
  if (isOwner && managerCount === 0 && !rolePermissions.includes('manage')) return [...rolePermissions, 'manage'];
  return [...rolePermissions];
}

/**
 * Vai trò của người này có quyền này không.
 * @param access      quyền của người đó ở nhóm
 * @param permission  mã quyền
 * @returns           true nếu có
 */
export function can(access: TeamAccess, permission: TeamPermission): boolean {
  return access.permissions.includes(permission);
}

/** Sửa nhóm (tên, mã, hiển thị, duyệt vào ra), bỏ người, đổi vai trò: quyền Quản lí nhóm. */
export const canManageTeam = (access: TeamAccess) => can(access, 'manage');

/** Xóa nhóm, chuyển chủ nhóm: chỉ chủ nhóm, không theo vai trò. */
export const canDeleteTeam = (access: TeamAccess) => access.isOwner;
export const canTransferOwner = canDeleteTeam;

/** Mời người vào nhóm: không ở nhóm cá nhân, và quyền Mời thành viên hoặc Quản lí nhóm. */
export const canInvite = (access: TeamAccess) => !access.personal && (can(access, 'invite') || canManageTeam(access));

/** Duyệt yêu cầu vào, rời; hủy mọi lời mời: quyền Duyệt thành viên hoặc Quản lí nhóm. */
export const canApproveMembers = (access: TeamAccess) => can(access, 'approveMembers') || canManageTeam(access);

/** Xem danh sách thành viên: quyền Xem thành viên hoặc Quản lí nhóm. */
export const canViewMembers = (access: TeamAccess) => can(access, 'viewMembers') || canManageTeam(access);

/** Thẻ Thành viên hiện khi xem được thành viên, hoặc mời, duyệt được người vào nhóm. */
export const canMembersTab = (access: TeamAccess) => canViewMembers(access) || canInvite(access) || canApproveMembers(access);

/** Xem thông tin thành viên đã cung cấp: quyền Xem thông tin thành viên hoặc Quản lí nhóm. */
export const canViewInfo = (access: TeamAccess) => can(access, 'viewInfo') || canManageTeam(access);

/** Sửa thẻ Thiết lập (vai trò, thông tin thành viên phải cung cấp): quyền Sửa thiết lập; không có thì chỉ xem. */
export const canEditTeamSettings = (access: TeamAccess) => can(access, 'settings');

/** Vào Kho nguồn: một trong ba quyền nguồn. */
export const canSources = (access: TeamAccess) => can(access, 'viewSources') || can(access, 'editSources') || can(access, 'shareSources');

/** Thẻ Tin tức: nhóm không phải nhóm cá nhân. */
export const hasNews = (access: TeamAccess) => !access.personal;

/** Viết tin, sửa / xóa tin của mình, chia sẻ tin cho nhóm này (docs 11): quyền Đăng tin; tin Cá nhân (nhóm cá nhân) ai cũng đăng được. */
export const canPostNews = (access: TeamAccess) => access.personal || can(access, 'postNews');

/** Xóa tin của người khác, gỡ tin nhóm khác chia sẻ vào (docs 11): quyền Quản lí tin; nhóm cá nhân không có thẻ Tin tức nên không có. */
export const canManageNews = (access: TeamAccess) => hasNews(access) && can(access, 'manageNews');

/** Mọi quyền, theo thứ tự ở form vai trò (vai trò Trưởng nhóm của nhóm mới, nhóm cá nhân). */
export const ALL_TEAM_PERMISSIONS: readonly TeamPermission[] = TEAM_PERMISSION_IDS;
