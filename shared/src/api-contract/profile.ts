/* HỢP ĐỒNG nhóm API hồ sơ Tôi (của chính mình): đường dẫn, dữ liệu gửi / nhận, câu thông báo. Frontend và backend cùng theo file này.
   Hồ sơ gồm các trường, mỗi trường nhiều giá trị (giá trị đầu là giá trị chính ★). Họ tên, Email lấy từ tài khoản (phiên đăng nhập). */
import { z } from 'zod';
import { FIXED_PROFILE_FIELD_KEYS, PROFILE_FIELD_KINDS } from '../aux-schema/profile--fields';
import { PROFILE_FIELD_MESSAGES } from '../business-rules/profile--fields';
import { SourceFileSchema } from './files';
import { FullNameInputSchema, OptionalCccdInputSchema, OptionalPhoneInputSchema } from '../validators/profile';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const PROFILE_ENDPOINTS = {
  /** GET → MyProfile: các trường, giá trị của mình (CCCD che) */
  me: '/profile/me',
  /** PUT UpdateNameRequest → Session: đổi họ tên của mình */
  name: '/profile/me/name',
  /** PUT OnboardingRequest → Session: lưu màn Bổ sung thông tin (họ tên, CCCD, SĐT), đánh dấu đã bổ sung */
  onboarding: '/profile/me/onboarding',
  /** GET → ProfileCccdsResponse: CCCD đầy đủ của mình (bấm "Hiện", hoặc mở hộp Sửa giá trị CCCD) */
  cccds: '/profile/me/cccds',
  /** POST multipart (PROFILE_FORM_PARTS: CreateProfileFieldRequest, tệp của giá trị đầu tiên nếu trường Tệp) → MyProfile: thêm trường (kèm giá trị đầu tiên nếu có) */
  fields: '/profile/me/fields',
  /** PUT UpdateProfileFieldRequest → MyProfile: đổi tên, kiểu (chưa có giá trị mới đổi kiểu được) · DELETE → MyProfile: xóa trường */
  field: '/profile/me/fields/:fieldId',
  /** POST multipart (PROFILE_FORM_PARTS: ProfileValueRequest, tệp nếu trường Tệp) → MyProfile: thêm giá trị vào một trường */
  fieldValues: '/profile/me/fields/:fieldId/values',
  /** PUT multipart (PROFILE_FORM_PARTS: ProfileValueRequest, tệp mới nếu thay tệp) → MyProfile: sửa giá trị, nhãn · DELETE → MyProfile: xóa giá trị */
  value: '/profile/me/values/:valueId',
  /** POST → MyProfile: đặt làm giá trị chính ★ (đưa lên đầu trường) */
  mainValue: '/profile/me/values/:valueId/main',
} as const;

/**
 * Đường dẫn API của một trường trong hồ sơ.
 * @param fieldId  id trường
 * @returns        vd '/profile/me/fields/f-u1-dob'
 */
export function profileFieldPath(fieldId: string): string {
  return PROFILE_ENDPOINTS.field.replace(':fieldId', encodeURIComponent(fieldId));
}

/**
 * Đường dẫn API thêm giá trị vào một trường.
 * @param fieldId  id trường
 * @returns        vd '/profile/me/fields/f-u1-dob/values'
 */
export function profileFieldValuesPath(fieldId: string): string {
  return PROFILE_ENDPOINTS.fieldValues.replace(':fieldId', encodeURIComponent(fieldId));
}

/**
 * Đường dẫn API của một giá trị trong hồ sơ.
 * @param valueId  id giá trị
 * @returns        vd '/profile/me/values/v-u1-d'
 */
export function profileValuePath(valueId: string): string {
  return PROFILE_ENDPOINTS.value.replace(':valueId', encodeURIComponent(valueId));
}

/**
 * Đường dẫn API đặt giá trị chính.
 * @param valueId  id giá trị
 * @returns        vd '/profile/me/values/v-u1-p2/main'
 */
export function profileMainValuePath(valueId: string): string {
  return PROFILE_ENDPOINTS.mainValue.replace(':valueId', encodeURIComponent(valueId));
}

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Một giá trị của trường. */
export const ProfileValueSchema = z.object({
  id: z.string(),
  /** Giá trị dạng chữ (SĐT, chuỗi số chỉ chữ số; ngày 'YYYY-MM-DD'); CCCD thì đã che, vd "••••••••0137" */
  value: z.string(),
  /** Nhãn, vd 'Cá nhân'; '' = không có */
  note: z.string(),
  /** true: value là CCCD đã che (xem số đầy đủ qua PROFILE_ENDPOINTS.cccds) */
  masked: z.boolean(),
  /** trường Tệp: tệp (value là tên tệp); kiểu khác: null */
  file: SourceFileSchema.nullable(),
  /** các nhóm mình đang ở đang dùng giá trị này, cho trường nào (xóa thì nhóm đó thiếu trường này) */
  usedBy: z.array(z.object({ teamId: z.string(), teamName: z.string(), fieldLabel: z.string() })),
});
export type ProfileValue = z.infer<typeof ProfileValueSchema>;

