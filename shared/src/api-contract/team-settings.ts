/* HỢP ĐỒNG nhóm API Thiết lập (docs 08, thẻ Thiết lập): vai trò và quyền, thông tin thành viên phải cung cấp.
   Mọi thành viên xem được (đọc qua GET /teams/:teamId: roles, infoFields); thêm, sửa, xóa cần quyền Sửa thiết lập.
   Thêm / sửa / xóa vai trò, bỏ trường: giao diện chờ 10 giây hoàn tác rồi mới gọi (như bản mẫu). Thêm / sửa trường: lưu ngay. */
import { z } from 'zod';
import {
  DEFAULT_INFO_FILE_ACCEPT,
  DEFAULT_INFO_FILE_MAX_MB,
  INFO_FILE_FORMAT_KEYS,
  INFO_FILE_MAX_MB_LIMIT,
  PLACEHOLDER_INFO_FIELD_KINDS,
  TEAM_INFO_FIELD_KINDS,
  isChoiceInfoKind,
} from '../aux-schema/teams--info-fields';
import { TEAM_PERMISSION_IDS } from '../aux-schema/teams--permissions';
import { INFO_FIELD_RULE_MESSAGES, ROLE_RULE_MESSAGES, cleanInfoFieldOptions } from '../business-rules/teams--settings';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const TEAM_SETTINGS_ENDPOINTS = {
  /** POST RoleRequest → TeamRole (201): thêm vai trò, đứng cuối danh sách */
  roles: '/teams/:teamId/roles',
  /** PUT RoleRequest → TeamRole: sửa tên, quyền · DELETE → 204: xóa vai trò không còn ai (nhóm còn ít nhất một vai trò) */
  role: '/teams/:teamId/roles/:roleId',
  /** POST TeamInfoFieldRequest → SaveInfoFieldResponse (201): thêm trường, đứng cuối danh sách */
  infoFields: '/teams/:teamId/info-fields',
  /** PUT TeamInfoFieldRequest → SaveInfoFieldResponse (đã có người điền thì không đổi kiểu được) · DELETE → 204: bỏ trường (giá trị trong hồ sơ của thành viên giữ nguyên, chỉ bỏ liên kết) */
  infoField: '/teams/:teamId/info-fields/:fieldId',
} as const;

/**
 * Đường dẫn API thiết lập, điền sẵn id.
 * @param endpoint  tên đường dẫn trong TEAM_SETTINGS_ENDPOINTS
 * @param ids       teamId, và roleId / fieldId khi đường dẫn có
 * @returns         vd teamSettingsPath('role', { teamId: 't1', roleId: 'r1' }) → '/teams/t1/roles/r1'
 */
export function teamSettingsPath(endpoint: keyof typeof TEAM_SETTINGS_ENDPOINTS, ids: { teamId: string; roleId?: string; fieldId?: string }): string {
  return TEAM_SETTINGS_ENDPOINTS[endpoint].replace(/:(teamId|roleId|fieldId)/g, (_match, name: keyof typeof ids) => encodeURIComponent(ids[name] ?? ''));
}

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Một vai trò của nhóm, theo thứ tự ở thẻ Thiết lập. */
export const TeamRoleSchema = z.object({
  id: z.string(),
  name: z.string(),
  permissions: z.array(z.enum(TEAM_PERMISSION_IDS)),
  /** số người giữ vai trò này (cột Số người, chặn xóa vai trò còn người) */
  memberCount: z.number().int().min(0),
});
export type TeamRole = z.infer<typeof TeamRoleSchema>;

/** Body của POST /teams/:teamId/roles, PUT /teams/:teamId/roles/:roleId (form Thêm / Sửa vai trò). */
export const RoleRequestSchema = z.object({
  name: z.string().trim().min(1, ROLE_RULE_MESSAGES.nameRequired),
  /** các quyền; không chọn quyền nào cũng được (chỉ việc của mình) */
  permissions: z.array(z.enum(TEAM_PERMISSION_IDS)).transform((permissions) => [...new Set(permissions)]),
});
export type RoleRequest = z.input<typeof RoleRequestSchema>;

/** Một trường thông tin nhóm yêu cầu thành viên cung cấp (ngoài Họ tên, Email luôn có). */
export const TeamInfoFieldSchema = z.object({
  id: z.string(),
  label: z.string(),
  kind: z.enum(TEAM_INFO_FIELD_KINDS),
  required: z.boolean(),
  /** mô tả ngắn; không có: '' */
  help: z.string(),
  /** chữ gợi ý trong ô trả lời (kiểu gõ chữ); không có: '' */
  placeholder: z.string(),
  /** các lựa chọn (Chọn một / Chọn nhiều); kiểu khác: [] */
  options: z.array(z.string()),
  /** Tệp: các định dạng nhận; kiểu khác: [] */
  accept: z.array(z.enum(INFO_FILE_FORMAT_KEYS)),
  /** Tệp: dung lượng tối đa mỗi tệp (MB); kiểu khác: mặc định 10 */
  maxMB: z.number().int(),
  /** số người đã điền trường này (thành viên, người đang xin vào); có người điền thì không đổi kiểu được */
  answerCount: z.number().int().min(0),
});
export type TeamInfoField = z.infer<typeof TeamInfoFieldSchema>;

