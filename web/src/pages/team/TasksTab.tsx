/* Thẻ Phân công của nhóm (board.js của bản mẫu): khung Danh sách công việc, nút + Thêm việc (quyền Thêm việc).
   Khung Theo trạng thái, Theo nhóm công việc, nút Thống kê thêm ở bước 4e, 4f. */
import { useState } from 'react';
import { canCreateTask, taskCreateMode } from '@qlcv/shared';
import { useTeamTasks } from '../../api/tasks';
import { teamPagePath } from '../../app/paths';
import { Button } from '../../components/Button';
import { TEAM_TASKS_BACK_LABEL } from '../../features/tasks/taskBack';
import { TaskFormDialog } from '../../features/tasks/TaskFormDialog';
import { TaskListCard } from '../../features/tasks/TaskListCard';
import { useTeamOutlet } from './teamOutlet';

/**
 * Thẻ Phân công.
 * @returns  khung danh sách việc và hộp Thêm việc mới
 */
export function TasksTab() {
  const { team, access } = useTeamOutlet();
  const tasksQuery = useTeamTasks(team.id);
  const [formOpen, setFormOpen] = useState(false);
  // Nhóm thường: có quyền Duyệt và giao thì thêm và giao, không thì chờ duyệt
  const mode = taskCreateMode(access) === 'assign' ? 'assign' : 'propose';

  return (
    <>
      <TaskListCard
        query={tasksQuery}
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
