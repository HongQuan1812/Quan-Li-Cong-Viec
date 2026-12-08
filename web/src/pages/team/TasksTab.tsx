/* Thẻ Phân công của nhóm (board.js của bản mẫu): hàng thống kê (Theo trạng thái, Theo nhóm công việc; bấm để lọc), khung Danh sách công việc (tìm, Sắp xếp, Lọc),
   nút Thống kê (màn hình hẹp), nút Chốt người (quyền Duyệt và giao việc; docs 05: một nút cho cả nhóm, khác bản mẫu đặt ở thẻ Lịch),
   nút + Thêm việc (quyền Thêm việc; ở cách xem Lịch: bấm + ở một ngày / ô giờ, điền sẵn khung giờ). */
import { useState } from 'react';
import { canApproveTask, canCreateTask, taskCreateMode, type TaskArrangeItem, type Team, type TeamAccess } from '@qlcv/shared';
import { useTaskArrangement } from '../../api/tasks';
import { teamPagePath } from '../../app/paths';
import { Button, ButtonLabel } from '../../components/Button';
import { ArrangeDialog } from '../../features/tasks/ArrangeDialog';
import { StatusCard } from '../../features/tasks/StatusCard';
import { TEAM_TASKS_BACK_LABEL } from '../../features/tasks/taskBack';
import { TaskFormDialog, type TaskFormTarget } from '../../features/tasks/TaskFormDialog';
import { TaskListCard } from '../../features/tasks/TaskListCard';
import { StatsButton, TaskStats, useTaskStatsLayout } from '../../features/tasks/TaskStats';
import { useTaskListFields } from '../../features/tasks/useTaskListFields';
import { teamTasksTableId, useTaskListView } from '../../features/tasks/useTaskListView';
import { WorkGroupCard } from '../../features/tasks/WorkGroupCard';
import { useTeamOutlet } from './teamOutlet';

/** Ổ khóa trước chữ Chốt người. */
const LOCK_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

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
 * @returns       hàng thống kê, khung danh sách việc, hộp Thêm việc mới, hộp Chốt người
 */
function TeamTasks({ team, access }: { team: Team; access: TeamAccess }) {
  const scope = { teamId: team.id };
  const [formTarget, setFormTarget] = useState<TaskFormTarget | null>(null);
  const [arranging, setArranging] = useState<TaskArrangeItem[] | null>(null);
  const canArrange = canApproveTask(access);
  const arrangement = useTaskArrangement(team.id, canArrange);
  const waiting = arrangement.data ?? [];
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
            {canArrange && (
              <Button
                aria-label="Chốt người"
                disabled={!waiting.length}
                title={waiting.length ? `Chọn người cho ${waiting.length} việc đã hết hạn đăng kí` : 'Chưa có việc đăng kí nào hết hạn'}
                onClick={() => setArranging(waiting)}
              >
                {LOCK_ICON}
                <ButtonLabel narrowHidden>Chốt người</ButtonLabel>
              </Button>
            )}
            {canCreateTask(access) && (
              <Button variant="primary" onClick={() => setFormTarget({ teamId: team.id, mode })}>
                + Thêm việc
              </Button>
            )}
          </>
        }
      />
      <TaskFormDialog target={formTarget} onClose={() => setFormTarget(null)} />
      <ArrangeDialog teamId={team.id} items={arranging} onClose={() => setArranging(null)} />
    </>
  );
}
