/* Đăng kí ở trang việc (signup-ui.js của bản mẫu; docs 05): các nút Đã đọc, Đăng kí / Hủy đăng kí (đầu trang và đầu mục) ·
   mục Đăng kí: ai đăng kí, lúc nào, sau khi chốt thì Được xếp / Không được xếp; người có quyền Xem thành viên thấy thêm ai Đã đọc, ai Chưa đọc. */
import { canMarkTaskRead, canRegisterTask, canUnregisterTask, vietnamNow, type TaskDetail, type TaskRegistrationEntry } from '@qlcv/shared';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { useTaskActions } from '../../features/tasks/useTaskActions';
import { formatDateTime } from '../../lib/format';
import pageStyles from './TaskPage.module.css';
import styles from './TaskSignupSection.module.css';

/**
 * Các nút Đã đọc, Đăng kí / Hủy đăng kí của việc (regButtons của bản mẫu): hai nút riêng, không dùng một nút bấm lại là hủy.
 * @param task     việc
 * @param inHead   ở đầu trang (nút thường, Đăng kí là nút chính); không: nút chữ ở đầu mục Đăng kí
 * @param pending  việc đang chờ một thao tác 10 giây: khóa nút
 * @returns        các nút; việc không còn nhận đăng kí: không có gì
 */
export function TaskSignupButtons({ task, inHead, pending }: { task: TaskDetail; inHead: boolean; pending: boolean }) {
  const { scheduleRegister, scheduleUnregister, scheduleMarkRead } = useTaskActions();
  const now = vietnamNow();
  const buttons = [
    canMarkTaskRead(task, now) && { key: 'read', label: 'Đã đọc', primary: false, onClick: () => scheduleMarkRead(task) },
    canRegisterTask(task, now) && { key: 'register', label: 'Đăng kí', primary: true, onClick: () => scheduleRegister(task) },
    canUnregisterTask(task, now) && { key: 'unregister', label: 'Hủy đăng kí', primary: false, onClick: () => scheduleUnregister(task) },
  ].filter((button) => button !== false);
  return buttons.map((button) =>
    inHead ? (
      <Button key={button.key} variant={button.primary ? 'primary' : undefined} disabled={pending} onClick={button.onClick}>
        {button.label}
      </Button>
    ) : (
      <button key={button.key} type="button" className={pageStyles.sectionAction} disabled={pending} onClick={button.onClick}>
        {button.label}
      </button>
    ),
  );
}

/**
 * Tên người kèm chữ cái đại diện.
 * @param name  họ tên
 * @returns     <span>
 */
function PersonName({ name }: { name: string }) {
  return (
    <span className={styles.name}>
      <Avatar name={name} size="sm" />
      {name}
    </span>
  );
}

/**
 * Tên một nhóm người, số người bên cạnh (nhóm trống chỉ còn số 0).
 * @param label  tên nhóm
 * @param count  số người
 * @returns      <p>
 */
function GroupLabel({ label, count }: { label: string; count: number }) {
  return (
    <p className={styles.group}>
      {label} <span className={styles.count}>{count}</span>
    </p>
  );
}

/**
 * Các ô người đã đọc / chưa đọc, xếp hàng ngang.
 * @param people  người, kèm lúc bấm Đã đọc (chưa đọc: không có)
 * @returns       <ul>, hoặc không có gì khi trống
 */
function PeopleChips({ people }: { people: { user: { id: string; name: string }; at?: string }[] }) {
  if (!people.length) return null;
  return (
    <ul className={styles.chips}>
      {people.map(({ user, at }) => (
        <li key={user.id} className={`${styles.chip} ${at ? '' : styles.unread}`}>
          <Avatar name={user.name} size="sm" />
          <span className={styles.chipText}>
            {user.name}
            {at && <small>{formatDateTime(at)}</small>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Mục Đăng kí (regSection của bản mẫu).
 * @param task     việc có signupPeople
 * @param pending  việc đang chờ một thao tác 10 giây: khóa nút
 * @returns        <section>
 */
export function TaskSignupSection({ task, pending }: { task: TaskDetail; pending: boolean }) {
  const people = task.signupPeople!;
  const now = vietnamNow();
  const open = task.status === 'signup';
  const need = task.need ?? 1;

  // Người đã đăng kí, kèm nhãn Được xếp (di chuột xem lí do) / Không được xếp sau khi chốt
  const doerIds = new Set(task.doers.map((doer) => doer.user.id));
  const tagOf = (entry: TaskRegistrationEntry) =>
    doerIds.has(entry.user.id) ? (
      <span className={`${styles.tag} ${styles.picked}`} title={entry.reason ?? undefined}>
        Được xếp
      </span>
    ) : (
      !open && <span className={styles.tag}>Không được xếp</span>
    );
  const registrationList = people.registrations.length > 0 && (
    <ol className={styles.list}>
      {people.registrations.map((entry, index) => (
        <li key={entry.user.id}>
          <span className={styles.number}>{index + 1}</span>
          <PersonName name={entry.user.name} />
          <small>{formatDateTime(entry.at)}</small>
          {tagOf(entry) || <span />}
        </li>
      ))}
    </ol>
  );

  // Dòng cạnh tên mục: số người đăng kí, cần bao nhiêu, hạn đăng kí (còn mở)
  const closeText = open && task.closeAt ? ` · hạn đăng kí ${formatDateTime(task.closeAt)}${task.closeAt <= now ? ' (đã hết hạn)' : ''}` : '';
  return (
    <section className={pageStyles.section}>
      <div className={pageStyles.sectionHeadRow}>
        <h2 className={styles.title}>Đăng kí</h2>
        <span className={styles.summary}>
          {people.registrations.length} người đăng kí · cần {need}
          {closeText}
        </span>
        <span className={styles.actions}>
          <TaskSignupButtons task={task} inHead={false} pending={pending} />
        </span>
      </div>
      {people.reads && people.unread ? (
        // Xem được thành viên: ba nhóm Đã đăng kí, Đã đọc, Chưa đọc
        <div>
          <GroupLabel label="Đã đăng kí" count={people.registrations.length} />
          {registrationList}
          <GroupLabel label={open && task.closeAt && task.closeAt > now ? 'Đã đọc' : 'Đã đọc, không đăng kí'} count={people.reads.length} />
          <PeopleChips people={people.reads} />
          <GroupLabel label="Chưa đọc" count={people.unread.length} />
          <PeopleChips people={people.unread.map((user) => ({ user }))} />
        </div>
      ) : (
        registrationList || <p className={pageStyles.muted}>Chưa có ai đăng kí.</p>
      )}
    </section>
  );
}
