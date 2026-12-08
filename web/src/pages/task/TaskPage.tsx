/* Trang việc (#/viec/<id>, task-detail.js của bản mẫu): ‹ Quay lại · đầu trang (nhãn Công việc #id, tên việc; nút mở khung, Sửa, Xóa, Đã đọc, Đăng kí / Hủy đăng kí, Tiếp nhận) ·
   thông báo theo trạng thái · Nội dung (việc Chờ duyệt: nút Sửa cho người duyệt) · Nguồn · Đăng kí (việc cho tự đăng kí) · Báo cáo tiến độ (việc đã giao; nút Thêm báo cáo) ·
   khung Dự kiến giao việc (việc Chờ duyệt: đổi phân công, Duyệt và giao) · hàng nút dính đáy (Báo xong phần việc của tôi, Xác nhận hoàn thành) ·
   khung Thông tin công việc (Thông tin chung có Nhóm công việc, ô chọn Nhóm công việc của tôi; Người liên quan có nút Đổi người; Lịch sử). */
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  TASK_ACCEPT_LABEL,
  TASK_ACCEPT_ROLES,
  TASK_MESSAGES,
  canAcceptTask,
  canCompleteTask,
  canDeleteTask,
  canEditTask,
  canFinishTask,
  canReassignTask,
  canReportTask,
  formatTaskDue,
  formatTaskSpan,
  msBetween,
  showsCompleteTask,
  showsTaskReports,
  taskGoneText,
  taskStatusOf,
  vietnamNow,
  type TaskDetail,
  type TaskStatus,
} from '@qlcv/shared';
import { useTask } from '../../api/tasks';
import { PAGE_ICON } from '../../app/pageIcons';
import { ActionBar } from '../../components/ActionBar';
import { BackButton } from '../../components/BackButton';
import { Button } from '../../components/Button';
import { DetailHead } from '../../components/DetailHead';
import { EditIcon, TrashIcon } from '../../components/FieldList';
import { InfoPanel, InfoPanelColumns, InfoPanelToggle, InfoSection, PanelSection, useInfoPanel } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { RichTextView } from '../../components/rich-text/RichTextView';
import { Timeline } from '../../components/Timeline';
import { useAuth } from '../../features/auth/useAuth';
import { StatusPill } from '../../features/tasks/StatusPill';
import { TaskEditDialog, type TaskEditTitle } from '../../features/tasks/TaskEditDialog';
import { TaskReassignDialog } from '../../features/tasks/TaskReassignDialog';
import { TaskReportDialog } from '../../features/tasks/TaskReportDialog';
import { useTaskBackTarget } from '../../features/tasks/taskBack';
import { taskHistoryEvents } from '../../features/tasks/taskHistory';
import { taskKey } from '../../features/tasks/taskKey';
import { useTaskActions, useTaskDeleting } from '../../features/tasks/useTaskActions';
import { TeamLink } from '../../features/teams/TeamLink';
import { flash } from '../../lib/flash';
import { formatDateTime, formatDuration } from '../../lib/format';
import pageStyles from '../../styles/page.module.css';
import { TaskPlanSection } from './TaskPlanSection';
import { MyWorkGroupSelect } from './MyWorkGroupSelect';
import { TaskReportsSection } from './TaskReportsSection';
import { TaskSignupButtons, TaskSignupSection } from './TaskSignupSection';
import { TaskSourcesSection } from './TaskSourcesSection';
import styles from './TaskPage.module.css';

/** Tên khung bên phải, cũng là chữ trên nút mở khung. */
const SIDE_PANEL_TITLE = 'Thông tin công việc';

/** Khóa nhớ ẩn khung, nhớ thu gọn từng mục (dùng chung mọi việc). */
const SIDE_PANEL_STORAGE_KEY = 'taskPanel.hidden';
const SECTION_STORAGE_KEY = { general: 'taskPanel.general.collapsed', people: 'taskPanel.people.collapsed', history: 'taskPanel.history.collapsed' };

/**
 * Trang việc: tải việc, vẽ trang.
 * @returns  trang việc, hoặc báo lỗi (không có, không xem được)
 */
export function TaskPage() {
  const taskId = Number(useParams().taskId);
  const navigate = useNavigate();
  const taskQuery = useTask(taskId);
  const backTarget = useTaskBackTarget(taskQuery.data ?? null);
  const loadError = loadErrorMessage(taskQuery);
  const backButton = <BackButton label={backTarget.label} onClick={() => navigate(backTarget.path)} />;

  // Rời trang việc: việc vừa xem chớp ở trang mới và cuộn tới (như route() của bản mẫu); sang việc khác thì trang việc không có dòng việc nên không thấy gì
  useEffect(() => () => flash([taskKey(taskId)], true), [taskId]);

  if (!taskQuery.data) {
    return (
      <div className={pageStyles.page}>
        {backButton}
        {loadError ? <LoadError message={loadError} /> : <p className={styles.muted}>Đang tải công việc…</p>}
      </div>
    );
  }
  return <TaskLoaded task={taskQuery.data} backButton={backButton} backPath={backTarget.path} />;
}

