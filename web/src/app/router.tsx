/* Đường dẫn dạng #/... (như Cổng xử lí đơn).
   Trang Đăng nhập nằm ngoài khung; các trang còn lại nằm trong AppLayout (thanh menu, phải đăng nhập). */
import { createHashRouter, Navigate } from 'react-router';
import { ComingSoon } from '../components/ComingSoon';
import { AccountsPage } from '../pages/accounts/AccountsPage';
import { AppearancePage } from '../pages/appearance/AppearancePage';
import { LoginPage } from '../pages/login/LoginPage';
import { MePage } from '../pages/me/MePage';
import { MyTasksPage } from '../pages/my-tasks/MyTasksPage';
import { SettingsPage } from '../pages/settings/SettingsPage';
import { MembersTab } from '../pages/team/MembersTab';
import { SettingsTab } from '../pages/team/SettingsTab';
import { SourcesTab } from '../pages/team/SourcesTab';
import { SourcePage } from '../pages/source/SourcePage';
import { MySourcesPage } from '../pages/sources/MySourcesPage';
import { TasksTab } from '../pages/team/TasksTab';
import { TaskPage } from '../pages/task/TaskPage';
import { TeamPage, TeamTabPlaceholder } from '../pages/team/TeamPage';
import { TeamsPage } from '../pages/teams/TeamsPage';
import { AppLayout } from './AppLayout';
import { HOME_PATH, LOGIN_PATH, PAGE_LABEL, PAGE_PATH, SOURCE_ROUTE, TASK_ROUTE, TEAM_ROUTE, TEAM_TAB_SEGMENT, TEAM_TABS } from './paths';

export const router = createHashRouter([
  { path: LOGIN_PATH, element: <LoginPage /> },
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to={HOME_PATH} replace /> },
      // Trang tạm: số là bước trong .claude/plan.md sẽ làm trang đó
      { path: PAGE_PATH.myNews, element: <ComingSoon title={PAGE_LABEL.myNews} step={8} /> },
      { path: PAGE_PATH.myTasks, element: <MyTasksPage /> },
      // Trang việc: mở từ danh sách việc (Phân công, Việc của tôi)
      { path: TASK_ROUTE, element: <TaskPage /> },
      { path: PAGE_PATH.myTeams, element: <TeamsPage /> },
      // Trang nhóm: Phân công là trang chính (index), các thẻ khác là trang con
      {
        path: TEAM_ROUTE,
        element: <TeamPage />,
        children: TEAM_TABS.map((tab) => {
          const element =
            tab === 'tasks' ? (
              <TasksTab />
            ) : tab === 'members' ? (
              <MembersTab />
            ) : tab === 'sources' ? (
              <SourcesTab />
            ) : tab === 'settings' ? (
              <SettingsTab />
            ) : (
              <TeamTabPlaceholder tab={tab} />
            );
          return TEAM_TAB_SEGMENT[tab] ? { path: TEAM_TAB_SEGMENT[tab], element } : { index: true, element };
        }),
      },
      { path: PAGE_PATH.mySources, element: <MySourcesPage /> },
      // Trang nguồn: mở từ danh sách nguồn (Nguồn của tôi, Kho nguồn)
      { path: SOURCE_ROUTE, element: <SourcePage /> },
      { path: PAGE_PATH.me, element: <MePage /> },
      // Cấu hình: thẻ dẫn tới các trang bên dưới
      { path: PAGE_PATH.settings, element: <SettingsPage /> },
      // Quản lí tài khoản: chỉ Admin
      { path: PAGE_PATH.accounts, element: <AccountsPage /> },
      // Giao diện: lưu trên trình duyệt
      { path: PAGE_PATH.appearance, element: <AppearancePage /> },
      { path: '*', element: <Navigate to={HOME_PATH} replace /> },
    ],
  },
]);
