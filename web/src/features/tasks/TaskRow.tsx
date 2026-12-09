/* Một dòng việc của danh sách (todoRow của bản mẫu): ô đánh dấu, tên (kèm nhóm ở Việc của tôi, nhãn nhóm công việc), trạng thái, hạn chót, người tạo / theo dõi / thực hiện,
   dòng nguồn (biểu tượng loại, tên nguồn, loại nguồn; không gắn nguồn: "Không có nguồn"), Chi tiết ›.
   Bấm dòng mở trang việc. Ô đánh dấu: bước tiếp theo của mình làm được bằng một cú bấm (báo xong, xác nhận hoàn thành) thì bấm là tích ô, gạch tên, chờ 10 giây
   (bấm lại là hoàn tác), hết giờ thì dòng thu lại rồi sang nhóm mới; không thì ô dẫn vào trang việc. Chữ khớp ô tìm tô vàng (tên, nhóm, nhóm công việc, người, nguồn). */
import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { SOURCE_TYPE_LABEL, TASK_ORIGIN_GROUP_LABEL, formatTaskWhen, taskStatusOf, taskTickOf, type TaskSummary } from '@qlcv/shared';
import { taskPagePath } from '../../app/paths';
import { FLASH_CLASS, useFlashing } from '../../lib/flash';
import { useRowLeave } from '../../lib/rowLeave';
import { useUndoable } from '../undo/UndoProvider';
import { formatDateTime } from '../../lib/format';
import { Highlight } from '../../components/table/Highlight';
import { FolderIcon } from '../source-groups/FolderIcon';
import { SourceTypeIcon } from '../sources/SourceTypeIcon';
import { SOURCE_TYPE_CLASS } from '../sources/SourceTypePill';
import { StatusPill } from './StatusPill';
import type { BackTarget } from './taskBack';
import { taskKey } from './taskKey';
import { useTaskActions } from './useTaskActions';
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

interface TaskRowProps {
  task: TaskSummary;
  /** người đang xem */
  userId: string;
  /** giờ Việt Nam hiện tại */
  now: string;
  /** ghi nhóm của việc cạnh tên (Việc của tôi) */
  showTeam: boolean;
  /** nhãn nhóm công việc: của nhóm (thẻ Phân công) · của tôi (Việc của tôi) */
  workGroupView: 'team' | 'mine';
  /** trang đang đứng: trang việc có nút quay lại về đây */
  backTo: BackTarget;
  /** chữ tìm đã gửi (tô vàng chữ khớp); không tìm: '' */
  search: string;
  /** phần thêm dưới dòng (đoạn trích của việc ở trang nguồn); không có: bỏ trống */
  extra?: ReactNode;
}

/**
 * Dòng việc.
 * @param props  xem TaskRowProps
 * @returns      <div>
 */