/** Một trường của hồ sơ, giá trị theo thứ tự (đầu tiên là giá trị chính ★). */
export const ProfileFieldSchema = z.object({
  id: z.string(),
  /** 'phone' | 'cccd': trường cố định, không đổi tên / kiểu, không xóa được; null = trường tự thêm */
  fixedKey: z.enum(FIXED_PROFILE_FIELD_KEYS).nullable(),
  label: z.string(),
  kind: z.enum(PROFILE_FIELD_KINDS),
  values: z.array(ProfileValueSchema),
});
export type ProfileField = z.infer<typeof ProfileFieldSchema>;

/** Hồ sơ của mình: các trường theo thứ tự (hai trường cố định đứng đầu). */
export const MyProfileSchema = z.object({ fields: z.array(ProfileFieldSchema) });
export type MyProfile = z.infer<typeof MyProfileSchema>;

/** Trả về từ GET /profile/me/cccds: CCCD đầy đủ theo id giá trị. */
export const ProfileCccdsResponseSchema = z.object({ values: z.record(z.string(), z.string()) });
export type ProfileCccdsResponse = z.infer<typeof ProfileCccdsResponseSchema>;

/** Body của PUT /profile/me/name: họ tên ít nhất 2 chữ, gộp khoảng trắng thừa. */
export const UpdateNameRequestSchema = z.object({ name: FullNameInputSchema });
export type UpdateNameRequest = z.input<typeof UpdateNameRequestSchema>;

/**
 * Body của PUT /profile/me/onboarding (màn Bổ sung thông tin, docs 10): họ tên bắt buộc; CCCD, SĐT không bắt buộc,
 * có nhập thì đúng định dạng như Quản lí tài khoản, "" = giữ giá trị đang có.
 */
export const OnboardingRequestSchema = z.object({ name: FullNameInputSchema, cccd: OptionalCccdInputSchema, phone: OptionalPhoneInputSchema });
export type OnboardingRequest = z.input<typeof OnboardingRequestSchema>;

/** Tên trường: bắt buộc, cắt khoảng trắng. */
const fieldLabel = z.string().trim().min(1, PROFILE_FIELD_MESSAGES.emptyLabel);
/** Kiểu trường. */
const fieldKind = z.enum(PROFILE_FIELD_KINDS);
/** Tên các trường của body multipart khi thêm trường, thêm / sửa giá trị: 'request' là JSON (CreateProfileFieldRequest / ProfileValueRequest),
    'file' là tệp mới của trường Tệp (tệp chỉ ở trình duyệt tới khi bấm lưu). */
export const PROFILE_FORM_PARTS = { request: 'request', file: 'file' } as const;

/** Nhãn của giá trị: không bắt buộc. */
const valueNote = z.string().trim().default('');

/** Phần chữ của POST /profile/me/fields/:fieldId/values, PUT /profile/me/values/:valueId: giá trị (máy chủ kiểm theo kiểu của trường), nhãn.
    Trường Tệp: value bỏ qua (máy chủ lấy tên tệp), phải gửi tệp khi thêm; sửa mà không gửi tệp thì giữ tệp cũ. */
export const ProfileValueRequestSchema = z.object({ value: z.string(), note: valueNote });
export type ProfileValueRequest = z.input<typeof ProfileValueRequestSchema>;

/** Phần chữ của POST /profile/me/fields: tên, kiểu, giá trị đầu tiên ('' = chưa có; có thì kiểm theo kiểu). Trường Tệp: giá trị đầu tiên là tệp gửi kèm (không gửi: chưa có). */
export const CreateProfileFieldRequestSchema = z.object({ label: fieldLabel, kind: fieldKind, firstValue: z.string().default('') });
export type CreateProfileFieldRequest = z.input<typeof CreateProfileFieldRequestSchema>;

/** Body của PUT /profile/me/fields/:fieldId: tên, kiểu. */
export const UpdateProfileFieldRequestSchema = z.object({ label: fieldLabel, kind: fieldKind });
export type UpdateProfileFieldRequest = z.input<typeof UpdateProfileFieldRequestSchema>;

/* ---------- Câu thông báo ---------- */

export const PROFILE_MESSAGES = {
  nameSaved: 'Đã lưu họ tên.',
  /** Lưu màn Bổ sung thông tin */
  onboardingSaved: 'Đã lưu thông tin. Chào mừng bạn!',
  fieldAdded: (label: string) => `Đã thêm trường “${label}” vào trang Tôi.`,
  fieldSaved: 'Đã lưu trường.',
  fieldDeleted: (label: string) => `Đã xóa trường “${label}”.`,
  valueAdded: 'Đã thêm giá trị.',
  valueSaved: 'Đã lưu giá trị.',
  valueDeleted: 'Đã xóa giá trị.',
  mainValueSet: 'Đã đặt làm giá trị chính.',
  /** Không có trường / giá trị này trong hồ sơ của mình (404) */
  404: 'Không có mục này trong hồ sơ của bạn.',
  /** Body sai (422) */
  422: 'Thông tin hồ sơ chưa hợp lệ.',
} as const;
