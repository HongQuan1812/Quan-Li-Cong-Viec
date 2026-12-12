/* JUST FOR DEMO: START · cả file: HỢP ĐỒNG API khôi phục dữ liệu mẫu (nút trong menu tài khoản, chỉ bản dev). Bản thật không có (docs 10). */

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const DEMO_SEED_ENDPOINTS = {
  /** POST → 204: xóa sạch database, tệp tải lên, bản sao lưu trên máy chủ rồi nạp lại dữ liệu mẫu (như restart api dev).
   *  Mọi phiên đăng nhập bị xóa: giao diện đăng nhập thử lại đúng người đang dùng. Không phải bản dev thì 404 */
  reseed: '/dev/reseed',
} as const;

/* ---------- Câu thông báo ---------- */

export const DEMO_SEED_MESSAGES = {
  /** Tên nút, câu ở hộp Hoàn tác */
  action: 'Khôi phục dữ liệu mẫu',
  /** Xong */
  done: 'Đã khôi phục dữ liệu mẫu.',
  /** Không phải bản dev (404) */
  404: 'Chỉ bản dev mới khôi phục được dữ liệu mẫu.',
  /** Seed chạy lỗi, hoặc mất mạng */
  failed: 'Chưa khôi phục được dữ liệu mẫu. Thử lại sau.',
} as const;
/* JUST FOR DEMO: END */
