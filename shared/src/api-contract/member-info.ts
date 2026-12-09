/* HỢP ĐỒNG nhóm API Thông tin thành viên (docs 08, mục Hồ sơ Tôi và điền thông tin cho nhóm): điền thông tin của mình cho nhóm, xem thông tin một thành viên.
   Mỗi trường của nhóm một câu trả lời, một trong hai nguồn: Tự điền (chỉ lưu cho nhóm này) · Từ trang Tôi (nối tới một giá trị trong hồ sơ; sửa ở hồ sơ thì nhóm thấy giá trị mới, xóa thì thành thiếu).
   Lưu ngay (docs 09: điền thông tin không chờ 10 giây). Thông tin người khác không ai sửa được. Điền để vào nhóm: gửi kèm POST /teams/:teamId/join. */
import { z } from 'zod';
import { MEMBER_INFO_SOURCES } from '../aux-schema/teams--info-fields';
import { SourceFileSchema } from './files';
import { TeamInfoFieldSchema } from './team-settings';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const MEMBER_INFO_ENDPOINTS = {
  /** GET → MemberInfoSheet: thông tin của mình cho nhóm, kèm gợi ý. Thành viên, người được mời, người đang xin vào, hoặc nhóm công khai (điền trước khi tham gia).
      PUT multipart (MEMBER_INFO_FORM_PARTS: SaveMemberInfoRequest, tệp tự điền mới ở memberInfoFilePart) → MemberInfoSheet: lưu (thành viên) */
  mine: '/teams/:teamId/my-info',
  /** GET ?showCccd=true → MemberInfoSheet: thông tin một thành viên (quyền Xem thông tin thành viên hoặc Quản lí nhóm),
      hoặc người đang xin vào (quyền Duyệt thành viên hoặc Quản lí nhóm). CCCD che, showCccd=true thì trả số đủ */
  member: '/teams/:teamId/members/:userId/info',
} as const;

/**
 * Đường dẫn API thông tin thành viên, điền sẵn id.
 * @param endpoint  tên đường dẫn trong MEMBER_INFO_ENDPOINTS
 * @param ids       teamId, và userId khi đường dẫn có
 * @returns         vd memberInfoPath('member', { teamId: 't1', userId: 'u2' }) → '/teams/t1/members/u2/info'
 */
export function memberInfoPath(endpoint: keyof typeof MEMBER_INFO_ENDPOINTS, ids: { teamId: string; userId?: string }): string {
  return MEMBER_INFO_ENDPOINTS[endpoint].replace(/:(teamId|userId)/g, (_match, name: keyof typeof ids) => encodeURIComponent(ids[name] ?? ''));
}

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Câu trả lời một trường. */
export const MemberInfoAnswerSchema = z.object({
  /** giá trị: ngày 'YYYY-MM-DD', Chọn nhiều nối ", "; CCCD đang che thì đã che, vd "••••••••0137" */
  value: z.string(),
  /** nhãn của giá trị trong hồ sơ, vd 'Cá nhân'; tự điền: '' */
  note: z.string(),
  /** true: value là CCCD đã che */
  masked: z.boolean(),
  /** trường Tệp: tệp (value là tên tệp); kiểu khác: null */
  file: SourceFileSchema.nullable(),
  /** nguồn giá trị; thông tin người khác: null (chỉ chính chủ biết lấy từ đâu) */
  source: z.enum(MEMBER_INFO_SOURCES).nullable(),
  /** Từ trang Tôi (thông tin của mình): trường, giá trị trong hồ sơ; còn lại null */
  profileFieldId: z.string().nullable(),
  profileValueId: z.string().nullable(),
  profileFieldLabel: z.string().nullable(),
});
export type MemberInfoAnswer = z.infer<typeof MemberInfoAnswerSchema>;

/** Gợi ý một giá trị trong hồ sơ cho trường mình chưa điền (docs 08, Gợi ý giá trị). */
export const MemberInfoSuggestionSchema = z.object({ profileFieldId: z.string(), profileValueId: z.string() });