/**
 * Câu thông báo theo trạng thái (taskNotice của bản mẫu).
 * @param task    việc
 * @param status  trạng thái hiện
 * @param now     giờ Việt Nam hiện tại
 * @returns       câu, phần đầu in đậm
 */
function noticeText(task: TaskDetail, status: TaskStatus, now: string): ReactNode {
  const doerCount = task.doers.length;
  const acceptedCount = task.doers.filter((doer) => doer.acceptedAt).length;
  const finishedLine = `${task.doers.filter((doer) => doer.finishedAt).length}/${doerCount} người thực hiện đã báo xong phần việc.`;
  const left = task.due ? msBetween(now, task.due) : 0;
  switch (status) {
    case 'signup':
      return (
        <>
          <b>Đang mở đăng kí:</b> {task.signupCount}/{task.need ?? 1} người đã đăng kí, hạn đăng kí {task.closeAt ? formatDateTime(task.closeAt) : '—'}. Hết hạn đăng kí, người có
          quyền Duyệt và giao việc bấm Chốt người ở trang Lịch để giao việc.
        </>
      );
    case 'proposed':
      // Về Chờ duyệt vì có người rời nhóm: câu đầu ghi ai đã rời, còn lại như Chờ duyệt thường
      return (
        <>
          <b>Chờ duyệt.</b>{' '}
          {task.regive ? `${taskGoneText(task.regive.gone)} đã rời nhóm.` : task.ai ? 'AI đề xuất việc này từ nguồn.' : `${task.createdBy?.name ?? 'Có người'} thêm việc này.`} Người có
          quyền duyệt chọn người theo dõi, người thực hiện và hạn chót rồi bấm Duyệt và giao.
        </>
      );
    case 'assigned':
      return (
        <>
          <b>Đã giao, chờ tiếp nhận.</b> Người theo dõi {task.followerAcceptedAt ? 'đã' : 'chưa'} tiếp nhận; {acceptedCount}/{doerCount} người thực hiện đã tiếp nhận. Việc
          chuyển sang Đang làm khi tất cả đã tiếp nhận.
        </>
      );
    case 'doing':
      return (
        <>
          <b>Đang làm.</b> {finishedLine}
        </>
      );
    case 'soon':
      return (
        <>
          <b>Sắp tới hạn:</b> còn {formatDuration(left)}. {finishedLine}
        </>
      );
    case 'late':
      return (
        <>
          <b>Quá hạn {formatDuration(-left)}.</b> {finishedLine}
        </>
      );
    case 'ontime':
      return (
        <>
          <b>Đã hoàn thành lúc {formatDateTime(task.doneAt!)}</b>, đúng hạn.
        </>
      );
    case 'overdone':
      return (
        <>
          <b>Đã hoàn thành lúc {formatDateTime(task.doneAt!)}</b>, trễ {formatDuration(msBetween(task.due!, task.doneAt!))} so với hạn chót.
        </>
      );
  }
}

/**
 * Thẻ một người ở mục Người liên quan: tên, dưới là các mốc; chưa có mốc nào thì "Chưa tiếp nhận".
 * @param name  họ tên
 * @param rows  các mốc [tên mốc, giờ Việt Nam]
 * @returns     <li>
 */
