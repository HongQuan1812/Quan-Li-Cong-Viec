/* Dữ liệu mẫu: người dùng (theo bản mẫu artifact, USERS và SEED_ADMINS). Seed dev nạp lại mỗi lần bật / restart api.
   Email ghép từ họ tên bỏ dấu (như bản mẫu); bản thật thì email lấy từ tài khoản Google. */
import type { AppRoleId } from '../aux-schema/accounts--roles';

export interface SeedUser {
  id: string;
  name: string;
  email: string;
  role: AppRoleId;
}

/** Người dùng mẫu. Lê Minh Anh là Admin, còn lại là Người dùng. */
export const SEED_USERS: readonly SeedUser[] = [
  { id: 'u1', name: 'Lê Minh Anh', email: 'leminhanh@gmail.com', role: 'admin' },
  { id: 'u2', name: 'Trần Thị Hạnh', email: 'tranthihanh@gmail.com', role: 'user' },
  { id: 'u3', name: 'Nguyễn Văn Khoa', email: 'nguyenvankhoa@gmail.com', role: 'user' },
  { id: 'u4', name: 'Phạm Thu Trang', email: 'phamthutrang@gmail.com', role: 'user' },
  { id: 'u5', name: 'Võ Quốc Huy', email: 'voquochuy@gmail.com', role: 'user' },
  { id: 'u6', name: 'Đặng Ngọc Mai', email: 'dangngocmai@gmail.com', role: 'user' },
  { id: 'u7', name: 'Bùi Gia Bảo', email: 'buigiabao@gmail.com', role: 'user' },
  { id: 'u8', name: 'Hồ Thanh Tâm', email: 'hothanhtam@gmail.com', role: 'user' },
  { id: 'u9', name: 'Ngô Minh Châu', email: 'ngominhchau@gmail.com', role: 'user' },
  { id: 'u10', name: 'Lý Quốc Bảo', email: 'lyquocbao@gmail.com', role: 'user' },
  { id: 'u11', name: 'Đỗ Thùy Linh', email: 'dothuylinh@gmail.com', role: 'user' },
  { id: 'u12', name: 'Huỳnh Gia Khang', email: 'huynhgiakhang@gmail.com', role: 'user' },
  { id: 'u13', name: 'Mai Thanh Hương', email: 'maithanhhuong@gmail.com', role: 'user' },
  { id: 'u14', name: 'Trịnh Văn Phúc', email: 'trinhvanphuc@gmail.com', role: 'user' },
  { id: 'u15', name: 'Phan Ngọc Ánh', email: 'phanngocanh@gmail.com', role: 'user' },
  { id: 'u16', name: 'Vũ Hoàng Nam', email: 'vuhoangnam@gmail.com', role: 'user' },
];

/* JUST FOR DEMO: START · đăng nhập thử mà không chọn ai thì vào tài khoản này (Admin, có ở nhiều nhóm nhất) */
export const DEFAULT_DEMO_USER_ID = 'u1';
/* JUST FOR DEMO: END */