export function TaskRow({ task, userId, now, showTeam, workGroupView, backTo, search, extra }: TaskRowProps) {
  const status = taskStatusOf(task, now);
  const tick = taskTickOf(task, userId, task.canApprove);
  const completed = task.status === 'done';
  // Thời gian: khung thời gian ("Diễn ra …") hoặc hạn chót
  const when = formatTaskWhen(task);
  // Đang mở đăng kí: số người đã đăng kí / cần (như bản mẫu)
  const doers =
    task.status === 'signup' ? `${task.signupCount}/${task.need ?? 1} người đã đăng kí` : task.doers.length ? task.doers.map((doer) => doer.user.name).join(', ') : 'Chưa phân công';
  const workGroup = workGroupView === 'mine' ? task.myWorkGroup : task.workGroup;
  const linkProps = { to: taskPagePath(task.id), state: { backTo } };
  const key = taskKey(task.id);
  const rowRef = useRef<HTMLDivElement>(null);
  const flashing = useFlashing(key, rowRef);
  const undoable = useUndoable();
  const { scheduleTick } = useTaskActions();
  // Đang chờ 10 giây, hoặc đang thu dòng để gửi: ô vẫn tích, tên vẫn gạch
  const leaving = useRowLeave(key, rowRef, styles.leaving);
  const ticking = undoable.isPending(key) || leaving;
  const action = tick.action;
  const checkProps = { className: `${styles.check} ${styles[tick.kind]}`, 'aria-label': `${tick.tip}: ${task.title}` };

  return (
    <div ref={rowRef} className={`${styles.item} ${extra ? styles.hasExtra : ''} ${completed ? styles.completed : ''} ${tick.mineDone ? styles.mineDone : ''} ${ticking ? `${styles.ticking} ${styles.struck}` : ''} ${flashing ? FLASH_CLASS : ''}`}>
      {action ? (
        <button
          type="button"
          {...checkProps}
          title={ticking ? 'Bấm để hoàn tác' : tick.tip}
          aria-pressed={ticking}
          disabled={leaving}
          // bấm nhanh vào ô không bôi chữ của dòng
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => (ticking ? undoable.undo(key) : scheduleTick(task, action))}
        >
          {TICK_ICON}
        </button>
      ) : (
        <Link {...linkProps} {...checkProps} title={tick.tip} tabIndex={-1}>
          {tick.kind === 'checked' || tick.mineDone || tick.ticked ? TICK_ICON : tick.kind === 'go' ? DASH_ICON : null}
        </Link>
      )}
      <Link {...linkProps} className={styles.link} aria-label={`Mở chi tiết: ${task.title}`}>
        <span className={styles.main}>
          <span className={styles.titleRow}>
            <span className={styles.title}>
              <span className={styles.titleText}>
                <Highlight text={task.title} query={search} />
              </span>
            </span>
            {showTeam && (
              <span className={styles.team}>
                <Highlight text={task.team.personal ? 'Cá nhân' : `Nhóm ${task.team.name}`} query={search} />
              </span>
            )}
            {workGroup && (
              <span className={styles.workGroup} title={workGroupView === 'mine' ? 'Nhóm công việc của riêng bạn' : 'Nhóm công việc'}>
                <Highlight text={workGroup.name} query={search} />
              </span>
            )}
          </span>
          <span className={styles.meta}>
            <StatusPill status={status} small />
            <span className={`${styles.due} ${task.start ? styles.isWhen : ''} ${status === 'late' ? styles.late : ''}`}>{when}</span>
          </span>
          <span className={styles.people}>
            <span>
              <b>Tạo:</b> {task.ai ? <span className={styles.ai}>AI</span> : <Highlight text={task.createdBy?.name ?? 'Chưa có'} query={search} />} ·{' '}
              {formatDateTime(task.createdAt)}
            </span>
            <span>
              <b>Theo dõi:</b> <Highlight text={task.follower?.name ?? 'Chưa có'} query={search} />
            </span>
            <span>
              <b>Thực hiện:</b> <Highlight text={doers} query={search} />
            </span>
          </span>
          {task.origin ? (
            <span className={styles.origin}>
              {task.origin.kind === 'group' ? (
                <span className={`${styles.originIcon} ${styles.isGroup}`}>
                  <FolderIcon size={14} />
                </span>
              ) : (
                <span className={`${styles.originIcon} ${SOURCE_TYPE_CLASS[task.origin.type]}`}>
                  <SourceTypeIcon type={task.origin.type} size={14} />
                </span>
              )}
              <span className={styles.originText}>
                <Highlight text={task.origin.title} query={search} />{' '}
                <span className={styles.originType}>· {task.origin.kind === 'group' ? TASK_ORIGIN_GROUP_LABEL : SOURCE_TYPE_LABEL[task.origin.type]}</span>
              </span>
            </span>
          ) : (
            <span className={styles.origin}>Không có nguồn</span>
          )}
        </span>
        <span className={styles.goText} aria-hidden="true">
          Chi tiết ›
        </span>
      </Link>
      {extra && <div className={styles.extra}>{extra}</div>}
    </div>
  );
}
