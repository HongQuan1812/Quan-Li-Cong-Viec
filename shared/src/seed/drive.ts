/* Dữ liệu mẫu: tài khoản Google Drive đã kết nối (theo SEED_DRIVE của bản mẫu artifact, js/data/drive-mock.js):
   người thêm hai nguồn Drive mẫu. Kết nối bằng bản giả (dev-google-drive), không có refresh token. */

export interface SeedDriveAccount {
  /** người dùng mẫu đã kết nối */
  userId: string;
  /** email tài khoản Google */
  email: string;
}

/** Tài khoản Drive mẫu: Lê Minh Anh, Nguyễn Văn Khoa. */
export const SEED_DRIVE_ACCOUNTS: readonly SeedDriveAccount[] = [
  { userId: 'u1', email: 'leminhanh@gmail.com' },
  { userId: 'u3', email: 'nguyenvankhoa@gmail.com' },
];