/** Thông tin một người cho một nhóm, như một lá đơn: Họ tên, Email luôn có, rồi các trường của nhóm. */
export const MemberInfoSheetSchema = z.object({
  team: z.object({ id: z.string(), name: z.string() }),
  user: z.object({ id: z.string(), name: z.string(), email: z.string() }),
  /** các trường của nhóm, theo thứ tự ở thẻ Thiết lập */
  fields: z.array(TeamInfoFieldSchema),
  /** câu trả lời theo id trường; trường chưa điền (hoặc giá trị không còn dùng được) thì không có */
  answers: z.record(z.string(), MemberInfoAnswerSchema),
  /** gợi ý cho các trường mình chưa điền, theo id trường; thông tin người khác: rỗng */
  suggestions: z.record(z.string(), MemberInfoSuggestionSchema),
});
export type MemberInfoSheet = z.infer<typeof MemberInfoSheetSchema>;

/** Câu trả lời gửi lên cho một trường: tự điền (máy chủ kiểm theo kiểu) · từ trang Tôi (id giá trị trong hồ sơ của mình).
    Tự điền trường Tệp: value bỏ qua; tệp mới gửi kèm ở trường multipart memberInfoFilePart(id trường), không gửi tệp mới thì giữ tệp đang nộp. */
export const MemberInfoAnswerInputSchema = z.discriminatedUnion('source', [
  z.object({ source: z.literal('own'), value: z.string() }),
  z.object({ source: z.literal('profile'), profileValueId: z.string().min(1) }),
]);
export type MemberInfoAnswerInput = z.infer<typeof MemberInfoAnswerInputSchema>;

/** Tên các trường của body multipart khi lưu thông tin, tham gia nhóm: 'request' là JSON SaveMemberInfoRequest / JoinTeamRequest; tệp tự điền mới: memberInfoFilePart.
    Tệp chỉ ở trình duyệt tới khi bấm lưu. */
export const MEMBER_INFO_FORM_PARTS = { request: 'request' } as const;

/**
 * Tên trường multipart chứa tệp tự điền mới của một trường kiểu Tệp.
 * @param fieldId  id trường của nhóm
 * @returns        vd 'file:tf-3'
 */
export const memberInfoFilePart = (fieldId: string): string => `file:${fieldId}`;

/** Phần chữ của PUT /teams/:teamId/my-info (và POST /teams/:teamId/join): câu trả lời theo id trường; trường không gửi = bỏ trống. */
export const SaveMemberInfoRequestSchema = z.object({ answers: z.record(z.string(), MemberInfoAnswerInputSchema) });
export type SaveMemberInfoRequest = z.infer<typeof SaveMemberInfoRequestSchema>;

/* ---------- Câu thông báo ---------- */

export const MEMBER_INFO_MESSAGES = {
  /** PUT my-info: đủ trường bắt buộc · còn thiếu */
  saved: 'Đã lưu thông tin.',
  savedMissing: 'Đã lưu. Còn thiếu thông tin bắt buộc.',
  /** Một trường sai (422), vd "SĐT: Chỉ gồm chữ số." */
  fieldInvalid: (label: string, message: string) => `${label}: ${message}`,
  /** Tham gia nhóm mà còn thiếu trường bắt buộc (422) */
  missingRequired: (labels: readonly string[]) => `Còn thiếu ${labels.join(', ')}.`,
  /** Từ trang Tôi: giá trị không có trong hồ sơ của mình (422) */
  valueNotFound: 'Giá trị này không còn trong trang Tôi của bạn.',
  /** Không có nhóm, hoặc không xem được thông tin của mình ở nhóm này (404) */
  404: 'Không có nhóm này, hoặc bạn không ở nhóm này.',
  /** Xem thông tin người không ở nhóm, không xin vào (404) */
  memberNotFound: 'Người này không ở nhóm.',
  /** Thiếu quyền xem thông tin thành viên (403) */
  forbidden: 'Bạn không có quyền xem thông tin thành viên.',
  /** Body sai định dạng (422) */
  422: 'Thông tin chưa hợp lệ.',
} as const;
