/* Luật điền thông tin cho nhóm (docs 08, mục Hồ sơ Tôi và điền thông tin cho nhóm):
   giá trị có hợp với trường của nhóm không, kiểm giá trị tự điền, gợi ý giá trị lần đầu điền (suggestInfo của bản mẫu), trường bắt buộc còn thiếu. */
import type { ProfileFieldKind } from '../aux-schema/profile--fields';
import {
  INFO_FILE_FORMATS,
  INFO_FILE_FORMAT_KEYS,
  INFO_FILE_MAX_MB_LIMIT,
  isChoiceInfoKind,
  profileKindOfInfoField,
  type InfoFileFormat,
  type TeamInfoFieldKind,
} from '../aux-schema/teams--info-fields';
import { PROFILE_FIELD_MESSAGES, isSimilarFieldName, normalizeProfileValue, profileValueError } from './profile--fields';
import { fileExtension } from './sources';

/** Câu báo khi điền thông tin cho nhóm (hiện dưới ô, câu lỗi của API). */
export const MEMBER_INFO_RULE_MESSAGES = {
  chooseOption: 'Chọn một lựa chọn.',
  pickValue: 'Chọn một giá trị, hoặc thêm mới.',
  fileType: (acceptText: string) => `Chỉ nhận ${acceptText}.`,
  fileTooBig: (maxMB: number) => `Tệp lớn hơn ${maxMB} MB.`,
} as const;

/** Định dạng, dung lượng một trường Tệp nhận. */
export interface InfoFileRule {
  accept: readonly InfoFileFormat[];
  maxMB: number;
}

/** Trường Tệp ở trang Tôi: mọi định dạng của nguồn, tối đa 50 MB. Cũng là luật của tệp tải lên (trước khi lưu vào đâu). */
export const PROFILE_FILE_RULE: InfoFileRule = { accept: INFO_FILE_FORMAT_KEYS, maxMB: INFO_FILE_MAX_MB_LIMIT };

/** Các nhóm định dạng một trường nhận, theo thứ tự cố định. */
const formatsOf = (accept: readonly InfoFileFormat[]) => INFO_FILE_FORMATS.filter((format) => accept.includes(format.key));

/**
 * Tên các định dạng một trường Tệp nhận (acceptText của bản mẫu).
 * @param accept  các mã định dạng
 * @returns       vd "PDF, Ảnh PNG, JPG"
 */
export function infoFileAcceptText(accept: readonly InfoFileFormat[]): string {
  return formatsOf(accept)
    .map((format) => format.label)
    .join(', ');
}

/**
 * Câu gợi ý dưới khung chọn tệp, dòng phụ của trường Tệp ở thẻ Thiết lập.
 * @param rule  định dạng, dung lượng
 * @returns     vd "PDF, Ảnh PNG, JPG · tối đa 10 MB"
 */
export function infoFileHint(rule: InfoFileRule): string {
  return `${infoFileAcceptText(rule.accept)} · tối đa ${rule.maxMB} MB`;
}

/**
 * Thuộc tính accept của hộp chọn tệp.
 * @param accept  các mã định dạng
 * @returns       vd ".pdf,.png,.jpg,.jpeg"
 */
export function infoFileAcceptAttribute(accept: readonly InfoFileFormat[]): string {
  return formatsOf(accept)
    .flatMap((format) => format.extensions.map((extension) => `.${extension}`))
    .join(',');
}

/**
 * Kiểm một tệp theo định dạng, dung lượng của trường.
 * @param rule  định dạng, dung lượng
 * @param file  tên, cỡ (byte)
 * @returns     câu lỗi; hợp thì null
 */
export function infoFileError(rule: InfoFileRule, file: { name: string; size: number }): string | null {
  const extension = fileExtension(file.name);
  if (!formatsOf(rule.accept).some((format) => (format.extensions as readonly string[]).includes(extension))) {
    return MEMBER_INFO_RULE_MESSAGES.fileType(infoFileAcceptText(rule.accept));
  }
  return file.size > rule.maxMB * 1048576 ? MEMBER_INFO_RULE_MESSAGES.fileTooBig(rule.maxMB) : null;
}

/** Phần của trường nhóm cần để xét giá trị: kiểu, các lựa chọn. */
export interface InfoFieldShape {
  kind: TeamInfoFieldKind;
  options: readonly string[];
}

/**
 * Tách câu trả lời Chọn nhiều (các lựa chọn nối bằng dấu phẩy).
 * @param answer  vd "Sáng, Chiều"
 * @returns       vd ['Sáng', 'Chiều']
 */
