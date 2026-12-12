/* HỢP ĐỒNG nhóm API Quản lí tài khoản (chỉ Admin): đường dẫn, dữ liệu gửi / nhận, câu thông báo. Frontend và backend cùng theo file này.
   SĐT của tài khoản = giá trị đầu tiên (giá trị chính ★) của trường cố định Số điện thoại ở hồ sơ Tôi (docs 08). */
import { z } from 'zod';
import { APP_ROLE_IDS, APP_ROLE_LABEL } from '../aux-schema/accounts--roles';
import type { ListSortRule } from '../aux-schema/lists';
import { formatPhone } from '../business-rules/lists--display-text';
import type { TableField } from '../business-rules/lists--query';
import { FullNameInputSchema, OptionalPhoneInputSchema, VALIDATION_MESSAGES } from '../validators/profile';
import { ListPageMetaSchema } from './common';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const ACCOUNT_ENDPOINTS = {
  /** GET ?<một trang> (xem listQueryParams() ở common.ts) → AccountsResponse: một trang trong mọi tài khoản,
      cột theo ACCOUNT_LIST_FIELDS.
      POST CreateAccountRequest → Account (201): tạo tài khoản mới */
  list: '/accounts',
  /** PUT UpdateAccountRequest → Account: sửa họ tên, SĐT, vai trò. Email không đổi được.
      DELETE → 204: xóa tài khoản (docs 08, mục Xóa tài khoản); 422 tài khoản của mình */
  account: '/accounts/:userId',
} as const;

/**
 * Đường dẫn API của một tài khoản.
 * @param userId  id tài khoản
 * @returns       vd '/accounts/u2'
 */
export function accountPath(userId: string): string {
  return ACCOUNT_ENDPOINTS.account.replace(':userId', encodeURIComponent(userId));
}

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Một tài khoản trong bảng Quản lí tài khoản. */
export const AccountSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(APP_ROLE_IDS),
  /** chỉ chữ số, vd "0911234567"; null = chưa có */
  phone: z.string().nullable(),
  /** ngày tạo tài khoản, giờ Việt Nam 'YYYY-MM-DDTHH:mm' (cột Tham gia) */
  joinedAt: z.string(),
  /** đã đăng nhập ít nhất một lần (Admin tạo mà chưa đăng nhập: false, cột Tham gia ghi "Chưa đăng nhập") */
  signedIn: z.boolean(),
});
export type Account = z.infer<typeof AccountSchema>;

/** Trả về từ GET /accounts: một trang tài khoản, kèm tổng số tài khoản khớp và lựa chọn lọc. */
export const AccountsResponseSchema = ListPageMetaSchema.extend({ accounts: z.array(AccountSchema) });
export type AccountsResponse = z.infer<typeof AccountsResponseSchema>;

/** Các cột của bảng Quản lí tài khoản. */
export const ACCOUNT_LIST_FIELDS: TableField<Account>[] = [
  { key: 'name', label: 'Họ tên', type: 'text', getValue: (account) => account.name },
  { key: 'email', label: 'Email', type: 'text', getValue: (account) => account.email },
  {
    key: 'role',
    label: 'Vai trò',
    type: 'select',
    getValue: (account) => account.role,
    getLabel: (account) => APP_ROLE_LABEL[account.role],
    options: APP_ROLE_IDS.map((roleId) => ({ value: roleId, label: APP_ROLE_LABEL[roleId] })),
    getOrder: (account) => APP_ROLE_IDS.indexOf(account.role),
  },
  { key: 'phone', label: 'Số điện thoại', type: 'text', getValue: (account) => (account.phone ? formatPhone(account.phone) : null) },
  { key: 'joinedAt', label: 'Tham gia', type: 'datetime', getValue: (account) => account.joinedAt },
];

/** Cột Tham gia: giờ, ngày tạo, hoặc "Chưa đăng nhập". */
export const NOT_SIGNED_IN_LABEL = 'Chưa đăng nhập';

/** Thứ tự bảng tài khoản khi chưa chọn sắp xếp: Tham gia mới nhất lên đầu, cùng lúc thì họ tên A → Z. */
export const ACCOUNT_LIST_DEFAULT_SORTING: ListSortRule[] = [
  { id: 'joinedAt', desc: true },
  { id: 'name', desc: false },
];

/* Các ô dùng chung cho tạo và sửa: họ tên bắt buộc (ít nhất 2 chữ, gộp khoảng trắng thừa); SĐT không bắt buộc
   (gửi "" nếu không có), có nhập thì phải đúng định dạng; SĐT bỏ khoảng trắng, dấu chấm trước khi kiểm tra. */
const accountFields = {
  name: FullNameInputSchema,
  phone: OptionalPhoneInputSchema,
  role: z.enum(APP_ROLE_IDS),
};

/** Body của POST /accounts. Họ tên, email, vai trò bắt buộc; email được đổi về chữ thường. */
export const CreateAccountRequestSchema = z.object({
  ...accountFields,
  email: z.string().trim().toLowerCase().pipe(z.email(VALIDATION_MESSAGES.email)),
});
export type CreateAccountRequest = z.input<typeof CreateAccountRequestSchema>;

/** Body của PUT /accounts/:userId. Không có email: email không đổi được sau khi tạo. */
export const UpdateAccountRequestSchema = z.object(accountFields);
export type UpdateAccountRequest = z.input<typeof UpdateAccountRequestSchema>;

/* ---------- Câu thông báo ---------- */

export const ACCOUNT_MESSAGES = {
  /** POST /accounts thành công (hết 10 giây hoàn tác) */
  created: (name: string) => `Đã tạo tài khoản ${name}.`,
  /** PUT /accounts/:userId thành công */
  saved: (name: string) => `Đã lưu thông tin tài khoản ${name}.`,
  /** DELETE /accounts/:userId thành công (hết 10 giây hoàn tác) */
  deleted: (name: string) => `Đã xóa tài khoản ${name}.`,
  /** Nút Xóa ở tài khoản của mình, DELETE tài khoản của mình (422) */
  deleteSelf: 'Không xóa được tài khoản của chính mình',
  /** Trang Quản lí tài khoản khi không phải Admin */
  adminOnly: 'Chỉ Admin xem được trang này.',
  /** Mọi API của nhóm khi không phải Admin (403) */
  403: 'Bạn không có quyền quản lí tài khoản.',
  /** Không có tài khoản này (404) */
  404: 'Không có tài khoản này.',
  /** POST /accounts: email đã có tài khoản (409) */
  emailTaken: 'Email này đã có tài khoản.',
  /** Body sai định dạng (422) */
  422: 'Thông tin tài khoản chưa hợp lệ.',
} as const;
