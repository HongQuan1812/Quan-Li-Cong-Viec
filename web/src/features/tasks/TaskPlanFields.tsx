/* Ô phân công, ô thời gian của việc (assignModeField, doerChecks, taskTimeField của bản mẫu): dùng chung cho form Thêm việc, khung Phân công của việc Chờ duyệt,
   hộp Sửa công việc, hộp Đổi người.
   Phân công: Theo dõi · Người thực hiện: Giao cho người (Thực hiện) / Cho thành viên tự đăng kí (Số người cần, Hạn đăng kí); việc đã giao chỉ có Theo dõi, Thực hiện.
   Thời gian: Hạn chót / Khung thời gian (Từ, Đến, Cả ngày, Lặp lại; việc mới lặp lại thì chọn Tạo thành một việc / mỗi buổi một việc). */
import { useId } from 'react';
import { WEEKDAY_NAMES, monthByOptions, repeatYearLabel, vietnamNow, weekdayOf, type Person, type TaskFormErrors, type TaskRepeatKind } from '@qlcv/shared';
import { ChoiceList, ChoiceOption } from '../../components/ChoiceList';
import { DateTimeInput, DEFAULT_TIME } from '../../components/DateTimeInput';
import { Field } from '../../components/Field';
import { Segmented } from '../../components/Segmented';
import { SelectPlaceholder } from '../../components/SelectPlaceholder';
import { isIsoDate } from '../../lib/format';
import { dayBefore, type TaskPlanDraft } from './taskPlanDraft';
import styles from './TaskPlanFields.module.css';

/**
 * Đổi một số ô của bản soạn.
 * @param changes  các ô đổi
 * @param field    ô báo lỗi cần xóa câu lỗi (người dùng vừa sửa ô đó)
 */
export type TaskPlanChange = (changes: Partial<TaskPlanDraft>, field: keyof TaskFormErrors) => void;

/**
 * Điền sẵn hạn đăng kí của việc cho tự đăng kí: 17:00 ngày trước lúc bắt đầu (khung thời gian) hoặc ngày trước hạn chót.
 * Chỉ điền khi đang chọn tự đăng kí, ô hạn đăng kí còn trống và giờ điền sẵn chưa qua.
 * @param draft  bản soạn sau khi đổi
 * @returns      ô hạn đăng kí cần điền; không điền: {}
 */
function signupCloseFill(draft: TaskPlanDraft): Partial<TaskPlanDraft> {
  if (draft.assignMode !== 'signup' || draft.closeAt.date.trim()) return {};
  const timeDay = draft.timeKind === 'span' ? draft.start.date : draft.due.date;
  const closeDay = isIsoDate(timeDay) ? dayBefore(timeDay) : '';
  return closeDay && `${closeDay}T${DEFAULT_TIME}` > vietnamNow() ? { closeAt: { date: closeDay, time: DEFAULT_TIME } } : {};
}

interface TaskPeopleFieldsProps {
  draft: TaskPlanDraft;
  onChange: TaskPlanChange;
  errors: TaskFormErrors;
  /** người chọn được (thành viên nhóm) */
  people: readonly Person[];
  /** giao cho người thì phải chọn đủ người (thêm và giao) */
  peopleRequired: boolean;
  /** có nút chọn Giao cho người / Cho thành viên tự đăng kí; việc đã giao (Sửa, Đổi người) thì không, chỉ Theo dõi, Thực hiện */
  modeSwitch?: boolean;
}

/**
 * Ô Theo dõi và ô Người thực hiện (Giao cho người / Cho thành viên tự đăng kí).
 * Chọn tự đăng kí thì hạn đăng kí điền sẵn 17:00 ngày trước lúc bắt đầu, hoặc ngày trước hạn chót (bindAssignMode của bản mẫu; bản mẫu bắt buộc Khung thời gian, bản thật cho cả Hạn chót).
 * @param props  xem TaskPeopleFieldsProps
 * @returns      các ô
 */
