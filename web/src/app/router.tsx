/* Đường dẫn dạng #/... (như Cổng xử lí đơn). Mọi trang nằm trong AppLayout (thanh menu).
   Bước Đăng nhập thêm trang Đăng nhập nằm ngoài khung, và kiểm tra đăng nhập trong AppLayout. */
import { createHashRouter, Navigate } from 'react-router';
import { ComingSoon } from '../components/ComingSoon';
import { AppearancePage } from '../pages/appearance/AppearancePage';
import { SettingsPage } from '../pages/settings/SettingsPage';
import { AppLayout } from './AppLayout';
import { HOME_PATH, PAGE_LABEL, PAGE_PATH } from './paths';

export const router = createHashRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to={HOME_PATH} replace /> },
      // Trang tạm: số là bước trong .claude/plan.md sẽ làm trang đó
      { path: PAGE_PATH.myNews, element: <ComingSoon title={PAGE_LABEL.myNews} step={8} /> },
      { path: PAGE_PATH.myTasks, element: <ComingSoon title={PAGE_LABEL.myTasks} step={4} /> },
      { path: PAGE_PATH.myCalendar, element: <ComingSoon title={PAGE_LABEL.myCalendar} step={5} /> },
      { path: PAGE_PATH.myTeams, element: <ComingSoon title={PAGE_LABEL.myTeams} step={3} /> },
      { path: PAGE_PATH.mySources, element: <ComingSoon title={PAGE_LABEL.mySources} step={6} /> },
      { path: PAGE_PATH.me, element: <ComingSoon title={PAGE_LABEL.me} step={2} /> },
      // Cấu hình: thẻ dẫn tới các trang bên dưới
      { path: PAGE_PATH.settings, element: <SettingsPage /> },
      // Giao diện: lưu trên trình duyệt
      { path: PAGE_PATH.appearance, element: <AppearancePage /> },
      { path: '*', element: <Navigate to={HOME_PATH} replace /> },
    ],
  },
]);