/** Body của POST / PUT trường (form Thêm / Sửa trường). Máy chủ chỉ giữ cài đặt hợp với kiểu (chữ gợi ý, các lựa chọn, định dạng và dung lượng tệp). */
export const TeamInfoFieldRequestSchema = z
  .object({
    label: z.string().trim().min(1, INFO_FIELD_RULE_MESSAGES.labelRequired),
    kind: z.enum(TEAM_INFO_FIELD_KINDS),
    required: z.boolean(),
    help: z.string().trim(),
    placeholder: z.string().trim(),
    options: z.array(z.string()),
    accept: z.array(z.enum(INFO_FILE_FORMAT_KEYS)).default([...DEFAULT_INFO_FILE_ACCEPT]),
    maxMB: z.number().default(DEFAULT_INFO_FILE_MAX_MB),
  })
  .superRefine((fieldInput, context) => {
    // Tệp: ít nhất một định dạng, dung lượng từ 1 đến 50 MB
    if (fieldInput.kind === 'file') {
      if (!fieldInput.accept.length) context.addIssue({ code: 'custom', path: ['accept'], message: INFO_FIELD_RULE_MESSAGES.acceptMin });
      if (!Number.isInteger(fieldInput.maxMB) || fieldInput.maxMB < 1 || fieldInput.maxMB > INFO_FILE_MAX_MB_LIMIT) {
        context.addIssue({ code: 'custom', path: ['maxMB'], message: INFO_FIELD_RULE_MESSAGES.maxMbRange });
      }
    }

    // Chọn một / Chọn nhiều: ít nhất 2 lựa chọn, không có dấu phẩy (Chọn nhiều lưu nối bằng dấu phẩy)
    if (!isChoiceInfoKind(fieldInput.kind)) return;
    const options = cleanInfoFieldOptions(fieldInput.options);
    if (options.length < 2) context.addIssue({ code: 'custom', path: ['options'], message: INFO_FIELD_RULE_MESSAGES.optionsMin });
    else if (options.some((option) => option.includes(','))) context.addIssue({ code: 'custom', path: ['options'], message: INFO_FIELD_RULE_MESSAGES.optionComma });
  })
  .transform((fieldInput) => ({
    ...fieldInput,
    placeholder: PLACEHOLDER_INFO_FIELD_KINDS.includes(fieldInput.kind) ? fieldInput.placeholder : '',
    options: isChoiceInfoKind(fieldInput.kind) ? cleanInfoFieldOptions(fieldInput.options) : [],
    // Tệp: định dạng theo thứ tự cố định, bỏ trùng
    accept: fieldInput.kind === 'file' ? INFO_FILE_FORMAT_KEYS.filter((format) => fieldInput.accept.includes(format)) : [],
    maxMB: fieldInput.kind === 'file' ? fieldInput.maxMB : DEFAULT_INFO_FILE_MAX_MB,
  }));
export type TeamInfoFieldRequest = z.input<typeof TeamInfoFieldRequestSchema>;

/** Trả về từ POST / PUT trường: trường đã lưu, số thành viên đang thiếu thông tin bắt buộc (báo sau khi lưu). */
export const SaveInfoFieldResponseSchema = z.object({ field: TeamInfoFieldSchema, missingMemberCount: z.number().int().min(0) });
export type SaveInfoFieldResponse = z.infer<typeof SaveInfoFieldResponseSchema>;

/* ---------- Câu thông báo ---------- */

export const TEAM_SETTINGS_MESSAGES = {
  /** POST role thành công (hết 10 giây hoàn tác) */
  roleAdded: (name: string) => `Đã thêm vai trò ${name}.`,
  /** PUT role thành công */
  roleSaved: (name: string) => `Đã sửa vai trò ${name}.`,
  /** DELETE role thành công */
  roleDeleted: (name: string) => `Đã xóa vai trò ${name}.`,
  /** POST trường thành công */
  fieldAdded: 'Đã thêm trường.',
  /** PUT trường thành công */
  fieldSaved: 'Đã lưu trường.',
  /** sau khi thêm / sửa trường: còn thành viên thiếu thông tin bắt buộc */
  membersMissing: (count: number) => `${count} thành viên đang thiếu thông tin.`,
  /** DELETE trường thành công (hết 10 giây hoàn tác) */
  fieldRemoved: (label: string) => `Đã bỏ trường ${label}.`,
  /** Vai trò không có trong nhóm (404) */
  roleNotFound: 'Không có vai trò này.',
  /** Trường không có trong nhóm (404) */
  fieldNotFound: 'Không có trường này.',
  /** Đổi kiểu trường đã có người điền (422) */
  kindLocked: INFO_FIELD_RULE_MESSAGES.kindLocked,
  /** Tên vai trò trùng (422) */
  roleNameTaken: ROLE_RULE_MESSAGES.nameTaken,
  /** Bỏ Quản lí nhóm ở vai trò quản lí cuối cùng còn người (422) */
  lastManager: ROLE_RULE_MESSAGES.lastManager,
  /** Body sai định dạng (422) */
  422: 'Thông tin chưa hợp lệ.',
} as const;
/* Xóa vai trò còn người / vai trò cuối cùng (422): câu của roleRemoveBlock. */