export function splitChoiceAnswer(answer: string): string[] {
  return answer
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * Một giá trị có dùng được cho trường của nhóm không: câu chọn thì chữ phải trùng lựa chọn của nhóm
 * (Chọn nhiều: mọi phần cách nhau dấu phẩy đều trùng); kiểu khác luôn được.
 * Nhóm sửa các lựa chọn làm giá trị cũ không còn trùng thì giá trị đó coi như chưa điền.
 * @param field   kiểu, các lựa chọn của trường
 * @param answer  giá trị
 * @returns       true = dùng được
 */
export function fitsInfoField(field: InfoFieldShape, answer: string): boolean {
  if (!isChoiceInfoKind(field.kind)) return true;
  const parts = field.kind === 'multi' ? splitChoiceAnswer(answer) : [answer.trim()];
  return parts.length > 0 && parts.every((part) => field.options.includes(part));
}

/**
 * Chuẩn hóa giá trị tự điền trước khi kiểm và lưu: Chọn nhiều xếp theo thứ tự lựa chọn của nhóm, nối ", ";
 * kiểu khác như hồ sơ Tôi (cắt khoảng trắng; số điện thoại, chuỗi số bỏ khoảng trắng và dấu chấm).
 * @param field   kiểu, các lựa chọn của trường
 * @param answer  giá trị đã gõ / chọn
 * @returns       giá trị đã chuẩn hóa
 */
export function normalizeInfoAnswer(field: InfoFieldShape, answer: string): string {
  if (field.kind === 'multi') {
    const picked = new Set(splitChoiceAnswer(answer));
    return [...field.options.filter((option) => picked.has(option)), ...[...picked].filter((part) => !field.options.includes(part))].join(', ');
  }
  return normalizeProfileValue(profileKindOfInfoField(field.kind), answer);
}

/**
 * Kiểm một giá trị tự điền (đã chuẩn hóa) theo trường của nhóm.
 * @param field   kiểu, các lựa chọn của trường
 * @param answer  giá trị đã chuẩn hóa
 * @returns       câu lỗi; đúng thì null
 */
export function infoAnswerError(field: InfoFieldShape, answer: string): string | null {
  if (isChoiceInfoKind(field.kind)) return answer && fitsInfoField(field, answer) ? null : MEMBER_INFO_RULE_MESSAGES.chooseOption;
  if (!answer) return PROFILE_FIELD_MESSAGES.emptyValue;
  return profileValueError({ kind: profileKindOfInfoField(field.kind), fixedKey: null }, answer);
}

/** Một trường trong hồ sơ, đủ để gợi ý: id, tên, kiểu, các giá trị theo thứ tự (đầu tiên là giá trị chính). */
export interface SuggestProfileField {
  id: string;
  label: string;
  kind: ProfileFieldKind;
  values: readonly { id: string; value: string }[];
}

/** Một chỗ mình đã nối giá trị trong hồ sơ cho trường của nhóm khác (để gợi ý cùng giá trị cho trường cùng tên). */
export interface OtherTeamInfoLink {
  fieldLabel: string;
  fieldKind: TeamInfoFieldKind;
  profileFieldId: string;
  profileValueId: string;
}

/** Gợi ý: một giá trị trong hồ sơ. */
export interface InfoSuggestion {
  profileFieldId: string;
  profileValueId: string;
}

/**
 * Gợi ý một giá trị trong hồ sơ khi điền lần đầu cho một trường của nhóm (docs 08, suggestInfo):
 * 1. trường cùng kiểu, tên gần giống ở nhóm khác đã nối giá trị nào thì lấy giá trị đó;
 * 2. trường cùng kiểu, tên gần giống trong hồ sơ → giá trị đầu tiên dùng được;
 * 3. hồ sơ chỉ có một trường cùng kiểu, và là Số điện thoại / Email → giá trị đầu tiên dùng được
 *    (kiểu khác phải trùng tên, tránh gợi ý CCCD cho Số tài khoản).
 * @param target         trường của nhóm đang điền
 * @param profileFields  các trường trong hồ sơ của mình
 * @param otherLinks     các chỗ đã nối giá trị trong hồ sơ ở nhóm khác, theo thứ tự nhóm
 * @returns              giá trị gợi ý, hoặc null
 */
export function suggestInfoValue(
  target: InfoFieldShape & { label: string },
  profileFields: readonly SuggestProfileField[],
  otherLinks: readonly OtherTeamInfoLink[],
): InfoSuggestion | null {
  const valueOf = (profileFieldId: string, profileValueId: string) =>
    profileFields.find((field) => field.id === profileFieldId)?.values.find((value) => value.id === profileValueId);

  // 1. Nhóm khác đã nối giá trị cho trường cùng kiểu, tên gần giống
  for (const link of otherLinks) {
    if (link.fieldKind !== target.kind || !isSimilarFieldName(link.fieldLabel, target.label)) continue;
    const linked = valueOf(link.profileFieldId, link.profileValueId);
    if (linked && fitsInfoField(target, linked.value)) return { profileFieldId: link.profileFieldId, profileValueId: link.profileValueId };
  }

  // 2, 3. Trường cùng kiểu trong hồ sơ có giá trị dùng được
  const sameKind = profileFields.filter((field) => field.kind === profileKindOfInfoField(target.kind) && field.values.some((value) => fitsInfoField(target, value.value)));
  const picked =
    sameKind.find((field) => isSimilarFieldName(field.label, target.label)) ??
    (sameKind.length === 1 && (target.kind === 'phone' || target.kind === 'email') ? sameKind[0] : undefined);
  const pickedValue = picked?.values.find((value) => fitsInfoField(target, value.value));
  return picked && pickedValue ? { profileFieldId: picked.id, profileValueId: pickedValue.id } : null;
}

/**
 * Các trường bắt buộc chưa điền.
 * @param fields       các trường của nhóm
 * @param answeredIds  id các trường đã điền (giá trị còn dùng được)
 * @returns            các trường bắt buộc còn thiếu, theo thứ tự của nhóm
 */
export function missingRequiredInfoFields<Field extends { id: string; required: boolean }>(fields: readonly Field[], answeredIds: readonly string[]): Field[] {
  return fields.filter((field) => field.required && !answeredIds.includes(field.id));
}
