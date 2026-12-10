/* Các trang của ứng dụng: đường dẫn (vd #/viec-cua-toi), tên hiện trên menu, bước của plan.md làm trang đó. */
import { MY_NEWS_PAGE_PATH, MY_TASKS_PAGE_PATH, NOTIFY_PAGE_PATH } from '@qlcv/shared';

export { taskPagePath } from '@qlcv/shared';

/** Trang Đăng nhập, nằm ngoài khung ứng dụng. */
export const LOGIN_PATH = '/dang-nhap';

/** Màn Bổ sung thông tin lần đầu đăng nhập (docs 10), nằm ngoài khung ứng dụng. */
export const ONBOARDING_PATH = '/bo-sung-thong-tin';

/** Mã các trang. Thứ tự = thứ tự trên menu. */
export const PAGES = ['myNews', 'myTasks', 'myTeams', 'mySources', 'me', 'settings', 'accounts', 'backups', 'appearance', 'notify'] as const;
export type Page = (typeof PAGES)[number];

/** Các trang trên thanh menu ngang và dải icon. Cấu hình chỉ nằm trong menu trượt. */
export const BAR_PAGES: readonly Page[] = ['myNews', 'myTasks', 'myTeams', 'mySources', 'me'];

/** Các trang mở từ trang Cấu hình (mỗi trang một thẻ), không có mục riêng trên menu. */
export const SETTINGS_PAGES = ['accounts', 'backups', 'appearance', 'notify'] as const satisfies readonly Page[];

/** Các trang chỉ Admin thấy (thẻ ở Cấu hình ẩn với Người dùng; mở thẳng đường dẫn thì báo chỉ Admin xem được). */
export const ADMIN_PAGES: readonly Page[] = ['accounts', 'backups'];

export const PAGE_PATH: Record<Page, string> = {
  myNews: MY_NEWS_PAGE_PATH,
  myTasks: MY_TASKS_PAGE_PATH,
  // Trang của từng nhóm nằm dưới /nhom (teamPagePath), nên mục Nhóm của tôi trên menu sáng khi đang ở trang nhóm
  myTeams: '/nhom',
  mySources: '/nguon-cua-toi',
  me: '/toi',
  // Các trang trong Cấu hình nằm dưới /cau-hinh, nên mục Cấu hình trên menu sáng khi đang ở các trang này
  settings: '/cau-hinh',
  accounts: '/cau-hinh/tai-khoan',
  backups: '/cau-hinh/sao-luu',
  appearance: '/cau-hinh/giao-dien',
  notify: NOTIFY_PAGE_PATH,
};

export const PAGE_LABEL: Record<Page, string> = {
  myNews: 'Tin của tôi',
  myTasks: 'Việc của tôi',
  myTeams: 'Nhóm của tôi',
  mySources: 'Nguồn của tôi',
  me: 'Tôi',
  settings: 'Cấu hình',
  accounts: 'Quản lí tài khoản',
  backups: 'Sao lưu',
  appearance: 'Giao diện',
  notify: 'Thông báo',
};

/** Trang mở ra khi vào app (như bản mẫu). */
export const HOME_PATH = PAGE_PATH.myTasks;

/** Các thẻ của trang nhóm, theo thứ tự trên hàng thẻ (như bản mẫu). */
export const TEAM_TABS = ['news', 'tasks', 'members', 'sources', 'settings'] as const;
export type TeamTab = (typeof TEAM_TABS)[number];

/** Đoạn đường dẫn của từng thẻ sau /nhom/<id>; Phân công là trang chính của nhóm (không có đoạn). */
export const TEAM_TAB_SEGMENT: Record<TeamTab, string> = {
  news: 'tin-tuc',
  tasks: '',
  members: 'thanh-vien',
  sources: 'nguon',
  settings: 'thiet-lap',
};

/** Đường dẫn khai báo trong router của trang nhóm. */
export const TEAM_ROUTE = `${PAGE_PATH.myTeams}/:teamId`;

/**
 * Đường dẫn trang của một nhóm.
 * @param teamId  id nhóm
 * @param tab     thẻ đang mở, mặc định Phân công
 * @returns       vd '/nhom/t1', '/nhom/t1/thanh-vien'
 */
export function teamPagePath(teamId: string, tab: TeamTab = 'tasks'): string {
  const segment = TEAM_TAB_SEGMENT[tab];
  return `${PAGE_PATH.myTeams}/${encodeURIComponent(teamId)}${segment ? `/${segment}` : ''}`;
}

/** Đường dẫn khai báo trong router của trang việc (như #viec/5 của bản mẫu). */
export const TASK_ROUTE = '/viec/:taskId';

/* Đường dẫn trang một việc: taskPagePath (của shared, thông báo đẩy dùng chung). */

/** Thẻ Tổ hợp nguồn của Nguồn của tôi (như #tohop của bản mẫu); thẻ Nguồn là PAGE_PATH.mySources. */
export const MY_SOURCE_GROUPS_PATH = `${PAGE_PATH.mySources}/to-hop`;

/** Đoạn đường dẫn của thẻ Tổ hợp nguồn sau thẻ Kho nguồn của trang nhóm. */
export const TEAM_SOURCE_GROUPS_SEGMENT = 'to-hop';

/**
 * Đường dẫn thẻ Tổ hợp nguồn ở Kho nguồn của một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/nhom/t1/nguon/to-hop'
 */
export function teamSourceGroupsPagePath(teamId: string): string {
  return `${teamPagePath(teamId, 'sources')}/${TEAM_SOURCE_GROUPS_SEGMENT}`;
}

/** Đường dẫn khai báo trong router của trang tổ hợp (như #tohop/g1 của bản mẫu). */
export const SOURCE_GROUP_ROUTE = '/to-hop/:groupId';

/**
 * Đường dẫn trang một tổ hợp.
 * @param groupId  id tổ hợp
 * @returns        vd '/to-hop/g1'
 */
export function sourceGroupPagePath(groupId: string): string {
  return `/to-hop/${encodeURIComponent(groupId)}`;
}

/** Đường dẫn khai báo trong router của trang nguồn (như #nguon/s1 của bản mẫu). */
export const SOURCE_ROUTE = '/nguon/:sourceId';

/**
 * Đường dẫn trang một nguồn.
 * @param sourceId  id nguồn
 * @returns         vd '/nguon/s1'
 */
export function sourcePagePath(sourceId: string): string {
  return `/nguon/${encodeURIComponent(sourceId)}`;
}
