/* Kiểm tra dữ liệu tài khoản, hồ sơ: họ tên, CCCD, số điện thoại, email; che CCCD. */

/** Câu báo lỗi khi họ tên, CCCD, số điện thoại, email không hợp lệ (hiện dưới ô nhập). */
export const VALIDATION_MESSAGES = {
  fullName: 'Nhập đầy đủ họ và tên.',
  email: 'Nhập đúng địa chỉ email, ví dụ ten@gmail.com.',
  cccd: 'Số CCCD gồm đúng 12 chữ số và bắt đầu bằng 0.',
  phone: 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.',
} as const;

/** CCCD: đúng 12 chữ số, bắt đầu bằng 0. */
export const CCCD_PATTERN = /^0\d{11}$/;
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

/**
 * Che số CCCD để hiện mặc định (CCCD là dữ liệu nhạy cảm): chỉ hiện 4 số cuối.
 * @param cccd  số CCCD đầy đủ; null hoặc rỗng nếu chưa có
 * @returns     vd "••••••••1234"; chưa có CCCD thì null
 */
export function maskCccd(cccd: string | null): string | null {
  if (!cccd) return null;
  return '•'.repeat(Math.max(0, cccd.length - 4)) + cccd.slice(-4);
}