export function TaskPeopleFields({ draft, onChange, errors, people, peopleRequired, modeSwitch = true }: TaskPeopleFieldsProps) {
  const name = useId();
  const signup = draft.assignMode === 'signup';

  /**
   * Đổi cách chọn người thực hiện.
   * @param assignMode  cách mới
   */
  function changeMode(assignMode: TaskPlanDraft['assignMode']) {
    if (assignMode === 'assign') {
      onChange({ assignMode }, 'need');
      return;
    }
    onChange({ assignMode, ...signupCloseFill({ ...draft, assignMode }) }, 'when');
  }

  /**
   * Tích / bỏ tích một người thực hiện, giữ thứ tự như danh sách.
   * @param doerId   người được tích
   * @param checked  tích hay bỏ
   */
  function toggleDoer(doerId: string, checked: boolean) {
    const doerIds = people.map((person) => person.id).filter((id) => (id === doerId ? checked : draft.doerIds.includes(id)));
    onChange({ doerIds }, 'doerIds');
  }

  // Ô Thực hiện: tích một hoặc nhiều người (doerChecks của bản mẫu)
  const doerChecks = (
    <Field label="Thực hiện" required={peopleRequired} hint="Chọn một hoặc nhiều người" error={errors.doerIds} tag="div">
      <ChoiceList label="Thực hiện" hideLabel invalid={!!errors.doerIds}>
        {people.map((person) => (
          <ChoiceOption
            key={person.id}
            type="checkbox"
            title={person.name}
            checked={draft.doerIds.includes(person.id)}
            onChange={(event) => toggleDoer(person.id, event.target.checked)}
          />
        ))}
      </ChoiceList>
    </Field>
  );

  return (
    <>
      <Field label="Theo dõi" required={peopleRequired && !signup} error={errors.followerId}>
        <select value={draft.followerId} aria-invalid={!!errors.followerId} onChange={(event) => onChange({ followerId: event.target.value }, 'followerId')}>
          <SelectPlaceholder />
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </Field>
      {!modeSwitch ? (
        doerChecks
      ) : (
        <Field label="Người thực hiện" tag="div">
          <Segmented
            name={name}
            label="Cách chọn người thực hiện"
            options={[
              ['assign', 'Giao cho người'],
              ['signup', 'Cho thành viên tự đăng kí'],
            ]}
            value={draft.assignMode}
            onChange={changeMode}
            fill
          />
          {signup ? (
            <div className={styles.modeBox}>
              <small>
                Việc hiện trên Lịch của nhóm, thành viên bấm Đăng kí. Hết hạn đăng kí, bấm Chốt người ở trang Lịch: ai ít buổi trong tháng được chọn trước, bằng nhau thì ai đăng kí
                trước.
              </small>
              <Field label="Số người cần" required error={errors.need}>
                <input
                  type="number"
                  min="1"
                  max="30"
                  inputMode="numeric"
                  value={draft.need}
                  aria-invalid={!!errors.need}
                  onChange={(event) => onChange({ need: event.target.value }, 'need')}
                />
              </Field>
              <Field label="Hạn đăng kí" required error={errors.closeAt} tag="div">
                <DateTimeInput label="Hạn đăng kí" value={draft.closeAt} invalid={!!errors.closeAt} onChange={(closeAt) => onChange({ closeAt }, 'closeAt')} />
              </Field>
            </div>
          ) : (
            <div className={styles.modeBox}>{doerChecks}</div>
          )}
        </Field>
      )}
    </>
  );
}

interface TaskTimeFieldProps {
  draft: TaskPlanDraft;
  onChange: TaskPlanChange;
  /** câu lỗi của ô Thời gian */
  error?: string;
  /** ẩn tên ô (nằm trong nhóm ô Thời gian của form) */
  hideLabel?: boolean;
  /** thêm việc mới: lặp lại thì hỏi Tạo thành một việc cho cả đợt hay mỗi buổi một việc */
  split?: boolean;
}

/** Câu giải thích của Tạo thành (repeatSplitHints của bản mẫu). */
const SPLIT_HINTS = {
  one: 'Cả đợt là 1 việc: cùng người thực hiện mọi buổi, báo xong 1 lần; tự đăng kí thì đăng kí 1 lần cho cả đợt.',
  each: 'Mỗi buổi là 1 việc riêng: người thực hiện, báo xong, đăng kí tính riêng từng buổi.',
} as const;

/**
 * Ô Thời gian (bắt buộc): Hạn chót (Cả ngày: hết ngày, khác bản mẫu), hoặc Khung thời gian (Từ, Đến, Cả ngày, Lặp lại) (taskTimeField, spanBox, bindTaskTime của bản mẫu).
 * Điền ngày bắt đầu mà ngày kết thúc còn trống thì điền luôn ngày đó; chữ Hằng năm, lựa chọn Vào đổi theo ngày bắt đầu;
 * chọn Các thứ trong tuần mà chưa tích thứ nào thì tích sẵn thứ của ngày bắt đầu; việc cho tự đăng kí thì điền sẵn hạn đăng kí (signupCloseFill).
 * @param props  xem TaskTimeFieldProps
 * @returns      ô
 */
