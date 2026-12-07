/* Luật của thẻ Thiết lập (docs 08, 03): vai trò (tên không trùng, xóa, giữ người quản lí), thông tin thành viên phải cung cấp (kiểu, các lựa chọn). */
import type { TeamPermission } from '../aux-schema/teams--permissions';
import { TEAM_INFO_FIELD_KINDS, type TeamInfoFieldKind } from '../aux-schema/teams--info-fields';

/** Câu báo của vai trò (hiện dưới ô, lí do ở nút Xóa bị khóa, câu lỗi của API). */
export const ROLE_RULE_MESSAGES = {
  nameRequired: 'Nhập tên vai trò.',
  nameTaken: 'Nhóm đã có vai trò tên này.',
  lastManager: 'Nhóm phải còn ít nhất một vai trò có quyền Quản lí nhóm và có người.',
  hasMembers: (count: number) => `Còn ${count} người giữ vai trò này`,
  lastRole: 'Nhóm phải còn ít nhất một vai trò',
} as const;

/** Câu báo của trường thông tin (hiện dưới ô, câu lỗi của API). */
export const INFO_FIELD_RULE_MESSAGES = {
  labelRequired: 'Nhập tên trường.',
  optionsMin: 'Ít nhất 2 lựa chọn.',
  optionComma: 'Lựa chọn không được có dấu phẩy.',
  kindUnavailable: 'Kiểu Tệp dùng được từ khi có chỗ lưu tệp (bước Nguồn).',
  /** Trường đã có thành viên điền thì không đổi kiểu được (ghi chú dưới ô Kiểu, câu lỗi của API) */
  kindLocked: (answerCount: number) => `${answerCount} thành viên đã điền, không đổi kiểu được.`,
} as const;

/** Kiểu chọn được khi thêm / sửa trường của nhóm. Tệp mở ở bước Nguồn (như hồ sơ Tôi). */
export const AVAILABLE_TEAM_INFO_FIELD_KINDS: readonly TeamInfoFieldKind[] = TEAM_INFO_FIELD_KINDS.filter((kind) => kind !== 'file');

/** Một vai trò kèm số người giữ (đủ để xét luật). */
export interface RoleWithCount {
  id: string;
  name: string;
  permissions: readonly TeamPermission[];
  memberCount: number;
}

/**
 * Nhóm đã có vai trò tên này chưa (không phân biệt hoa thường, bỏ khoảng trắng đầu cuối).
 * @param roles         các vai trò của nhóm
 * @param name          tên muốn đặt
 * @param exceptRoleId  vai trò đang sửa (không so với chính nó)
 * @returns             true = trùng
 */
export function isRoleNameTaken(roles: readonly { id: string; name: string }[], name: string, exceptRoleId?: string): boolean {
  const key = name.trim().toLowerCase();
  return roles.some((role) => role.id !== exceptRoleId && role.name.trim().toLowerCase() === key);
}

/**
 * Sửa quyền của một vai trò có làm nhóm hết người quản lí không: vai trò đang có Quản lí nhóm, bỏ quyền đó,
 * và không vai trò nào khác vừa có Quản lí nhóm vừa có người.
 * @param roles               các vai trò của nhóm, kèm số người
 * @param roleId              vai trò đang sửa
 * @param nextPermissions     quyền mới của vai trò đó
 * @returns                   true = chặn
 */
export function roleEditLeavesNoManager(roles: readonly RoleWithCount[], roleId: string, nextPermissions: readonly TeamPermission[]): boolean {
  const role = roles.find((candidate) => candidate.id === roleId);
  if (!role?.permissions.includes('manage') || nextPermissions.includes('manage')) return false;
  return !roles.some((other) => other.id !== roleId && other.permissions.includes('manage') && other.memberCount > 0);
}

/**
 * Lí do không xóa được một vai trò: còn người giữ, hoặc là vai trò cuối cùng.
 * @param role       vai trò (số người giữ)
 * @param roleCount  số vai trò của nhóm
 * @returns          lí do (hiện ở nút Xóa bị khóa); xóa được thì null
 */
export function roleRemoveBlock(role: { memberCount: number }, roleCount: number): string | null {
  if (role.memberCount > 0) return ROLE_RULE_MESSAGES.hasMembers(role.memberCount);
  if (roleCount <= 1) return ROLE_RULE_MESSAGES.lastRole;
  return null;
}

/**
 * Các lựa chọn người soạn gõ, đã dọn: cắt khoảng trắng, bỏ ô trống, bỏ lựa chọn trùng.
 * @param options  các lựa chọn đã gõ
 * @returns        các lựa chọn dùng được
 */
export function cleanInfoFieldOptions(options: readonly string[]): string[] {
  return [...new Set(options.map((option) => option.trim()).filter(Boolean))];
}
