/* Khung Danh sách công việc (taskListCard, renderTodoGroups của bản mẫu): thẻ Phân công, Việc của tôi.
   Hai phần: Trạng thái việc, Riêng bạn; mỗi nhóm một hàng tên bấm để mở / đóng. Mở trang thì mọi nhóm đều đóng; nhóm đã mở / đóng được nhớ tới khi tải lại trang.
   Phân trang ở máy chủ (docs 09): tên nhóm ghi số việc máy chủ đếm; mở nhóm thì tải từng trang, cuộn gần hết thì tải tiếp (useScrollList).
   Lọc theo nhóm công việc (bấm dòng ở khung Theo nhóm công việc): số việc, các dòng của mọi nhóm theo lọc. Tìm, sắp xếp, lọc khác làm ở bước 4f. */
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  SCROLL_PAGE_SIZE,
  TASK_LIST_GROUP_LABEL,
  TASK_LIST_PARTS,
  taskListFilters,
  vietnamNow,
  type TaskListGroup,
  type TaskSummary,
  type TaskWorkGroupFilter,
} from '@qlcv/shared';
import { taskListSource, useTaskGroupCounts, type TaskListScope } from '../../api/tasks';
import type { ListSource } from '../../api/lists';
import { LoadMore } from '../../components/list/LoadMore';
import { NO_LIST_CRITERIA, useScrollList } from '../../components/list/useScrollList';
import { ListCard } from '../../components/ListCard';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { RefreshButton } from '../../components/RefreshButton';
import { useAuth } from '../auth/useAuth';
import { useWheelPassThrough } from '../../lib/useWheelPassThrough';
import type { BackTarget } from './taskBack';
import { TaskRow } from './TaskRow';
import styles from './TaskList.module.css';

/** Màu chấm của từng nhóm, theo trạng thái tương ứng; Đã đăng kí, Đã đọc nhạt dần từ màu Đang mở đăng kí. */
const GROUP_COLOR: Record<TaskListGroup, string> = {
  active: 'var(--accent)',
  late: 'var(--s-tc-fg)',
  signup: 'var(--s-reg-fg)',
  pending: 'var(--gray-dot)',
  done: 'var(--s-duyet-fg)',
  regive: 'var(--s-bs-fg)',
  registered: 'color-mix(in srgb,var(--s-reg-fg) 60%,var(--surface))',
  read: 'color-mix(in srgb,var(--s-reg-fg) 32%,var(--surface))',
  mine: 'var(--s-bsg-fg)',
};

/** Các nhóm đang mở (dùng chung mọi danh sách, nhớ tới khi tải lại trang). */
const openGroups = new Set<TaskListGroup>();

interface TaskListCardProps {
  /** danh sách nào: việc của một nhóm, Việc của tôi */
  scope: TaskListScope;
  /** các nút bên phải tiêu đề (Thêm việc) */
  actions?: ReactNode;
  /** ghi nhóm của việc cạnh tên (Việc của tôi) */
  showTeam?: boolean;
  /** lọc theo nhóm công việc; không lọc: undefined */
  workGroup?: TaskWorkGroupFilter;
  /** trang đang đứng: trang việc có nút quay lại về đây */
  backTo: BackTarget;
}

/**
 * Khung danh sách việc.
 * @param props  xem TaskListCardProps
 * @returns      <section>
 */
