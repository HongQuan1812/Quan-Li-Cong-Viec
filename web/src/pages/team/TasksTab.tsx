/* Thẻ Phân công của nhóm (board.js của bản mẫu): hàng thống kê (Theo trạng thái, Theo nhóm công việc; bấm để lọc), khung Danh sách công việc (tìm, Sắp xếp, Lọc),
   nút Thống kê (màn hình hẹp), nút + Thêm việc (quyền Thêm việc; ở cách xem Lịch: bấm + ở một ngày / ô giờ, điền sẵn khung giờ). */
import { useState } from 'react';
import { canCreateTask, taskCreateMode, type Team, type TeamAccess } from '@qlcv/shared';
import { teamPagePath } from '../../app/paths';
import { Button } from '../../components/Button';
import { StatusCard } from '../../features/tasks/StatusCard';
import { TEAM_TASKS_BACK_LABEL } from '../../features/tasks/taskBack';
import { TaskFormDialog, type TaskFormTarget } from '../../features/tasks/TaskFormDialog';
import { TaskListCard } from '../../features/tasks/TaskListCard';
import { StatsButton, TaskStats, useTaskStatsLayout } from '../../features/tasks/TaskStats';
import { useTaskListFields } from '../../features/tasks/useTaskListFields';
import { teamTasksTableId, useTaskListView } from '../../features/tasks/useTaskListView';
import { WorkGroupCard } from '../../features/tasks/WorkGroupCard';
import { useTeamOutlet } from './teamOutlet';

/**
 * Thẻ Phân công: đổi nhóm thì dựng lại (cách xem, bộ lọc riêng từng nhóm).
 * @returns  nội dung thẻ của nhóm đang xem
 */
export function TasksTab() {
  const { team, access } = useTeamOutlet();
  return <TeamTasks key={team.id} team={team} access={access} />;
}

/**
 * Nội dung thẻ Phân công của một nhóm.
 * @param team    nhóm
 * @param access  quyền của mình ở nhóm
 * @returns       hàng thống kê, khung danh sách việc và hộp Thêm việc mới
 */
function TeamTasks({ team, access }: { team: Team; access: TeamAccess }) {
  const scope = { teamId: team.id };
  const [formTarget, setFormTarget] = useState<TaskFormTarget | null>(null);
  const view = useTaskListView(teamTasksTableId(team.id));
  const fields = useTaskListFields(scope);
  const statsLayout = useTaskStatsLayout(false);
  // Nhóm thường: có quyền Duyệt và giao thì thêm và giao, không thì chờ duyệt
  const mode = taskCreateMode(access) === 'assign' ? 'assign' : 'propose';
  const workGroupCard = <WorkGroupCard scope={scope} view={view} />;

  return (
    <>
      <TaskStats
        layout={statsLayout}
        cards={
          <>
            <StatusCard scope={scope} view={view} />
            {workGroupCard}
          </>
        }
        solo={workGroupCard}
      />
      <TaskListCard
        scope={scope}
        view={view}
        fields={fields}
        searchPlaceholder="Tìm theo tên, nội dung việc, người tạo, người theo dõi, người thực hiện, người đăng kí"
        backTo={{ label: TEAM_TASKS_BACK_LABEL, path: teamPagePath(team.id) }}
        onAddAt={canCreateTask(access) ? (time) => setFormTarget({ teamId: team.id, mode, time }) : undefined}
        actions={
          <>
            <StatsButton layout={statsLayout} active={view.statsFiltered} />
            {canCreateTask(access) && (
              <Button variant="primary" onClick={() => setFormTarget({ teamId: team.id, mode })}>
                + Thêm việc
              </Button>
            )}
          </>
        }
      />
      <TaskFormDialog target={formTarget} onClose={() => setFormTarget(null)} />
    </>
  );
}
