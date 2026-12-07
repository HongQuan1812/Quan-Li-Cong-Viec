/* Một dòng việc của danh sách (todoRow của bản mẫu): ô đánh dấu, tên (kèm nhóm ở Việc của tôi), trạng thái, hạn chót, người tạo / theo dõi / thực hiện, Chi tiết ›.
   Bấm dòng mở trang việc. Ô đánh dấu bấm được (báo xong, xác nhận hoàn thành) làm ở bước 4b; giờ bấm ô cũng mở trang việc.
   Dòng nguồn của việc (tên nguồn, loại nguồn) thêm ở bước Nguồn. */
import { useRef } from 'react';
import { Link } from 'react-router';
import { formatTaskDue, formatTaskSpan, taskStatusOf, taskTickOf, type TaskSummary } from '@qlcv/shared';
import { taskPagePath } from '../../app/paths';
import { FLASH_CLASS, useFlashing } from '../../lib/flash';
import { formatDateTime } from '../../lib/format';
import { StatusPill } from './StatusPill';
import type { BackTarget } from './taskBack';
import styles from './TaskList.module.css';

/** Dấu tích của ô đánh dấu. */
const TICK_ICON = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

/** Viền nét đứt của ô "phải vào trang". */
const DASH_ICON = (
  <svg className={styles.dash} viewBox="0 0 22 22" aria-hidden="true">
    <rect x="1" y="1" width="20" height="20" rx="5.5" pathLength="48" />
  </svg>
);

/**
 * Khóa của một việc (khóa 't<mã>' của bản mẫu): chớp sáng dòng việc (vừa thêm, vừa đổi, vừa hoàn tác), mỗi việc chờ một thao tác một lúc.
 * @param taskId  id việc
 * @returns       vd 'viec:5'
 */
export const taskKey = (taskId: number) => `viec:${taskId}`;

interface TaskRowProps {
  task: TaskSummary;
  /** người đang xem */
  userId: string;
  /** giờ Việt Nam hiện tại */
  now: string;
  /** ghi nhóm của việc cạnh tên (Việc của tôi) */
  showTeam: boolean;
  /** trang đang đứng: trang việc có nút quay lại về đây */
  backTo: BackTarget;
}

/**
 * Dòng việc.
 * @param props  xem TaskRowProps
 * @returns      <div>
 */
export function TaskRow({ task, userId, now, showTeam, backTo }: TaskRowProps) {
  const status = taskStatusOf(task, now);
  const tick = taskTickOf(task, userId, task.canApprove);
  const completed = task.status === 'done';
  // Thời gian: khung thời gian ("Diễn ra …") hoặc hạn chót
  const when = task.start && task.end ? formatTaskSpan({ start: task.start, end: task.end, allDay: task.allDay, repeat: task.repeat }) : task.due ? formatTaskDue(task.due, task.allDay) : 'Chưa có hạn';
  const doers = task.doers.length ? task.doers.map((doer) => doer.user.name).join(', ') : 'Chưa phân công';
  const linkProps = { to: taskPagePath(task.id), state: { backTo } };
  const rowRef = useRef<HTMLDivElement>(null);
  const flashing = useFlashing(taskKey(task.id), rowRef);

  return (
    <div ref={rowRef} className={`${styles.item} ${completed ? styles.completed : ''} ${tick.mineDone ? styles.mineDone : ''} ${flashing ? FLASH_CLASS : ''}`}>
      <Link {...linkProps} className={`${styles.check} ${styles[tick.kind]}`} title={tick.tip} aria-label={`${tick.tip}: ${task.title}`} tabIndex={-1}>
        {tick.kind === 'checked' || tick.mineDone ? TICK_ICON : tick.kind === 'go' ? DASH_ICON : null}
      </Link>
      <Link {...linkProps} className={styles.link} aria-label={`Mở chi tiết: ${task.title}`}>
        <span className={styles.main}>
          <span className={styles.titleRow}>
            <span className={styles.title}>
              <span className={styles.titleText}>{task.title}</span>
            </span>
            {showTeam && <span className={styles.team}>{task.team.personal ? 'Cá nhân' : `Nhóm ${task.team.name}`}</span>}
          </span>
          <span className={styles.meta}>
            <StatusPill status={status} small />
            <span className={`${styles.due} ${task.start ? styles.isWhen : ''} ${status === 'late' ? styles.late : ''}`}>{when}</span>
          </span>
          <span className={styles.people}>
            <span>
              <b>Tạo:</b> {task.ai ? <span className={styles.ai}>AI</span> : (task.createdBy?.name ?? 'Chưa có')} · {formatDateTime(task.createdAt)}
            </span>
            <span>
              <b>Theo dõi:</b> {task.follower?.name ?? 'Chưa có'}
            </span>
            <span>
              <b>Thực hiện:</b> {doers}
            </span>
          </span>
        </span>
        <span className={styles.goText} aria-hidden="true">
          Chi tiết ›
        </span>
      </Link>
    </div>
  );
}
