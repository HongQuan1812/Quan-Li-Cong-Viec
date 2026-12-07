/* Thẻ Phân công của nhóm (board.js của bản mẫu): khung Theo nhóm công việc (bấm dòng để lọc danh sách), khung Danh sách công việc, nút + Thêm việc (quyền Thêm việc).
   Khung Theo trạng thái, nút Thống kê thêm ở bước 4f. */
import { useState } from 'react';
import { canCreateTask, taskCreateMode, type TaskWorkGroupFilter } from '@qlcv/shared';
import { teamPagePath } from '../../app/paths';
import { Button } from '../../components/Button';
import { TEAM_TASKS_BACK_LABEL } from '../../features/tasks/taskBack';
import { TaskFormDialog } from '../../features/tasks/TaskFormDialog';
import { TaskListCard } from '../../features/tasks/TaskListCard';
import { TaskStatsRow } from '../../features/tasks/TaskStatsRow';
import { WorkGroupCard } from '../../features/tasks/WorkGroupCard';
import { useTeamOutlet } from './teamOutlet';

/**
 * Thẻ Phân công.
 * @returns  khung thống kê, khung danh sách việc và hộp Thêm việc mới
 */
export function TasksTab() {
  const { team, access } = useTeamOutlet();
  const [formOpen, setFormOpen] = useState(false);
  const [workGroup, setWorkGroup] = useState<TaskWorkGroupFilter>();
  // Nhóm thường: có quyền Duyệt và giao thì thêm và giao, không thì chờ duyệt
  const mode = taskCreateMode(access) === 'assign' ? 'assign' : 'propose';

  return (
    <>
      <TaskStatsRow>
        <WorkGroupCard scope={{ teamId: team.id }} filter={workGroup} onFilterChange={setWorkGroup} />
      </TaskStatsRow>
      <TaskListCard
        scope={{ teamId: team.id }}
        workGroup={workGroup}
        backTo={{ label: TEAM_TASKS_BACK_LABEL, path: teamPagePath(team.id) }}
        actions={
          canCreateTask(access) && (
            <Button variant="primary" onClick={() => setFormOpen(true)}>
              + Thêm việc
            </Button>
          )
        }
      />
      <TaskFormDialog target={formOpen ? { teamId: team.id, mode } : null} onClose={() => setFormOpen(false)} />
    </>
  );
}
