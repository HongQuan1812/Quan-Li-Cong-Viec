/* Khung Theo trạng thái (statusCard của bản mẫu): thẻ Phân công, Việc của tôi. Vành khuyên và chú thích: số việc, tỉ lệ từng trạng thái hiện,
   đếm mọi việc mình thấy ở trang đó (không theo lọc). Chờ duyệt chỉ có khi có quyền Duyệt và giao việc hoặc Xem mọi việc.
   Di chuột lên lát hoặc dòng chú thích thì hai bên làm nổi nhau; bấm dòng để lọc Danh sách công việc theo trạng thái, bấm lại thì bỏ. */
import { useState } from 'react';
import { TASK_STATUS_LABEL, visibleTaskStatuses } from '@qlcv/shared';
import { useTaskStats, type TaskListScope } from '../../api/tasks';
import { ChartCard, ChartTotal } from '../../components/ChartCard';
import { Donut } from '../../components/Donut';
import { LegendButton, percentOf } from '../../components/LegendButton';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { RefreshButton } from '../../components/RefreshButton';
import { TASK_STATUS_COLOR } from './taskStatusColor';
import type { TaskListView } from './useTaskListView';
import styles from './StatsCards.module.css';

/**
 * Khung Theo trạng thái.
 * @param scope  danh sách nào
 * @param view   cách xem Danh sách công việc (lọc theo trạng thái)
 * @returns      khung biểu đồ
 */
export function StatusCard({ scope, view }: { scope: TaskListScope; view: TaskListView }) {
  const query = useTaskStats(scope);
  const [focused, setFocused] = useState<string | null>(null);
  const refresh = <RefreshButton query={query} label="thống kê theo trạng thái" size="small" />;
  const stats = query.data;
  if (!stats) {
    const loadError = loadErrorMessage(query);
    return (
      <ChartCard title="Theo trạng thái" refresh={refresh}>
        {loadError ? <LoadError message={loadError} /> : <p className={styles.empty}>Đang tải…</p>}
      </ChartCard>
    );
  }

  const statuses = visibleTaskStatuses(stats.showsProposed);
  const total = statuses.reduce((sum, status) => sum + stats.statuses[status], 0);
  const selected = view.quickFilter('status');
  return (
    <ChartCard title="Theo trạng thái" refresh={refresh} aside={<ChartTotal amount={total} unit="việc" />}>
      {/* chuột ra khỏi khối biểu đồ thì bỏ làm nổi */}
      <div className={styles.donutWrap} data-donut onMouseLeave={() => setFocused(null)}>
        <Donut
          parts={statuses.map((status) => ({ key: status, count: stats.statuses[status], color: TASK_STATUS_COLOR[status] }))}
          total={total}
          unit="việc"
          label="Biểu đồ tròn tỉ lệ công việc theo trạng thái"
          focused={focused}
          onFocus={setFocused}
        />
        <div className={styles.legend}>
          {statuses.map((status) => (
            <LegendButton
              key={status}
              label={TASK_STATUS_LABEL[status]}
              amount={stats.statuses[status]}
              percentage={percentOf(stats.statuses[status], total)}
              selected={selected === status}
              color={TASK_STATUS_COLOR[status]}
              focused={focused === status}
              onHover={() => setFocused(status)}
              onClick={() => view.toggleQuick('status', status)}
            />
          ))}
        </div>
      </div>
    </ChartCard>
  );
}
