/* Các trang của ứng dụng: đường dẫn (vd #/viec-cua-toi), tên hiện trên menu, bước của plan.md làm trang đó. */

/** Trang Đăng nhập, nằm ngoài khung ứng dụng. */
export const LOGIN_PATH = '/dang-nhap';

/** Mã các trang. Thứ tự = thứ tự trên menu. */
export const PAGES = ['myNews', 'myTasks', 'myCalendar', 'myTeams', 'mySources', 'me', 'settings', 'accounts', 'appearance'] as const;
export type Page = (typeof PAGES)[number];

/** Các trang trên thanh menu ngang và dải icon. Cấu hình chỉ nằm trong menu trượt. */
export const BAR_PAGES: readonly Page[] = ['myNews', 'myTasks', 'myCalendar', 'myTeams', 'mySources', 'me'];

/** Các trang mở từ trang Cấu hình (mỗi trang một thẻ), không có mục riêng trên menu. */
export const SETTINGS_PAGES = ['accounts', 'appearance'] as const satisfies readonly Page[];

/** Các trang chỉ Admin thấy (thẻ ở Cấu hình ẩn với Người dùng; mở thẳng đường dẫn thì báo chỉ Admin xem được). */
export const ADMIN_PAGES: readonly Page[] = ['accounts'];

export const PAGE_PATH: Record<Page, string> = {
  myNews: '/tin-cua-toi',
  myTasks: '/viec-cua-toi',
  myCalendar: '/lich-cua-toi',
  myTeams: '/nhom-cua-toi',
  mySources: '/nguon-cua-toi',
  me: '/toi',
  // Các trang trong Cấu hình nằm dưới /cau-hinh, nên mục Cấu hình trên menu sáng khi đang ở các trang này
  settings: '/cau-hinh',
  accounts: '/cau-hinh/tai-khoan',
  appearance: '/cau-hinh/giao-dien',
};

export const PAGE_LABEL: Record<Page, string> = {
  myNews: 'Tin của tôi',
  myTasks: 'Việc của tôi',
  myCalendar: 'Lịch của tôi',
  myTeams: 'Nhóm của tôi',
  mySources: 'Nguồn của tôi',
  me: 'Tôi',
  settings: 'Cấu hình',
  accounts: 'Quản lí tài khoản',
  appearance: 'Giao diện',
};

/** Trang mở ra khi vào app (như bản mẫu). */
export const HOME_PATH = PAGE_PATH.myTasks;
