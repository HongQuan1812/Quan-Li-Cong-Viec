/* Thông tin thành viên phải cung cấp cho nhóm (docs 08, 02): 10 kiểu = 8 kiểu của hồ sơ Tôi + Chọn một, Chọn nhiều (chỉ ở trường của nhóm).
   Họ tên, Email luôn có, không nằm trong danh sách trường của nhóm. */
import { PROFILE_FIELD_KINDS, PROFILE_FIELD_KIND_LABEL, type ProfileFieldKind } from './profile--fields';

/** Hai kiểu chọn từ danh sách của nhóm. */
export const TEAM_CHOICE_KINDS = ['choice', 'multi'] as const;

/** Kiểu của trường của nhóm. */
export const TEAM_INFO_FIELD_KINDS = [...PROFILE_FIELD_KINDS, ...TEAM_CHOICE_KINDS] as const;
export type TeamInfoFieldKind = (typeof TEAM_INFO_FIELD_KINDS)[number];

/** Tên kiểu hiện trên giao diện. */
export const TEAM_INFO_FIELD_KIND_LABEL: Record<TeamInfoFieldKind, string> = {
  ...PROFILE_FIELD_KIND_LABEL,
  choice: 'Chọn một',
  multi: 'Chọn nhiều',
};

/** Kiểu có chữ gợi ý trong ô trả lời (ô gõ chữ). */
export const PLACEHOLDER_INFO_FIELD_KINDS: readonly TeamInfoFieldKind[] = ['text', 'long', 'amount', 'number', 'phone', 'email'];

/**
 * Kiểu chọn từ danh sách của nhóm không.
 * @param kind  kiểu trường
 * @returns     true với Chọn một, Chọn nhiều
 */
export const isChoiceInfoKind = (kind: TeamInfoFieldKind): kind is (typeof TEAM_CHOICE_KINDS)[number] => kind === 'choice' || kind === 'multi';

/**
 * Kiểu trường trong hồ sơ Tôi nhận được giá trị cho một trường của nhóm: câu chọn lưu vào hồ sơ thành Trả lời ngắn, kiểu khác giữ nguyên.
 * @param kind  kiểu trường của nhóm
 * @returns     kiểu trường trong hồ sơ
 */
export const profileKindOfInfoField = (kind: TeamInfoFieldKind): ProfileFieldKind => (isChoiceInfoKind(kind) ? 'text' : kind);

/** Nguồn giá trị khi điền thông tin cho nhóm: Tự điền (chỉ cho nhóm này) · Từ trang Tôi (nối tới một giá trị trong hồ sơ). */
export const MEMBER_INFO_SOURCES = ['own', 'profile'] as const;
export type MemberInfoSource = (typeof MEMBER_INFO_SOURCES)[number];