export function TaskTimeField({ draft, onChange: changeTime, error, hideLabel = false, split = false }: TaskTimeFieldProps) {
  const name = useId();

  // Đổi thời gian của việc cho tự đăng kí: hạn đăng kí còn trống thì điền sẵn theo thời gian mới
  const onChange: TaskPlanChange = (changes, field) => changeTime({ ...changes, ...signupCloseFill({ ...draft, ...changes }) }, field);
  const startDay = isIsoDate(draft.start.date) ? draft.start.date : '';
  const monthOptions = monthByOptions(startDay);
  const repeating = draft.repeatKind !== '';

  /**
   * Đổi ngày bắt đầu: ngày kết thúc trống thì điền luôn; lựa chọn Vào không còn hợp với ngày mới thì về Ngày trong tháng.
   * @param start  ngày giờ bắt đầu mới
   */
  function changeStart(start: TaskPlanDraft['start']) {
    const validDay = isIsoDate(start.date);
    const fillEnd = !draft.end.date.trim() && validDay;
    const monthByFits = !validDay || monthByOptions(start.date).some(([value]) => value === draft.monthBy);
    onChange({ start, ...(fillEnd ? { end: { ...draft.end, date: start.date } } : {}), ...(monthByFits ? {} : { monthBy: 'date' }) }, 'when');
  }

  /**
   * Đổi ô Lặp lại.
   * @param repeatKind  cách lặp mới
   */
  function changeRepeat(repeatKind: TaskRepeatKind) {
    const pickStartDay = repeatKind === 'weekly' && !draft.repeatDays.length && startDay;
    onChange({ repeatKind, ...(pickStartDay ? { repeatDays: [weekdayOf(startDay)] } : {}) }, 'when');
  }

  /**
   * Tích / bỏ tích một thứ của lặp các thứ trong tuần, giữ Thứ Hai trước.
   * @param day      0 = Thứ Hai … 6 = Chủ nhật
   * @param checked  tích hay bỏ
   */
  function toggleDay(day: number, checked: boolean) {
    const repeatDays = WEEKDAY_NAMES.map((_, index) => index).filter((index) => (index === day ? checked : draft.repeatDays.includes(index)));
    onChange({ repeatDays }, 'when');
  }

  return (
    <Field label="Thời gian" required hideLabel={hideLabel} error={error} tag="div">
      <Segmented
        name={name}
        label="Loại thời gian"
        options={[
          ['due', 'Hạn chót'],
          ['span', 'Khung thời gian'],
        ]}
        value={draft.timeKind}
        onChange={(timeKind) => onChange({ timeKind }, 'when')}
        fill
      />
      {draft.timeKind === 'due' ? (
        <div className={styles.modeBox}>
          <DateTimeInput label="Hạn chót" value={draft.due} hideTime={draft.allDay} invalid={!!error} onChange={(due) => onChange({ due }, 'when')} />
          <label className={styles.spanCheck}>
            <input type="checkbox" checked={draft.allDay} onChange={(event) => onChange({ allDay: event.target.checked }, 'when')} /> Cả ngày
          </label>
          <small>{draft.allDay ? 'Làm xong trong ngày này.' : 'Làm xong trước thời điểm này.'}</small>
        </div>
      ) : (
        <div className={styles.spanBox}>
          <span className={styles.spanLine}>
            <span>Từ</span>
            <DateTimeInput label="Ngày bắt đầu" value={draft.start} hideTime={draft.allDay} invalid={!!error} onChange={changeStart} />
          </span>
          <span className={styles.spanLine}>
            <span>Đến</span>
            <DateTimeInput label="Ngày kết thúc" value={draft.end} hideTime={draft.allDay} invalid={!!error} onChange={(end) => onChange({ end }, 'when')} />
          </span>
          <div className={styles.spanOpts}>
            <label className={styles.spanCheck}>
              <input type="checkbox" checked={draft.allDay} onChange={(event) => onChange({ allDay: event.target.checked }, 'when')} /> Cả ngày
            </label>
            <label className={styles.spanRepeat}>
              <span>Lặp lại</span>
              <select value={draft.repeatKind} onChange={(event) => changeRepeat(event.target.value as TaskRepeatKind)}>
                <option value="">Không lặp lại</option>
                <option value="daily">Hằng ngày</option>
                <option value="weekly">Các thứ trong tuần</option>
                <option value="monthly">Hằng tháng</option>
                <option value="yearly">{repeatYearLabel(startDay)}</option>
              </select>
            </label>
            {draft.repeatKind === 'monthly' && (
              <label className={styles.spanRepeat}>
                <span>Vào</span>
                <select value={draft.monthBy} onChange={(event) => onChange({ monthBy: event.target.value as TaskPlanDraft['monthBy'] }, 'when')}>
                  {monthOptions.map(([value, text]) => (
                    <option key={value} value={value}>
                      {text}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {split && repeating && (
              <label className={styles.spanRepeat}>
                <span>Tạo thành</span>
                <select value={draft.split} onChange={(event) => onChange({ split: event.target.value as TaskPlanDraft['split'] }, 'when')}>
                  <option value="one">Một việc cho cả đợt</option>
                  <option value="each">Mỗi buổi một việc riêng</option>
                </select>
              </label>
            )}
          </div>
          {draft.repeatKind === 'weekly' && (
            <div className={styles.dowPick} role="group" aria-label="Lặp vào thứ">
              {WEEKDAY_NAMES.map((dayName, day) => (
                <label key={dayName} className={styles.dowOpt}>
                  <input type="checkbox" aria-label={dayName} checked={draft.repeatDays.includes(day)} onChange={(event) => toggleDay(day, event.target.checked)} />
                  <span>{day < 6 ? `T${day + 2}` : 'CN'}</span>
                </label>
              ))}
            </div>
          )}
          <small>
            {repeating
              ? `Mỗi ngày lặp, việc diễn ra từ giờ bắt đầu đến giờ kết thúc, trong khoảng ngày trên (tập huấn, trực…).${split ? ` ${SPLIT_HINTS[draft.split]}` : ''}`
              : 'Diễn ra liên tục từ lúc bắt đầu đến lúc kết thúc (họp, đi công tác…).'}
          </small>
        </div>
      )}
    </Field>
  );
}
