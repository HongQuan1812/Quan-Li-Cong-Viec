/* Kiểm tra dữ liệu tài khoản, hồ sơ: họ tên, số điện thoại, email.
   Ô họ tên, SĐT (schema Zod) dùng chung cho Quản lí tài khoản, trang Tôi, màn Bổ sung thông tin. */
import { z } from 'zod';

/** Câu báo lỗi khi họ tên, số điện thoại, email không hợp lệ (hiện dưới ô nhập). */
export const VALIDATION_MESSAGES = {
  fullName: 'Nhập đầy đủ họ và tên.',
  email: 'Nhập đúng địa chỉ email, ví dụ ten@gmail.com.',
  phone: 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.',
} as const;

/** Số điện thoại (đã bỏ khoảng trắng, dấu chấm): 10–11 chữ số, bắt đầu bằng 0; nhận cả số bàn, vd 02838291234. */
export const PHONE_PATTERN = /^0\d{9,10}$/;

/**
 * Kiểm tra họ và tên đã đầy đủ chưa.
 * @param name  họ và tên, vd "Lê Minh Anh"
 * @returns     true nếu có từ 2 chữ trở lên (bỏ khoảng trắng đầu và cuối)
 */
export function isFullName(name: string): boolean {
  return name.trim().split(/\s+/).filter(Boolean).length >= 2;
}

/**
 * Bỏ khoảng trắng, dấu chấm trong số điện thoại người dùng gõ, vd "028 3829.1234" → "02838291234".
 * @param phone  số điện thoại đã gõ
 * @returns      chỉ còn chữ số (và kí tự lạ nếu có, để kiểm tra báo sai)
 */
export function normalizePhone(phone: string): string {
  return phone.replace(/[\s.]/g, '');
}

/** Ô họ tên: bắt buộc, ít nhất 2 chữ, gộp khoảng trắng thừa. */
export const FullNameInputSchema = z
  .string()
  .trim()
  .transform((name) => name.replace(/\s+/g, ' '))
  .refine(isFullName, VALIDATION_MESSAGES.fullName);

/** Ô số điện thoại không bắt buộc: bỏ khoảng trắng, dấu chấm; "" = không có, có nhập thì đúng định dạng. */
export const OptionalPhoneInputSchema = z
  .string()
  .transform(normalizePhone)
  .refine((phoneText) => phoneText === '' || PHONE_PATTERN.test(phoneText), VALIDATION_MESSAGES.phone);
