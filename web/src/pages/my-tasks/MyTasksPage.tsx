/* Trang Việc của tôi (my-tasks.js của bản mẫu): việc mình thực hiện, theo dõi, chờ mình duyệt, gom từ mọi nhóm, kèm việc cá nhân mình tự thêm.
   Hàng thống kê ba khung: Theo trạng thái, Theo nhóm, Theo nhóm công việc (nhóm công việc của tôi); bấm để lọc. Khung Danh sách công việc: tìm, Sắp xếp, Lọc (thêm cột Nhóm).
   + Thêm việc thêm việc cá nhân (chỉ mình thấy, mình tự làm); ở cách xem Lịch, bấm + ở một ngày / ô giờ cũng thêm việc cá nhân, điền sẵn khung giờ. */
import { useState } from 'react';
import { useMyTeams } from '../../api/teams';
import { PAGE_LABEL, PAGE_PATH } from '../../app/paths';
import { Button } from '../../components/Button';
import { PageHead } from '../../components/PageHead';
import { StatusCard } from '../../features/tasks/StatusCard';
import { TaskFormDialog, type TaskFormTarget } from '../../features/tasks/TaskFormDialog';
import { TaskListCard } from '../../features/tasks/TaskListCard';
import { StatsButton, TaskStats, useTaskStatsLayout } from '../../features/tasks/TaskStats';
import { TeamLoadCard } from '../../features/tasks/TeamLoadCard';
import { useTaskListFields } from '../../features/tasks/useTaskListFields';
import { useTaskListView } from '../../features/tasks/useTaskListView';
import { WorkGroupCard } from '../../features/tasks/WorkGroupCard';
import pageStyles from '../../styles/page.module.css';

/**
 * Trang Việc của tôi.
 * @returns  đầu trang, hàng thống kê, khung danh sách việc, hộp Thêm việc mới (việc cá nhân)
 */
export function MyTasksPage() {
  const teamCount = useMyTeams().data?.length ?? 0;
  const [formTarget, setFormTarget] = useState<TaskFormTarget | null>(null);
  const view = useTaskListView('myTasks');
  const fields = useTaskListFields('mine');
  const statsLayout = useTaskStatsLayout(true);
  const workGroupCard = <WorkGroupCard scope="mine" view={view} />;

  return (
    <div className={pageStyles.page}>
      <PageHead
        title={PAGE_LABEL.myTasks}
        lead={`Việc bạn thực hiện, theo dõi hoặc chờ bạn duyệt, ở cả ${teamCount} nhóm của bạn, kèm việc cá nhân bạn tự thêm.`}
      />
      <TaskStats
        layout={statsLayout}
        cards={
          <>
            <StatusCard scope="mine" view={view} />
            <TeamLoadCard view={view} />
            {workGroupCard}
          </>
        }
        solo={workGroupCard}
      />
      <TaskListCard
        scope="mine"
        showTeam
        view={view}
        fields={fields}
        searchPlaceholder="Tìm theo tên, nội dung việc, nhóm, người tạo, người theo dõi, người thực hiện, người đăng kí"
        backTo={{ label: PAGE_LABEL.myTasks, path: PAGE_PATH.myTasks }}
        onAddAt={(time) => setFormTarget({ teamId: null, mode: 'personal', time })}
        actions={
          <>
            <StatsButton layout={statsLayout} active={view.statsFiltered} />
            <Button variant="primary" title="Việc cá nhân: chỉ mình bạn thấy, bạn tự làm" onClick={() => setFormTarget({ teamId: null, mode: 'personal' })}>
              + Thêm việc
            </Button>
          </>
        }
      />
      <TaskFormDialog target={formTarget} onClose={() => setFormTarget(null)} />
    </div>
  );
}
