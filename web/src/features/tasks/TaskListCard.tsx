/* Khung Danh sách công việc (taskListCard, renderTodoGroups của bản mẫu): thẻ Phân công, Việc của tôi.
   Hai phần: Trạng thái việc, Riêng bạn; mỗi nhóm một hàng tên bấm để mở / đóng. Mở trang thì mọi nhóm đều đóng; nhóm đã mở / đóng được nhớ tới khi tải lại trang.
   Tìm, sắp xếp, lọc làm ở bước 4f. */
import { useRef, useState, type ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { TASK_LIST_GROUP_LABEL, TASK_LIST_PARTS, taskListGroupOf, vietnamNow, type TaskListGroup, type TaskSummary } from '@qlcv/shared';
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
  /** kết quả useQuery của danh sách việc */
  query: UseQueryResult<TaskSummary[]>;
  /** các nút bên phải tiêu đề (Thêm việc) */
  actions?: ReactNode;
  /** ghi nhóm của việc cạnh tên (Việc của tôi) */
  showTeam?: boolean;
  /** trang đang đứng: trang việc có nút quay lại về đây */
  backTo: BackTarget;
}

/**
 * Khung danh sách việc.
 * @param props  xem TaskListCardProps
 * @returns      <section>
 */
export function TaskListCard({ query, actions, showTeam = false, backTo }: TaskListCardProps) {
  const { user } = useAuth();
  const loadError = loadErrorMessage(query);
  const now = vietnamNow();
  const groupOf = (task: TaskSummary) => taskListGroupOf(task, user.id, now);

  return (
    <ListCard title="Danh sách công việc" refresh={<RefreshButton query={query} label="danh sách công việc" size="small" />} actions={actions}>
      {!query.data ? (
        <div className={styles.groups}>{loadError ? <LoadError message={loadError} /> : <p className={styles.groupEmpty}>Đang tải danh sách công việc…</p>}</div>
      ) : (
        <div className={styles.groups}>
          {TASK_LIST_PARTS.map((part) => (
            <section key={part.key}>
              <h2 className={styles.partTitle}>{part.title}</h2>
              <div className={styles.box}>
                {part.groups.map((group) => (
                  <TaskGroup key={group} group={group} tasks={query.data.filter((task) => groupOf(task) === group)} userId={user.id} now={now} showTeam={showTeam} backTo={backTo} />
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
  /** các việc của nhóm, đã sắp xếp */
  tasks: readonly TaskSummary[];
  userId: string;
  now: string;
  showTeam: boolean;
  backTo: BackTarget;
}

/**
 * Một nhóm: hàng tên (chấm màu, tên, số việc), các dòng việc cuộn riêng; lăn chuột tới đáy nhóm thì cuộn tiếp ra trang.
 * @param props  xem TaskGroupProps
 * @returns      <details>
 */
function TaskGroup({ group, tasks, userId, now, showTeam, backTo }: TaskGroupProps) {
  const [open, setOpen] = useState(() => openGroups.has(group));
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
      className={`${styles.group} ${tasks.length ? '' : styles.emptyGroup} ${scrolled ? styles.scrolled : ''}`}
      open={open}
      onToggle={(event) => toggle(event.currentTarget.open)}
    >
      <summary className={styles.head}>
        <svg className={styles.chevron} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m9 6 6 6-6 6" />
        </svg>
        <span className={styles.dot} style={{ background: GROUP_COLOR[group] }} aria-hidden="true" />
        <h3>{label}</h3>
        <span className={styles.count}>{tasks.length}</span>
      </summary>
      <div ref={listRef} className={styles.list} role="region" aria-label={`Danh sách ${label}`} tabIndex={0} onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 0)}>
        {tasks.length ? (
          tasks.map((task) => <TaskRow key={task.id} task={task} userId={userId} now={now} showTeam={showTeam} backTo={backTo} />)
        ) : (
          <div className={styles.groupEmpty}>Không có công việc trong nhóm này.</div>
        )}
      </div>
    </details>
  );
}
