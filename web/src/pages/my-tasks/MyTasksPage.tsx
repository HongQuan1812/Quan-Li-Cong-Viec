/* Trang Việc của tôi (my-tasks.js của bản mẫu): việc mình thực hiện, theo dõi, chờ mình duyệt, gom từ mọi nhóm, kèm việc cá nhân mình tự thêm.
   + Thêm việc thêm việc cá nhân (chỉ mình thấy, mình tự làm). Khung thống kê, nút Thống kê thêm ở bước 4e, 4f. */
import { useState } from 'react';
import { useMyTasks } from '../../api/tasks';
import { useMyTeams } from '../../api/teams';
import { PAGE_LABEL, PAGE_PATH } from '../../app/paths';
import { Button } from '../../components/Button';
import { PageHead } from '../../components/PageHead';
import { TaskFormDialog } from '../../features/tasks/TaskFormDialog';
import { TaskListCard } from '../../features/tasks/TaskListCard';
import pageStyles from '../../styles/page.module.css';

/**
 * Trang Việc của tôi.
 * @returns  đầu trang, khung danh sách việc, hộp Thêm việc mới (việc cá nhân)
 */
export function MyTasksPage() {
  const tasksQuery = useMyTasks();
  const teamCount = useMyTeams().data?.length ?? 0;
  const [formOpen, setFormOpen] = useState(false);

  return (
    <div className={pageStyles.page}>
      <PageHead
        title={PAGE_LABEL.myTasks}
        lead={`Việc bạn thực hiện, theo dõi hoặc chờ bạn duyệt, ở cả ${teamCount} nhóm của bạn, kèm việc cá nhân bạn tự thêm.`}
      />
      <TaskListCard
        query={tasksQuery}
        showTeam
        backTo={{ label: PAGE_LABEL.myTasks, path: PAGE_PATH.myTasks }}
        actions={
          <Button variant="primary" title="Việc cá nhân: chỉ mình bạn thấy, bạn tự làm" onClick={() => setFormOpen(true)}>
            + Thêm việc
          </Button>
        }
      />
      <TaskFormDialog target={formOpen ? { teamId: null, mode: 'personal' } : null} onClose={() => setFormOpen(false)} />
    </div>
  );
}
