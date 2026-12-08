/* Khung Danh sách công việc (taskListCard, renderTodoGroups của bản mẫu): thẻ Phân công, Việc của tôi.
   Thanh công cụ: ô tìm, Sắp xếp, Lọc (cách xem do trang giữ: useTaskListView; ô thống kê bấm để lọc cũng đổi bộ lọc này).
   Hai phần: Trạng thái việc, Riêng bạn; mỗi nhóm một hàng tên bấm để mở / đóng. Mở trang thì mọi nhóm đều đóng; nhóm đã mở / đóng được nhớ tới khi tải lại trang.
   Phân trang ở máy chủ (docs 09): tên nhóm ghi số việc máy chủ đếm theo tìm, lọc; mở nhóm thì tải từng trang, cuộn gần hết thì tải tiếp (useScrollList).
   Nút Danh sách / Lịch ở đầu khung đổi cách xem (docs 05, mục Lịch): Lịch dùng cùng ô tìm, bộ lọc (TaskCalendar). */
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { SCROLL_PAGE_SIZE, TASK_LIST_GROUP_LABEL, TASK_LIST_PARTS, vietnamNow, type ListFilterGroup, type TableField, type TaskListGroup, type TaskSummary } from '@qlcv/shared';
import { scopeKeyOf, scopeTeamId, taskCalendarKey, taskListKey, taskListSource, useTaskGroupCounts, type TaskListScope } from '../../api/tasks';
import { LoadMore } from '../../components/list/LoadMore';
import { useScrollList } from '../../components/list/useScrollList';
import { ListCard } from '../../components/ListCard';
import { Segmented } from '../../components/Segmented';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { RefreshButton } from '../../components/RefreshButton';
import { TableToolbar } from '../../components/table/TableToolbar';
import type { SortRules } from '../../components/table/tableTools';
import { useAuth } from '../auth/useAuth';
import { useWheelPassThrough } from '../../lib/useWheelPassThrough';
import type { BackTarget } from './taskBack';
import { TaskCalendar, type CalendarAddTime } from './TaskCalendar';
import { TaskRow } from './TaskRow';
import { TASK_LIST_MODES, type TaskListView } from './useTaskListView';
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

/** Không có lựa chọn lọc nào (chưa tải số việc). */
const NO_FILTER_OPTIONS = {};

interface TaskListCardProps {
  /** danh sách nào: việc của một nhóm, Việc của tôi, Công việc gắn nguồn này */
  scope: TaskListScope;
  /** tên khung ở cách xem Danh sách; mặc định "Danh sách công việc" */
  title?: string;
  /** các nút bên phải tiêu đề (Thêm việc) */
  actions?: ReactNode;
  /** ghi nhóm của việc cạnh tên (Việc của tôi) */
  showTeam?: boolean;
  /** cách xem: tìm, sắp xếp, lọc (trang giữ) */
  view: TaskListView;
  /** các cột của thanh công cụ (taskListFields) */
  fields: readonly TableField<TaskSummary>[];
  /** chữ mờ trong ô tìm */
  searchPlaceholder: string;
  /** trang đang đứng: trang việc có nút quay lại về đây */
  backTo: BackTarget;
  /** phần thêm dưới từng dòng việc (đoạn trích ở trang nguồn); không có: bỏ trống */
  rowExtra?: (task: TaskSummary) => ReactNode;
  /** Lịch: bấm + ở một ngày / ô giờ (mở hộp Thêm việc điền sẵn khung giờ); không được thêm việc: bỏ trống */
  onAddAt?: (time: CalendarAddTime) => void;
}

/**
 * Khung danh sách việc.
 * @param props  xem TaskListCardProps
 * @returns      <section>
 */
export function TaskListCard({ scope, title = 'Danh sách công việc', actions, showTeam = false, view, fields, searchPlaceholder, backTo, rowExtra, onAddAt }: TaskListCardProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const countsQuery = useTaskGroupCounts(scope, view.criteria);
  const workGroupView = scopeTeamId(scope) ? 'team' : 'mine';
  const loadError = loadErrorMessage(countsQuery);
  const now = vietnamNow();
  // ↻: tải lại số việc, mọi trang đang hiện của các nhóm đang mở, lịch
  const reload = () => [taskListKey(scope), taskCalendarKey(scope)].forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));
  const refresh = <RefreshButton query={countsQuery} label="danh sách công việc" size="small" onRefresh={reload} />;

  const calendar = view.mode === 'calendar';
  // Nút đổi cách xem đứng trước các nút của trang
  const allActions = (
    <>
      <Segmented name={`taskListMode-${scopeKeyOf(scope)}`} label="Cách xem" options={TASK_LIST_MODES} value={view.mode} onChange={view.setMode} />
      {actions}
    </>
  );

  return (
    <ListCard title={calendar ? 'Lịch' : title} refresh={refresh} actions={allActions}>
      <TableToolbar
        fields={fields}
        filterOptions={countsQuery.data?.filterOptions ?? NO_FILTER_OPTIONS}
        query={view.query}
        onQueryChange={view.setQuery}
        searchPlaceholder={searchPlaceholder}
        searchLabel="Tìm công việc"
        sorting={view.sorting}
        onSortingChange={view.setSorting}
        defaultSortNote="Danh sách đang xếp việc mới tạo lên trên."
        filters={view.filters}
        onFiltersChange={view.setFilters}
        defaultFilterKey="status"
      />
      {calendar ? (
        <TaskCalendar scope={scope} view={view} showTeam={showTeam} backTo={backTo} onAdd={onAddAt} />
      ) : !countsQuery.data ? (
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
                    count={countsQuery.data.counts[group]}
                    scope={scope}
                    filters={view.criteria.filters}
                    search={view.searchText}
                    sorting={view.sorting}
                    userId={user.id}
                    now={now}
                    showTeam={showTeam}
                    workGroupView={workGroupView}
                    backTo={backTo}
                    rowExtra={rowExtra}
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
  /** số việc của nhóm (máy chủ đếm theo tìm, lọc) */
  count: number;
  scope: TaskListScope;
  /** lọc, chữ tìm đã gửi, sắp xếp */
  filters: ListFilterGroup;
  search: string;
  sorting: SortRules;
  userId: string;
  now: string;
  showTeam: boolean;
  workGroupView: 'team' | 'mine';
  backTo: BackTarget;
  rowExtra?: (task: TaskSummary) => ReactNode;
}

/**
 * Một nhóm: hàng tên (chấm màu, tên, số việc), các dòng việc cuộn riêng; lăn chuột tới đáy nhóm thì cuộn tiếp ra trang.
 * Mở nhóm mới tải việc của nhóm, cuộn gần hết thì tải tiếp.
 * @param props  xem TaskGroupProps
 * @returns      <details>
 */
function TaskGroup({ group, count, scope, filters, search, sorting, userId, now, showTeam, workGroupView, backTo, rowExtra }: TaskGroupProps) {
  const [open, setOpen] = useState(() => openGroups.has(group));
  // Giữ nguồn theo danh sách (scope dựng lại mỗi lần vẽ, scopeKey đại diện cho nó)
  const scopeKey = scopeKeyOf(scope);
  const source = useMemo(() => taskListSource(scope, group), [scopeKey, group]);
  const criteria = { search, sort: sorting, filters };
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
              <TaskRow key={task.id} task={task} userId={userId} now={now} showTeam={showTeam} workGroupView={workGroupView} backTo={backTo} search={search} extra={rowExtra?.(task)} />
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
