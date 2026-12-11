/* Luật của nhóm (docs 08): mã nhóm sau dấu #, tên + mã không trùng, vai trò sẵn có của nhóm mới, tìm nhóm công khai. */
import type { TeamPermission } from '../aux-schema/teams--permissions';
import { normalizeText } from './lists--display-text';
import { ALL_TEAM_PERMISSIONS } from './teams--permissions';

/** Mã nhóm: 3–10 chữ cái (có dấu được) hoặc số, không khoảng trắng, không kí hiệu. */
export const TEAM_TAG_PATTERN = /^[\p{L}\p{N}]{3,10}$/u;

/** Gõ ít nhất bấy nhiêu kí tự mới tìm nhóm công khai. */
export const TEAM_SEARCH_MIN_LENGTH = 2;

/** Câu báo khi ô của form nhóm sai. */
export const TEAM_FIELD_MESSAGES = {
  nameRequired: 'Nhập tên nhóm.',
  tagRequired: 'Nhập mã.',
  tagPattern: 'Chỉ chữ cái hoặc số, 3–10 kí tự.',
  tagTaken: (name: string, tag: string) => `Đã có nhóm ${name}#${tag}.`,
} as const;

/**
 * Khóa so trùng tên + mã: không phân biệt hoa thường, bỏ khoảng trắng đầu cuối. Database đặt khóa này duy nhất.
 * @param name  tên nhóm
 * @param tag   mã nhóm
 * @returns     vd "phòng đào tạo#2611"
 */
export function teamNameTagKey(name: string, tag: string): string {
  return `${name.trim().toLowerCase()}#${tag.trim().toLowerCase()}`;
}

/**
 * Mã gợi ý sẵn khi tạo nhóm: 4 số ngẫu nhiên. Trùng (rất hiếm) thì máy chủ báo, người dùng đổi mã.
 * @returns  vd "4821"
 */
export function suggestTeamTag(): string {
  return String(1000 + Math.floor(Math.random() * 9000));
}

/** Một vai trò sẵn có của nhóm mới. */
export interface DefaultTeamRole {
  name: string;
  permissions: readonly TeamPermission[];
}

/** Vai trò sẵn có của nhóm mới: Trưởng nhóm (người tạo, đủ mọi quyền), Thành viên. Nhóm sửa, thêm, xóa tùy ý. */
export const DEFAULT_TEAM_ROLES: readonly DefaultTeamRole[] = [
  { name: 'Trưởng nhóm', permissions: ALL_TEAM_PERMISSIONS },
  { name: 'Thành viên', permissions: ['invite', 'viewMembers', 'create', 'postNews'] },
];

/**
 * Tách chữ gõ ở ô tìm nhóm: "tên", "tên#mã" hoặc "#mã" (máy chủ tìm nhóm công khai trong database theo hai phần này).
 * @param typed  chữ gõ (chưa chuẩn hóa)
 * @returns      name: phần tên đã chuẩn hóa (tên nhóm phải chứa) · tag: phần mã đã chuẩn hóa (mã phải bắt đầu bằng); không gõ # thì null
 */
export function teamSearchParts(typed: string): { name: string; tag: string | null } {
  const [namePart = '', tagPart] = normalizeText(typed).split('#');
  return { name: namePart.trim(), tag: tagPart === undefined ? null : tagPart.trim() };
}

/**
 * Nhóm có khớp chữ gõ ở ô tìm nhóm không: tên chứa phần tên, mã bắt đầu bằng phần mã (teamSearchParts); không phân biệt hoa thường, dấu.
 * @param team   tên, mã của nhóm
 * @param typed  chữ gõ (chưa chuẩn hóa)
 * @returns      true nếu khớp
 */
export function teamMatchesSearch(team: { name: string; tag: string }, typed: string): boolean {
  const parts = teamSearchParts(typed);
  return normalizeText(team.name).includes(parts.name) && (parts.tag === null || normalizeText(team.tag).startsWith(parts.tag));
}

/**
 * Chữ gõ để tìm nhóm công khai mình chưa ở: phải đủ tên và mã dạng "Tên #mã" (gõ đại vài chữ không ra nhóm của người khác).
 * @param typed  chữ gõ (chưa chuẩn hóa)
 * @returns      tên, mã đã chuẩn hóa (nhóm phải có tên, mã bằng đúng); thiếu tên hoặc mã thì null (không tìm)
 */
export function publicTeamSearchKey(typed: string): { name: string; tag: string } | null {
  const parts = teamSearchParts(typed);
  return parts.name && parts.tag ? { name: parts.name, tag: parts.tag } : null;
}

/**
 * Cách vào, ra nhóm bằng chữ (khung Thông tin nhóm).
 * @param team  nhóm có duyệt lúc vào / lúc ra không
 * @returns     "Không" · "Lúc vào" · "Lúc ra" · "Lúc vào, lúc ra"
 */
export function joinModeText(team: { approveIn: boolean; approveOut: boolean }): string {
  if (!team.approveIn && !team.approveOut) return 'Không';
  if (team.approveIn && team.approveOut) return 'Lúc vào, lúc ra';
  return team.approveIn ? 'Lúc vào' : 'Lúc ra';
}