export function TaskListCard({ scope, actions, showTeam = false, workGroup, backTo }: TaskListCardProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const countsQuery = useTaskGroupCounts(scope, workGroup);
  const workGroupView = scope === 'mine' ? 'mine' : 'team';
  // Giữ nguồn theo danh sách (scope dựng lại mỗi lần vẽ, scopeKey đại diện cho nó)
  const scopeKey = scope === 'mine' ? scope : scope.teamId;
  const source = useMemo(() => taskListSource(scope), [scopeKey]);
  const loadError = loadErrorMessage(countsQuery);
  const now = vietnamNow();
  // ↻: tải lại số việc và mọi trang đang hiện của các nhóm đang mở
  const refresh = <RefreshButton query={countsQuery} label="danh sách công việc" size="small" onRefresh={() => void queryClient.invalidateQueries({ queryKey: source.queryKey })} />;

  return (
    <ListCard title="Danh sách công việc" refresh={refresh} actions={actions}>
      {!countsQuery.data ? (
        <div className={styles.groups}>{loadError ? <LoadError message={loadError} /> : <p className={styles.groupEmpty}>Đang tải danh sách công việc…</p>}</div>
      ) : (
        <div className={styles.groups}>
          {TASK_LIST_PARTS.map((part) => (
            <section key={part.key}>
              <h2 className={styles.partTitle}>{part.title}</h2>
              <div className={styles.box}>
                {part.groups.map((group) => (
                  <TaskGroup
                    key={group}
                    group={group}
                    count={countsQuery.data[group]}
                    source={source}
                    workGroup={workGroup}
                    userId={user.id}
                    now={now}
                    showTeam={showTeam}
                    workGroupView={workGroupView}
                    backTo={backTo}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </ListCard>
  );
}

interface TaskGroupProps {
  group: TaskListGroup;
  /** số việc của nhóm (máy chủ đếm) */
  count: number;
  /** nguồn các trang của danh sách */
  source: ListSource<TaskSummary>;
  /** lọc theo nhóm công việc; không lọc: undefined */
  workGroup: TaskWorkGroupFilter | undefined;
  userId: string;
  now: string;
  showTeam: boolean;
  workGroupView: 'team' | 'mine';
  backTo: BackTarget;
}

/**
 * Một nhóm: hàng tên (chấm màu, tên, số việc), các dòng việc cuộn riêng; lăn chuột tới đáy nhóm thì cuộn tiếp ra trang.
 * Mở nhóm mới tải việc của nhóm, cuộn gần hết thì tải tiếp.
 * @param props  xem TaskGroupProps
 * @returns      <details>
 */
function TaskGroup({ group, count, source, workGroup, userId, now, showTeam, workGroupView, backTo }: TaskGroupProps) {
  const [open, setOpen] = useState(() => openGroups.has(group));
  const criteria = useMemo(() => ({ ...NO_LIST_CRITERIA, filters: taskListFilters(workGroup, group) }), [group, workGroup]);
  const list = useScrollList({ source, criteria, pageSize: SCROLL_PAGE_SIZE, getRowId: (task) => task.id, enabled: open && count > 0 });
  const listError = loadErrorMessage(list.query);
  const [scrolled, setScrolled] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  useWheelPassThrough(listRef, open);
  const label = TASK_LIST_GROUP_LABEL[group];

  /**
   * Mở / đóng nhóm, nhớ lựa chọn.
   * @param isOpen  nhóm đang mở sau khi bấm
   */
  function toggle(isOpen: boolean) {
    if (isOpen) openGroups.add(group);
    else openGroups.delete(group);
    setOpen(isOpen);
  }

  return (
    <details
      className={`${styles.group} ${count ? '' : styles.emptyGroup} ${scrolled ? styles.scrolled : ''}`}
      open={open}
      onToggle={(event) => toggle(event.currentTarget.open)}
    >
      <summary className={styles.head}>
        <svg className={styles.chevron} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m9 6 6 6-6 6" />
        </svg>
        <span className={styles.dot} style={{ background: GROUP_COLOR[group] }} aria-hidden="true" />
        <h3>{label}</h3>
        <span className={styles.count}>{count}</span>
      </summary>
      <div ref={listRef} className={styles.list} role="region" aria-label={`Danh sách ${label}`} tabIndex={0} onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 0)}>
        {!count ? (
          <div className={styles.groupEmpty}>Không có công việc trong nhóm này.</div>
        ) : listError ? (
          <LoadError message={listError} compact />
        ) : list.rows.length ? (
          <>
            {list.rows.map((task) => (
              <TaskRow key={task.id} task={task} userId={userId} now={now} showTeam={showTeam} workGroupView={workGroupView} backTo={backTo} />
            ))}
            <LoadMore hasMore={list.hasMore} loading={list.isLoadingMore} onLoadMore={list.loadMore} shownCount={list.rows.length} />
          </>
        ) : (
          <div className={styles.groupEmpty}>Đang tải…</div>
        )}
      </div>
    </details>
  );
}
