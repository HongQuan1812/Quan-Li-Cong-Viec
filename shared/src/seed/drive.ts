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

/* JUST FOR DEMO: START · bản giả dev-google-drive: Drive mẫu mà mọi tài khoản bản giả cùng thấy ở Picker giả lập (DRIVE_FILES của bản mẫu).
   Bản thật: tệp thật trên Drive của từng người, chọn bằng Google Picker */
export interface DemoDriveFileSeed {
  /** id tệp trên Drive mẫu */
  id: string;
  name: string;
  mimeType: string;
  /** thư mục hiện ở Picker giả lập */
  folder: string;
  /** lần sửa cuối trên Drive, giờ Việt Nam */
  modifiedAt: string;
  /** nội dung: tệp trong api/prisma/seed-files (seed chép lên máy chủ, thư mục demo-drive); tệp đã xóa khỏi Drive: null */
  content: string | null;
}

/** Tệp Drive mẫu gd1–gd8 (gd1–gd5 mượn nội dung tệp gốc mẫu như bản mẫu); gd8 đã bị xóa khỏi Drive (không hiện ở Picker, nguồn dùng nó thành Mất tệp). */
export const DEMO_DRIVE_FILES: readonly DemoDriveFileSeed[] = [
  { id: 'gd1', name: 'Kết luận giao ban tuần 48.pdf', mimeType: 'application/pdf', folder: 'My Drive › Phòng Đào tạo › Giao ban', modifiedAt: '2026-11-23T11:02', content: 'df1.pdf' },
  {
    id: 'gd2',
    name: 'Phân công tuần 48.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    folder: 'My Drive › Phòng Đào tạo › Giao ban',
    modifiedAt: '2026-11-23T11:05',
    content: 'df2.xlsx',
  },
  { id: 'gd3', name: 'Ghi âm họp phòng 27-11.m4a', mimeType: 'audio/mp4', folder: 'My Drive › Ghi âm', modifiedAt: '2026-11-27T10:40', content: 'df3.m4a' },
  {
    id: 'gd4',
    name: 'Kết luận công tác học vụ.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    folder: 'My Drive › Phòng Đào tạo',
    modifiedAt: '2026-11-18T15:20',
    content: 'df4.docx',
  },
  { id: 'gd5', name: 'Ảnh tin nhắn Trưởng phòng.jpg', mimeType: 'image/jpeg', folder: 'My Drive › Ảnh chụp', modifiedAt: '2026-11-29T20:11', content: 'df5.jpg' },
  {
    id: 'gd6',
    name: 'Kế hoạch đào tạo năm học 2027.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    folder: 'My Drive › Phòng Đào tạo',
    modifiedAt: '2026-12-04T16:10',
    content: 'gd6.docx',
  },
  {
    id: 'gd7',
    name: 'Danh sách sinh viên xét tốt nghiệp.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    folder: 'Được chia sẻ với tôi',
    modifiedAt: '2026-12-03T14:45',
    content: 'gd7.xlsx',
  },
  { id: 'gd8', name: 'Biên bản họp khoa Luật Dân sự 20-11.pdf', mimeType: 'application/pdf', folder: 'My Drive › Biên bản', modifiedAt: '2026-11-20T17:30', content: null },
];
/* JUST FOR DEMO: END */
