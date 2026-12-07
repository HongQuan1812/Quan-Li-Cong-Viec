/* Trường trong hồ sơ Tôi: các kiểu, hai trường cố định (Số điện thoại, CCCD) ai cũng có, không xóa được (docs 08, 02). */

/** Kiểu của trường trong hồ sơ. Trường của nhóm có thêm Chọn một, Chọn nhiều (lưu vào hồ sơ thành Trả lời ngắn). */
export const PROFILE_FIELD_KINDS = ['text', 'long', 'amount', 'number', 'date', 'phone', 'email', 'file'] as const;
export type ProfileFieldKind = (typeof PROFILE_FIELD_KINDS)[number];

/** Tên kiểu hiện trên giao diện. */
export const PROFILE_FIELD_KIND_LABEL: Record<ProfileFieldKind, string> = {
  text: 'Trả lời ngắn',
  long: 'Trả lời dài',
  amount: 'Số',
  number: 'Chuỗi số',
  date: 'Ngày',
  phone: 'Số điện thoại',
  email: 'Email',
  file: 'Tệp',
};

/** Mã hai trường cố định. */
export const FIXED_PROFILE_FIELD_KEYS = ['phone', 'cccd'] as const;
export type FixedProfileFieldKey = (typeof FIXED_PROFILE_FIELD_KEYS)[number];

/** Hai trường cố định: tạo cùng tài khoản, giá trị không bắt buộc. Bảng Quản lí tài khoản hiện giá trị đầu tiên (giá trị chính ★). */
export const FIXED_PROFILE_FIELDS: Record<FixedProfileFieldKey, { label: string; kind: ProfileFieldKind }> = {
  phone: { label: 'Số điện thoại', kind: 'phone' },
  cccd: { label: 'CCCD', kind: 'number' },
};
