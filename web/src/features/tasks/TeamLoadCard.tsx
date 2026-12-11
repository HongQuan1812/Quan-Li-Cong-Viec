/* Khung Theo nhóm (teamLoad của bản mẫu, chỉ Việc của tôi): mỗi nhóm mình ở (kể cả Cá nhân) một thẻ số liệu: số việc đang mở đăng kí và việc chưa xong mình thực hiện hoặc theo dõi,
   thanh chia đoạn theo trạng thái (Đang mở đăng kí, Đã giao, Đang làm, Sắp tới hạn, Quá hạn), số từng trạng thái. Máy chủ xếp: nhiều việc trước, bằng nhau thì nhiều Quá hạn trước, rồi theo tên.
   Nhiều nhóm thì cuộn trong khung. Bấm thẻ để lọc Danh sách công việc theo nhóm, bấm lại thì bỏ. */
import { TASK_LOAD_STATUSES, TASK_STATUS_LABEL, type TaskTeamLoad } from '@qlcv/shared';
import { useTaskStats } from '../../api/tasks';
import { ChartCard, ChartTotal } from '../../components/ChartCard';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { RefreshButton } from '../../components/RefreshButton';
import { StatTile } from '../../components/StatTile';
import { TASK_STATUS_COLOR } from './taskStatusColor';
import type { TaskListView } from './useTaskListView';
import styles from './StatsCards.module.css';

/**
 * Số việc chưa xong của một thẻ.
 * @param load  thẻ của một nhóm
 * @returns     tổng các trạng thái
 */
const totalOf = (load: TaskTeamLoad) => TASK_LOAD_STATUSES.reduce((sum, status) => sum + load.counts[status], 0);

/**
 * Khung Theo nhóm.
 * @param view  cách xem Danh sách công việc (lọc theo nhóm)
 * @returns     khung biểu đồ
 */
export function TeamLoadCard({ view }: { view: TaskListView }) {
  const query = useTaskStats('mine');
  const refresh = <RefreshButton query={query} label="thống kê theo nhóm" size="small" />;
  const stats = query.data;
  if (!stats) {
    const loadError = loadErrorMessage(query);
    return (
      <ChartCard title="Theo nhóm" refresh={refresh}>
        {loadError ? <LoadError message={loadError} /> : <p className={styles.empty}>Đang tải…</p>}
      </ChartCard>
    );
  }

  const selected = view.quickFilter('team');
  const openTotal = stats.teams.reduce((sum, load) => sum + totalOf(load), 0);
  return (
    <ChartCard title="Theo nhóm" refresh={refresh} aside={<ChartTotal amount={openTotal} unit="việc chưa xong" />} className={styles.teamLoadCard}>
      <div className={styles.tiles} role="group" aria-label="Việc chưa xong của bạn theo nhóm">
        {stats.teams.map((load) => (
          <StatTile
            key={load.team.id}
            name={load.team.name}
            countText={`${totalOf(load)} việc`}
            parts={TASK_LOAD_STATUSES.filter((status) => load.counts[status] > 0).map((status) => ({
              key: status,
              label: TASK_STATUS_LABEL[status],
              color: TASK_STATUS_COLOR[status],
              count: load.counts[status],
            }))}
            empty="Không có việc"
            peek
            selected={selected === load.team.id}
            title={`Lọc việc của nhóm ${load.team.name}`}
            onClick={() => view.toggleQuick('team', load.team.id)}
          />
        ))}
      </div>
      <div className={styles.key}>
        <ChartTotal amount={stats.teams.length} unit="nhóm" />
      </div>
    </ChartCard>
  );
}
