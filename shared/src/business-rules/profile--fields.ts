/* Luật của hồ sơ Tôi (docs 08): kiểu nào dùng được, kiểm tra giá trị theo kiểu, tên trường không trùng, sửa / xóa trường cố định. */
import type { FixedProfileFieldKey, ProfileFieldKind } from '../aux-schema/profile--fields';
import { PROFILE_FIELD_KINDS } from '../aux-schema/profile--fields';
import { CCCD_PATTERN, PHONE_PATTERN, VALIDATION_MESSAGES, normalizePhone } from '../validators/profile';
import { normalizeText } from './lists--display-text';

/** Kiểu chọn được khi thêm / sửa trường. Tệp mở ở bước Nguồn (khi có chỗ lưu tệp tải lên). */
export const AVAILABLE_PROFILE_FIELD_KINDS: readonly ProfileFieldKind[] = PROFILE_FIELD_KINDS.filter((kind) => kind !== 'file');

/** Câu báo lỗi của hồ sơ (hiện dưới ô nhập, và là câu báo lỗi của API). */
export const PROFILE_FIELD_MESSAGES = {
  emptyValue: 'Nhập giá trị.',
  number: 'Chỉ gồm chữ số.',
  amount: 'Nhập một số, vd 21 hoặc 52,5.',
  date: 'Chọn ngày.',
  emptyLabel: 'Nhập tên trường.',
  duplicateLabel: 'Trang Tôi đã có trường này. Thêm giá trị vào trường đó.',
  kindLocked: 'Trường đã có giá trị, không đổi kiểu được.',
  kindUnavailable: 'Kiểu này chưa dùng được.',
  fixedField: 'Không đổi tên, kiểu hay xóa được trường Số điện thoại, CCCD.',
} as const;

/**
 * Chuẩn hóa giá trị người dùng gõ trước khi kiểm tra và lưu: cắt khoảng trắng đầu cuối;
 * số điện thoại, chuỗi số bỏ khoảng trắng và dấu chấm (vd "0911 234.567" → "0911234567").
 * @param kind   kiểu trường
 * @param value  giá trị đã gõ
 * @returns      giá trị đã chuẩn hóa
 */
export function normalizeProfileValue(kind: ProfileFieldKind, value: string): string {
  const trimmed = value.trim();
  return kind === 'phone' || kind === 'number' ? normalizePhone(trimmed) : trimmed;
}

/**
 * Kiểm tra một giá trị (đã chuẩn hóa) theo kiểu của trường. Trường cố định CCCD theo luật CCCD (12 số, bắt đầu bằng 0).
 * @param field  kiểu và trường cố định (nếu có) của trường
 * @param value  giá trị đã chuẩn hóa
 * @returns      câu lỗi; đúng thì null
 */
export function profileValueError(field: { kind: ProfileFieldKind; fixedKey: FixedProfileFieldKey | null }, value: string): string | null {
  if (!value) return PROFILE_FIELD_MESSAGES.emptyValue;
  if (field.fixedKey === 'cccd') return CCCD_PATTERN.test(value) ? null : VALIDATION_MESSAGES.cccd;
  switch (field.kind) {
    case 'phone':
      return PHONE_PATTERN.test(value) ? null : VALIDATION_MESSAGES.phone;
    case 'number':
      return /^\d+$/.test(value) ? null : PROFILE_FIELD_MESSAGES.number;
    case 'amount':
      return /^-?(\d+|\d{1,3}(\.\d{3})+)([.,]\d+)?$/.test(value.replace(/\s/g, '')) ? null : PROFILE_FIELD_MESSAGES.amount;
    case 'email':
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? null : VALIDATION_MESSAGES.email;
    case 'date':
      return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? null : PROFILE_FIELD_MESSAGES.date;
    default:
      return null;
  }
}

/* Tên trường cùng ý (bỏ dấu, chữ thường), vd SĐT ~ Số điện thoại, Căn cước ~ CCCD, Năm sinh ~ Ngày sinh (như bản mẫu). */
const PROFILE_FIELD_NAME_ALIASES: Readonly<Record<string, string>> = {
  sdt: 'so dien thoai',
  'dien thoai': 'so dien thoai',
  'can cuoc': 'cccd',
  'can cuoc cong dan': 'cccd',
  'nam sinh': 'ngay sinh',
};

/**
 * Khóa so tên trường: bỏ dấu, chữ thường, bỏ kí tự lạ, đổi tên gọi khác về một tên.
 * @param label  tên trường
 * @returns      khóa, vd "SĐT" → "so dien thoai"
 */
export function profileFieldNameKey(label: string): string {
  const key = normalizeText(label).replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  return PROFILE_FIELD_NAME_ALIASES[key] ?? key;
}

/**
 * Hai tên trường có cùng ý không (để báo trùng khi thêm / đổi tên trường).
 * @param firstLabel   tên thứ nhất
 * @param secondLabel  tên thứ hai
 * @returns            true nếu cùng ý, vd "SĐT" và "Số điện thoại"
 */
export function isSameProfileFieldName(firstLabel: string, secondLabel: string): boolean {
  return profileFieldNameKey(firstLabel) === profileFieldNameKey(secondLabel);
}

/**
 * Hai tên trường gần giống nhau không (để gợi ý giá trị khi điền thông tin cho nhóm): cùng ý, hoặc tên này chứa tên kia.
 * @param firstLabel   tên thứ nhất
 * @param secondLabel  tên thứ hai
 * @returns            true nếu gần giống, vd "Năm sinh" và "Ngày sinh", "Số tài khoản" và "Số tài khoản ngân hàng"
 */
export function isSimilarFieldName(firstLabel: string, secondLabel: string): boolean {
  const firstKey = profileFieldNameKey(firstLabel);
  const secondKey = profileFieldNameKey(secondLabel);
  return firstKey === secondKey || firstKey.includes(secondKey) || secondKey.includes(firstKey);
}
