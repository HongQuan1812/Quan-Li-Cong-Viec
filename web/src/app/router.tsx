/* Đường dẫn dạng #/... (như Cổng xử lí đơn).
   Trang Đăng nhập nằm ngoài khung; các trang còn lại nằm trong AppLayout (thanh menu, phải đăng nhập). */
import { createHashRouter, Navigate } from 'react-router';
import { AccountsPage } from '../pages/accounts/AccountsPage';
import { BackupsPage } from '../pages/backups/BackupsPage';
import { AppearancePage } from '../pages/appearance/AppearancePage';
import { NotifyPage } from '../pages/notify/NotifyPage';
import { LoginPage } from '../pages/login/LoginPage';
import { OnboardingPage } from '../pages/onboarding/OnboardingPage';
import { MePage } from '../pages/me/MePage';
import { MyTasksPage } from '../pages/my-tasks/MyTasksPage';
import { SettingsPage } from '../pages/settings/SettingsPage';
import { MyNewsPage } from '../pages/news/MyNewsPage';
import { MembersTab } from '../pages/team/MembersTab';
import { NewsTab } from '../pages/team/NewsTab';
import { SettingsTab } from '../pages/team/SettingsTab';
import { SourcesTab } from '../pages/team/SourcesTab';
import { SourcePage } from '../pages/source/SourcePage';
import { SourceGroupPage } from '../pages/source-group/SourceGroupPage';
import { MySourcesPage } from '../pages/sources/MySourcesPage';
import { TasksTab } from '../pages/team/TasksTab';
import { TaskPage } from '../pages/task/TaskPage';
import { TeamPage } from '../pages/team/TeamPage';
import { TeamsPage } from '../pages/teams/TeamsPage';
import { AppLayout } from './AppLayout';
import {
  HOME_PATH,
  LOGIN_PATH,
  ONBOARDING_PATH,
  MY_SOURCE_GROUPS_PATH,
  PAGE_PATH,
  SOURCE_GROUP_ROUTE,
  SOURCE_ROUTE,
  TASK_ROUTE,
  TEAM_ROUTE,
  TEAM_SOURCE_GROUPS_SEGMENT,
  TEAM_TAB_SEGMENT,
  TEAM_TABS,
} from './paths';

export const router = createHashRouter([
  { path: LOGIN_PATH, element: <LoginPage /> },
  { path: ONBOARDING_PATH, element: <OnboardingPage /> },
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to={HOME_PATH} replace /> },
      // Trang tạm: số là bước trong .claude/plan.md sẽ làm trang đó
      { path: PAGE_PATH.myNews, element: <MyNewsPage /> },
      { path: PAGE_PATH.myTasks, element: <MyTasksPage /> },
      // Trang việc: mở từ danh sách việc (Phân công, Việc của tôi)
      { path: TASK_ROUTE, element: <TaskPage /> },
      { path: PAGE_PATH.myTeams, element: <TeamsPage /> },
      // Trang nhóm: Phân công là trang chính (index), các thẻ khác là trang con
      {
        path: TEAM_ROUTE,
        element: <TeamPage />,
        children: [
          ...TEAM_TABS.map((tab) => {
            const element =
              tab === 'tasks' ? (
                <TasksTab />
              ) : tab === 'members' ? (
                <MembersTab />
              ) : tab === 'sources' ? (
                <SourcesTab tab="sources" />
              ) : tab === 'settings' ? (
                <SettingsTab />
              ) : (
                <NewsTab />
              );
            return TEAM_TAB_SEGMENT[tab] ? { path: TEAM_TAB_SEGMENT[tab], element } : { index: true, element };
          }),
          // Kho nguồn, thẻ Tổ hợp nguồn
          { path: `${TEAM_TAB_SEGMENT.sources}/${TEAM_SOURCE_GROUPS_SEGMENT}`, element: <SourcesTab tab="groups" /> },
        ],
      },
      { path: PAGE_PATH.mySources, element: <MySourcesPage tab="sources" /> },
      { path: MY_SOURCE_GROUPS_PATH, element: <MySourcesPage tab="groups" /> },
      // Trang nguồn, trang tổ hợp: mở từ danh sách nguồn, tổ hợp (Nguồn của tôi, Kho nguồn)
      { path: SOURCE_ROUTE, element: <SourcePage /> },
      { path: SOURCE_GROUP_ROUTE, element: <SourceGroupPage /> },
      { path: PAGE_PATH.me, element: <MePage /> },
      // Cấu hình: thẻ dẫn tới các trang bên dưới
      { path: PAGE_PATH.settings, element: <SettingsPage /> },
      // Quản lí tài khoản: chỉ Admin
      { path: PAGE_PATH.accounts, element: <AccountsPage /> },
      { path: PAGE_PATH.backups, element: <BackupsPage /> },
      // Giao diện: lưu trên trình duyệt
      { path: PAGE_PATH.appearance, element: <AppearancePage /> },
      { path: PAGE_PATH.notify, element: <NotifyPage /> },
      { path: '*', element: <Navigate to={HOME_PATH} replace /> },
    ],
  },
]);