function PersonCard({ name, rows }: { name: string; rows: readonly (readonly [string, string])[] }) {
  return (
    <li className={styles.item}>
      <span className={styles.itemTitle}>{name}</span>
      {rows.length ? (
        <dl className={styles.itemRows}>
          {rows.map(([label, at]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{formatDateTime(at)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <span className={styles.itemWarn}>Chưa tiếp nhận</span>
      )}
    </li>
  );
}

/** Hộp đang mở: Sửa (tên hộp theo nút đã bấm) · Đổi người · Thêm báo cáo tiến độ. */
type OpenDialog = { kind: 'edit'; title: TaskEditTitle } | { kind: 'reassign' } | { kind: 'report' } | null;

/**
 * Trang việc khi đã tải xong.
 * @param task        việc
 * @param backButton  nút ‹ Quay lại
 * @param backPath    trang sang khi xóa xong việc (trang của nút ‹ Quay lại)
 * @returns           khung trang
 */
function TaskLoaded({ task, backButton, backPath }: { task: TaskDetail; backButton: ReactNode; backPath: string }) {
  const { user } = useAuth();
  const { scheduleAccept, scheduleFinish, scheduleComplete, scheduleDelete, isPending } = useTaskActions();
  const deleting = useTaskDeleting(task.id);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const sidePanel = useInfoPanel(SIDE_PANEL_STORAGE_KEY);
  const now = vietnamNow();
  const status = taskStatusOf(task, now);
  const late = status === 'late';
  const proposed = task.status === 'proposed';
  const assigned = !proposed && task.status !== 'signup';
  // Mục Người liên quan: việc đã giao, kể cả việc đang chờ giao lại
  const showsPeople = assigned || task.regive !== null;

  // Thông tin chung: nhóm, nhóm công việc (của nhóm; việc cá nhân không có), nhóm công việc của tôi, trạng thái, hạn đăng kí / số người cần (đang mở đăng kí),
  // khung thời gian hoặc hạn chót, còn lại / quá hạn (việc đã giao, chưa xong)
  const lateClass = late ? styles.lateText : undefined;
  const generalRows: [string, ReactNode][] = [
    ['Nhóm', <TeamLink key="team" team={task.team} />],
    ...(task.workGroup && !task.team.personal ? ([['Nhóm công việc', <span key="workGroup" className={styles.workGroupTag}>{task.workGroup.name}</span>]] as [string, ReactNode][]) : []),
    ['Nhóm công việc của tôi', <MyWorkGroupSelect key="myWorkGroup" task={task} />],
    ['Trạng thái', <StatusPill key="status" status={status} />],
    ...(task.status === 'signup' && task.closeAt ? ([['Hạn đăng kí', formatDateTime(task.closeAt)], ['Số người cần', String(task.need ?? 1)]] as [string, ReactNode][]) : []),
    task.start && task.end
      ? ['Khung thời gian', <span key="when" className={lateClass}>{formatTaskSpan({ start: task.start, end: task.end, allDay: task.allDay, repeat: task.repeat })}</span>]
      : ['Hạn chót', task.due ? <span key="when" className={lateClass}>{formatTaskDue(task.due, task.allDay)}</span> : <span key="when" className={styles.need}>Chưa có</span>],
  ];
  if (task.due && assigned && task.status !== 'done') {
    const left = msBetween(now, task.due);
    generalRows.push(left < 0 ? ['Quá hạn', <span key="late" className={styles.lateText}>{formatDuration(-left)}</span>] : ['Còn lại', formatDuration(left)]);
  }

  // Nút ở đầu trang: mở khung Thông tin công việc · Sửa (việc chưa xong; người duyệt, theo dõi, thêm việc) · Xóa (người duyệt, người thêm việc; đang chờ xóa thì ghi "Đang chờ xóa") ·
  // Đã đọc, Đăng kí / Hủy đăng kí (việc còn nhận đăng kí) · Tiếp nhận (theo dõi) / (thực hiện) phần mình chưa tiếp nhận ở việc Đã giao
  const pending = isPending(task.id);
  const headActions = (
    <>
      <InfoPanelToggle panel={sidePanel} label={SIDE_PANEL_TITLE} />
      {canEditTask(task.canApprove, task, user.id) && (
        <Button disabled={pending} onClick={() => setDialog({ kind: 'edit', title: 'Sửa công việc' })}>
          <EditIcon size={16} />
          Sửa
        </Button>
      )}
      {deleting ? (
        <span className={styles.pendingLabel}>Đang chờ xóa</span>
      ) : (
        canDeleteTask(task.canApprove, task, user.id) && (
          <Button variant="danger" disabled={pending} aria-label={`Xóa công việc ${task.title}`} onClick={() => scheduleDelete(task, backPath)}>
            <TrashIcon size={16} />
            Xóa
          </Button>
        )
      )}
      <TaskSignupButtons task={task} inHead pending={pending} />
      {TASK_ACCEPT_ROLES.filter((role) => canAcceptTask(task, user.id, role)).map((role) => (
        <Button key={role} variant="primary" disabled={pending} onClick={() => scheduleAccept(task, role)}>
          {TASK_ACCEPT_LABEL[role]}
        </Button>
      ))}
    </>
  );

  // Hàng nút ở đáy: Báo xong phần việc của tôi (người thực hiện chưa báo xong) · Xác nhận hoàn thành (người theo dõi; khóa đến khi mọi người báo xong)
  const showFinish = canFinishTask(task, user.id);
  const showComplete = showsCompleteTask(task, user.id);
  const completable = canCompleteTask(task, user.id);
  const bottomBar = (showFinish || showComplete) && (
    <ActionBar>
      {showFinish && (
        <Button variant="primary" disabled={pending} onClick={() => scheduleFinish(task)}>
          Báo xong phần việc của tôi
        </Button>
      )}
      {showComplete && (
        <Button variant="ok" disabled={pending || !completable} title={completable ? undefined : TASK_MESSAGES.completeLocked} onClick={() => scheduleComplete(task)}>
          Xác nhận hoàn thành
        </Button>
      )}
    </ActionBar>
  );

  // Người theo dõi chờ người làm: nhắc nút Xác nhận hoàn thành mở khi nào
  const waitingDoers = showComplete && !completable;

  return (
    <div className={pageStyles.page}>
      {backButton}
      <DetailHead kind="task" icon={PAGE_ICON.myTasks} label={`Công việc #${task.id}`} title={task.title} actions={headActions} />

      <div className={`${styles.notice} ${styles[`notice_${status}`] ?? ''}`} role="status">
        <p>{noticeText(task, status, now)}</p>
        {waitingDoers && <p className={styles.noticeNote}>Nút Xác nhận hoàn thành mở khi tất cả người thực hiện đã báo xong phần việc.</p>}
      </div>

      <InfoPanelColumns panel={sidePanel}>
        <div className={styles.main}>
          <section className={styles.section}>
            {proposed && task.canApprove ? (
              <div className={styles.sectionHeadRow}>
                <h2>Nội dung</h2>
                <button type="button" className={styles.sectionAction} disabled={pending} onClick={() => setDialog({ kind: 'edit', title: 'Sửa nội dung' })}>
                  Sửa
                </button>
              </div>
            ) : (
              <h2>Nội dung</h2>
            )}
            <RichTextView value={task.content} />
          </section>
          <TaskSourcesSection task={task} />
          {task.signupPeople && <TaskSignupSection task={task} pending={pending} />}
          {showsTaskReports(task) && (
            <TaskReportsSection task={task} canReport={canReportTask(task, user.id)} pending={pending} onAdd={() => setDialog({ kind: 'report' })} />
          )}
          {/* Sửa thời gian ở hộp Sửa thì khung vẽ lại theo thời gian mới */}
          {proposed && <TaskPlanSection key={[task.due, task.start, task.end, task.allDay, JSON.stringify(task.repeat)].join('|')} task={task} />}
          {bottomBar}
        </div>

        <InfoPanel panel={sidePanel} title={SIDE_PANEL_TITLE}>
          <InfoSection title="Thông tin chung" storageKey={SECTION_STORAGE_KEY.general} rows={generalRows} />
          {showsPeople && (
            <PanelSection
              title="Người liên quan"
              storageKey={SECTION_STORAGE_KEY.people}
              action={
                canReassignTask(task.canApprove, task) && (
                  <button type="button" disabled={pending} onClick={() => setDialog({ kind: 'reassign' })}>
                    Đổi người
                  </button>
                )
              }
            >
              {task.approvedBy && task.approvedAt && (
                <>
                  <p className={styles.peopleGroup}>Người phê duyệt</p>
                  <ul className={styles.itemList}>
                    <PersonCard name={task.approvedBy.name} rows={[['Duyệt lúc', task.approvedAt]]} />
                  </ul>
                </>
              )}
              <p className={styles.peopleGroup}>Theo dõi</p>
              {task.follower ? (
                <ul className={styles.itemList}>
                  <PersonCard
                    name={task.follower.name}
                    rows={[
                      ...(task.followerAcceptedAt ? [['Tiếp nhận', task.followerAcceptedAt] as const] : []),
                      ...(task.status === 'done' && task.doneAt ? [['Xác nhận xong', task.doneAt] as const] : []),
                    ]}
                  />
                </ul>
              ) : (
                <p className={styles.need}>Chưa có</p>
              )}
              <p className={styles.peopleGroup}>Thực hiện ({task.doers.length})</p>
              {task.doers.length ? (
                <ul className={styles.itemList}>
                  {task.doers.map((doer) => (
                    <PersonCard
                      key={doer.user.id}
                      name={doer.user.name}
                      rows={[...(doer.acceptedAt ? [['Tiếp nhận', doer.acceptedAt] as const] : []), ...(doer.finishedAt ? [['Xong phần việc', doer.finishedAt] as const] : [])]}
                    />
                  ))}
                </ul>
              ) : (
                <p className={styles.need}>Chưa có</p>
              )}
            </PanelSection>
          )}
          <PanelSection title="Lịch sử" count={task.history.length} storageKey={SECTION_STORAGE_KEY.history}>
            <Timeline events={taskHistoryEvents(task)} />
          </PanelSection>
        </InfoPanel>
      </InfoPanelColumns>

      <TaskEditDialog task={dialog?.kind === 'edit' ? task : null} title={dialog?.kind === 'edit' ? dialog.title : 'Sửa công việc'} onClose={() => setDialog(null)} />
      <TaskReassignDialog task={dialog?.kind === 'reassign' ? task : null} onClose={() => setDialog(null)} />
      <TaskReportDialog task={dialog?.kind === 'report' ? task : null} onClose={() => setDialog(null)} />
    </div>
  );
}
