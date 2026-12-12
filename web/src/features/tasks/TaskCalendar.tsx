/* Cách xem Lịch của danh sách việc (calendar-page.js, calendar-year/month/week.js của bản mẫu; docs 05, mục Lịch): thẻ Phân công, Việc của tôi.
   Cùng tìm, lọc với cách xem Danh sách; chọn kì Năm / Tháng / Tuần. Việc có khung thời gian, việc hạn chót đều lên lịch (luật ở tasks--calendar.ts của shared).
   Khối việc thu gọn chỉ hiện một phần; di chuột / chọn bằng bàn phím / chạm một lần (lib/tapPeek) thì mở đủ. */
import { useRef, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  CALENDAR_MONTH_LANES,
  TASK_STATUSES,
  TASK_STATUS_LABEL,
  WEEKDAY_NAMES,
  addDays,
  canRegisterTask,
  canUnregisterTask,
  calendarDayLanes,
  calendarHourRange,
  calendarItemsIn,
  calendarRange,
  calendarTimeText,
  calendarWeekBars,
  dayMonth,
  isStripItem,
  lunarDayMonth,
  lunarMonthsOf,
  lunarPeriodLabel,
  minutesOfDay,
  taskStatusOf,
  toLunarDay,
  vietnamNow,
  type CalendarItem,
  type TaskSummary,
} from '@qlcv/shared';
import { useTaskCalendar, type TaskListScope } from '../../api/tasks';
import { taskPagePath } from '../../app/paths';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { PeriodNav } from '../../components/PeriodNav';
import { StatTile } from '../../components/StatTile';
import { Switch } from '../../components/Switch';
import type { BackTarget } from './taskBack';
import { StatusPill } from './StatusPill';
import { TASK_STATUS_COLOR } from './taskStatusColor';
import { FLASH_CLASS, flash, useFlashing } from '../../lib/flash';
import { linkPeekGroup } from '../../lib/tapPeek';
import { taskKey } from './taskKey';
import { useTaskActions } from './useTaskActions';
import type { TaskListView } from './useTaskListView';
import styles from './TaskCalendar.module.css';

/** Chiều cao một giờ của lịch tuần (px). */
const HOUR_PX = 46;

/** Tên thứ ngắn ở đầu cột lịch tháng. */
const WEEKDAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

type Item = CalendarItem<TaskSummary>;

/** Khung giờ điền sẵn khi bấm + ở một ngày / ô giờ (openCalDay của bản mẫu). */
export type CalendarAddTime = { start: string; end: string };

/** Những gì mọi khối việc cần. */
interface CalendarContext {
  now: string;
  showTeam: boolean;
  /** ghi ngày âm, ngày dương nhỏ bên cạnh */
  lunar: boolean;
  backTo: BackTarget;
  /** bấm + ở một ngày / ô giờ; không được thêm việc: không có */
  onAdd?: (time: CalendarAddTime) => void;
  /** sang kì khác (bấm số ngày, "+N việc", thẻ tháng); sang lịch tuần thì ngày vừa bấm chớp lên */
  goTo: (view: 'month' | 'week', date: string) => void;
  /** nút Đăng kí / Hủy đăng kí trên khối (chờ 10 giây hoàn tác) */
  register: (task: TaskSummary) => void;
  unregister: (task: TaskSummary) => void;
}

/**
 * Khóa chớp của một ngày trên lịch (flashDay của bản mẫu).
 * @param day  'YYYY-MM-DD'
 * @returns    khóa
 */
const dayFlashKey = (day: string) => `lich-ngay:${day}`;

/**
 * Lớp phủ chớp của một ngày (ô ngày lịch tháng, đầu cột, cột lịch tuần): phủ kín khối cha, chớp khi ngày đó vừa được chọn.
 * @param day  'YYYY-MM-DD'
 * @returns    lớp phủ
 */
function DayFlash({ day }: { day: string }) {
  const markRef = useRef<HTMLSpanElement>(null);
  const flashing = useFlashing(dayFlashKey(day), markRef);
  return <span ref={markRef} className={`${styles.dayFlash} ${flashing ? FLASH_CLASS : ''}`} aria-hidden="true" />;
}

/**
 * Dòng đăng kí trên khối (regLine của bản mẫu): số người / cần; còn nhận đăng kí thì nút Đăng kí, đã đăng kí thì ghi rõ và có nút Hủy đăng kí riêng.
 * @param task     việc đang mở đăng kí
 * @param context  xem CalendarContext
 * @returns        dòng đăng kí
 */
function RegLine({ task, context }: { task: TaskSummary; context: CalendarContext }) {
  const need = task.need ?? 1;
  const canRegister = canRegisterTask(task, context.now);
  const canUnregister = canUnregisterTask(task, context.now);
  return (
    <span className={styles.regLine}>
      <span className={task.signupCount < need ? styles.need : ''}>
        {task.signupCount}/{need} đăng kí
      </span>
      {canUnregister ? (
        <>
          <span className={styles.regMine}>✓ Bạn đã đăng kí</span>
          <button type="button" className={`${styles.regButton} ${styles.cancel}`} onClick={() => context.unregister(task)}>
            Hủy đăng kí
          </button>
        </>
      ) : canRegister ? (
        <button type="button" className={styles.regButton} onClick={() => context.register(task)}>
          Đăng kí
        </button>
      ) : (
        <small>Hết hạn đăng kí</small>
      )}
    </span>
  );
}

/**
 * Khung giờ một tiếng điền sẵn, bắt đầu lúc hour (mặc định 08:00).
 * @param day   'YYYY-MM-DD'
 * @param hour  giờ bắt đầu
 * @returns     khung giờ
 */
const addTimeOf = (day: string, hour = 8): CalendarAddTime => ({
  start: `${day}T${String(hour).padStart(2, '0')}:00`,
  end: `${day}T${String(hour + 1).padStart(2, '0')}:00`,
});

/**
 * Nội dung một khối việc (calBlockBody của bản mẫu): tên (link sang việc), nhãn nhóm (Việc của tôi), giờ, người thực hiện hoặc dòng đăng kí, nhãn trạng thái.
 * @param item     ô
 * @param context  xem CalendarContext
 * @param inline   ghép sau tên, chỉ hiện khi thu gọn (số đăng kí ở lịch tháng, giờ ở dải Cả ngày)
 * @returns        các phần của khối
 */
function BlockBody({ item, context, inline }: { item: Item; context: CalendarContext; inline?: ReactNode }) {
  const { task } = item;
  const signup = task.status === 'signup';
  return (
    <>
      <span className={styles.headRow}>
        <Link className={styles.title} to={taskPagePath(task.id)} state={{ backTo: context.backTo }}>
          {task.title}
          {inline && <span className={styles.inline}>{inline}</span>}
        </Link>
        {context.showTeam && <span className={styles.team}>{task.team.personal ? 'Cá nhân' : `Nhóm ${task.team.name}`}</span>}
      </span>
      <span className={styles.time}>{calendarTimeText(item)}</span>
      {signup ? (
        <RegLine task={task} context={context} />
      ) : (
        <span className={styles.people}>{task.doers.length ? task.doers.map((doer) => doer.user.name).join(', ') : <span className={styles.need}>Chưa phân công</span>}</span>
      )}
      <span className={styles.pill}>
        <StatusPill status={taskStatusOf(task, context.now)} small />
      </span>
    </>
  );
}

/**
 * Thuộc tính chung của khối việc: màu vạch trái theo trạng thái, mở đủ khi chạm, tên đủ ở title.
 * @param item     ô
 * @param context  xem CalendarContext
 * @returns        thuộc tính của thẻ khối
 */
const blockProps = (item: Item, context: CalendarContext) => ({
  'data-peek': true,
  tabIndex: -1,
  title: `${item.task.title} · ${calendarTimeText(item)}${context.showTeam ? ` · ${item.task.team.personal ? 'Cá nhân' : `Nhóm ${item.task.team.name}`}` : ''}`,
});

/**
 * Màu trạng thái của việc, làm biến --c của khối.
 * @param item  ô
 * @param now   bây giờ
 * @returns     style
 */
const colorStyle = (item: Item, now: string) => ({ '--c': TASK_STATUS_COLOR[taskStatusOf(item.task, now)] }) as CSSProperties;

/**
 * Một thanh việc nằm ngang qua các ngày (calBar của bản mẫu: lịch tháng, dải Cả ngày của lịch tuần).
 * @param props  ô, cột, làn, bị cắt đầu / cuối tuần, mở rộng sang trái (T7, CN) / lên trên (tuần cuối), chữ ghép sau tên
 * @returns      ô giữ chỗ trong lưới, khối việc nổi bên trong
 */
function Bar({ item, column, row, long, cutStart, cutEnd, toLeft, toTop, inline, context }: {
  item: Item;
  column: string;
  row?: number;
  long: boolean;
  cutStart: boolean;
  cutEnd: boolean;
  toLeft: boolean;
  toTop?: boolean;
  inline?: ReactNode;
  context: CalendarContext;
}) {
  const cellClass = [styles.barCell, cutStart && styles.cutStart, cutEnd && styles.cutEnd, toLeft && styles.toLeft, toTop && styles.toTop].filter(Boolean).join(' ');
  const flashing = useFlashing(taskKey(item.task.id));
  return (
    <div className={cellClass} style={{ gridColumn: column, gridRow: row }}>
      <div
        className={`${styles.block} ${styles.bar} ${styles.short} ${long ? styles.long : ''} ${item.due ? styles.due : ''} ${flashing ? FLASH_CLASS : ''}`}
        style={colorStyle(item, context.now)}
        {...blockProps(item, context)}
        // việc qua nhiều tuần cắt thành nhiều đoạn: các đoạn mở cùng nhau (di chuột, chọn bằng bàn phím)
        data-peek-group={item.key}
        onMouseEnter={(event) => linkPeekGroup(event.currentTarget, true)}
        onMouseLeave={(event) => linkPeekGroup(event.currentTarget, false)}
        onFocus={(event) => linkPeekGroup(event.currentTarget, true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) linkPeekGroup(event.currentTarget, false);
        }}
      >
        <BlockBody item={item} context={context} inline={inline} />
      </div>
    </div>
  );
}

/**
 * Một khối việc đặt theo giờ ở lịch tuần (cwItem của bản mẫu); chớp khi việc vừa thêm / đổi.
 * @param props  ô, lớp cỡ khối, vị trí
 * @returns      khối
 */
function TimedBlock({ item, className, style, context }: { item: Item; className: string; style: CSSProperties; context: CalendarContext }) {
  const flashing = useFlashing(taskKey(item.task.id));
  return (
    <div
      className={`${styles.block} ${styles.item} ${className} ${item.due ? styles.due : ''} ${flashing ? FLASH_CLASS : ''}`}
      style={{ ...colorStyle(item, context.now), ...style }}
      {...blockProps(item, context)}
    >
      <BlockBody item={item} context={context} />
    </div>
  );
}

/**
 * Lịch tuần (calWeek của bản mẫu): trục giờ bên trái, mỗi việc một khối đặt đúng giờ, cao theo thời lượng; việc cả ngày / nhiều ngày ở dải Cả ngày.
 * @param monday   ngày Thứ Hai
 * @param items    ô của tuần
 * @param context  xem CalendarContext
 * @returns        lưới tuần
 */
function CalendarWeek({ monday, items, context }: { monday: string; items: Item[]; context: CalendarContext }) {
  const today = context.now.slice(0, 10);
  const days = WEEKDAY_NAMES.map((name, index) => ({ name, day: addDays(monday, index) }));
  const timed = items.filter((item) => !isStripItem(item));
  const strip = items.filter(isStripItem);

  // khung giờ; vị trí theo phút
  const hours = calendarHourRange(timed);
  const hourList = Array.from({ length: hours.to - hours.from }, (_unused, index) => hours.from + index);
  const topOf = (minutes: number) => ((minutes - hours.from * 60) / 60) * HOUR_PX;

  // mỗi ngày các khối kèm làn; ngày có việc trùng giờ thì cột rộng ra, mỗi làn ít nhất 120px
  const daySlots = days.map(({ day }) => calendarDayLanes(timed.filter((item) => item.start.slice(0, 10) === day)));
  const laneCounts = daySlots.map((slots) => Math.max(1, ...slots.map((slot) => slot.lanes)));
  const columns = `56px ${laneCounts.map((count) => `minmax(${count * 120}px,${count}fr)`).join(' ')}`;
  const minWidth = 56 + laneCounts.reduce((sum, count) => sum + count * 120, 0);

  // dải Cả ngày: mỗi việc một thanh từ ngày bắt đầu tới ngày kết thúc, cắt theo tuần
  const stripBars = calendarWeekBars(strip, monday);
  const nowMinutes = minutesOfDay(context.now);

  return (
    <div className={styles.scroll}>
      <div className={styles.week} style={{ '--hour': `${HOUR_PX}px`, '--cols': columns, minWidth } as CSSProperties}>
        <div className={styles.weekHead}>
          <span />
          {days.map(({ name, day }) => (
            <div key={day} className={`${styles.weekDay} ${day === today ? styles.today : ''}`}>
              <DayFlash day={day} />
              {/* thứ, ngày bám mép khung trượt khi cột rộng hơn màn hình */}
              <span className={styles.dayLabel}>
                <span>{name}</span>
                <b>{context.lunar ? lunarDayMonth(toLunarDay(day)) : dayMonth(day)}</b>
                {context.lunar && <small className={styles.solarDay}>{dayMonth(day)}</small>}
              </span>
            </div>
          ))}
        </div>
        {stripBars.length > 0 && (
          <div className={styles.strip}>
            <span className={styles.stripLabel}>Cả ngày</span>
            {stripBars.map((bar) => (
              <Bar
                key={bar.item.key}
                item={bar.item}
                column={`${bar.first + 2}/${bar.last + 3}`}
                long
                cutStart={bar.cutStart}
                cutEnd={bar.cutEnd}
                toLeft={bar.first >= 5}
                inline={<span className={styles.inlineTime}> {calendarTimeText(bar.item)}</span>}
                context={context}
              />
            ))}
          </div>
        )}
        <div className={styles.weekBody} style={{ height: hourList.length * HOUR_PX }}>
          <div className={styles.hours}>
            {hourList.map((hour) => (
              <span key={hour} style={{ top: (hour - hours.from) * HOUR_PX }}>
                {String(hour).padStart(2, '0')}:00
              </span>
            ))}
          </div>
          {days.map(({ name, day }, index) => (
            <div key={day} className={`${styles.column} ${day === today ? styles.today : ''}`} role="group" aria-label={`${name} ${dayMonth(day)}`}>
              <DayFlash day={day} />
              {/* ô giờ trống: bấm để thêm việc vào giờ đó */}
              {context.onAdd &&
                hourList.map((hour) => (
                  <button
                    key={hour}
                    type="button"
                    className={styles.slot}
                    style={{ top: (hour - hours.from) * HOUR_PX }}
                    aria-label={`Thêm vào ${name} ${dayMonth(day)} lúc ${hour}:00`}
                    onClick={() => context.onAdd!(addTimeOf(day, hour))}
                  >
                    <span>+ {hour}:00</span>
                  </button>
                ))}
              {daySlots[index]!.map(({ item, lane, lanes }) => {
                const top = topOf(minutesOfDay(item.start));
                const height = Math.max(22, topOf(minutesOfDay(item.end)) - top) - 2;
                const size = height < 56 ? styles.short : height < 120 ? styles.mid : '';
                return (
                  <TimedBlock
                    key={item.key}
                    item={item}
                    className={size ?? ''}
                    style={{ top, height, '--h': `${height}px`, left: `calc(${lane} * 100% / ${lanes})`, width: `calc(100% / ${lanes} - 3px)` } as CSSProperties}
                    context={context}
                  />
                );
              })}
              {day === today && nowMinutes >= hours.from * 60 && nowMinutes <= hours.to * 60 && <i className={styles.now} style={{ top: topOf(nowMinutes) }} aria-hidden="true" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Lịch tháng (calMonth của bản mẫu): lưới 7 cột, mỗi tuần tối đa 3 làn, ngày còn việc bị ẩn có "+N việc"; bấm số ngày để xem tuần đó.
 * @param range    khoảng ngày của lưới (từ Thứ Hai tuần đầu tới hết tuần cuối)
 * @param month    tháng đang xem 'YYYY-MM'
 * @param items    ô của lưới
 * @param context  xem CalendarContext
 * @returns        lưới tháng
 */
function CalendarMonth({ range, month, items, context }: { range: { from: string; to: string }; month: string; items: Item[]; context: CalendarContext }) {
  const today = context.now.slice(0, 10);
  const mondays: string[] = [];
  for (let monday = range.from; monday < range.to; monday = addDays(monday, 7)) mondays.push(monday);

  return (
    <div className={styles.scroll}>
      <div className={styles.month}>
        <div className={styles.monthHead}>
          {WEEKDAY_SHORT.map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
        <div className={styles.monthGrid}>
          {mondays.map((monday, weekIndex) => {
            const days = Array.from({ length: 7 }, (_unused, index) => addDays(monday, index));
            const bars = calendarWeekBars(items, monday);
            return (
              <div key={monday} className={styles.monthWeek} style={{ '--lanes': CALENDAR_MONTH_LANES } as CSSProperties}>
                {/* ô ngày: nền, số ngày (sang lịch tuần), nút + */}
                {days.map((day, index) => {
                  const out = day.slice(0, 7) !== month;
                  const solarNumber = Number(day.slice(8, 10));
                  const lunarDay = context.lunar ? toLunarDay(day) : null;
                  return (
                    <div key={day} className={`${styles.day} ${out ? styles.out : ''} ${day === today ? styles.today : ''}`} style={{ gridColumn: index + 1 }}>
                      <DayFlash day={day} />
                      <div className={styles.dayTop}>
                        <button type="button" className={styles.dayNumber} aria-label={`Xem tuần có ngày ${dayMonth(day)}/${day.slice(0, 4)}${lunarDay ? ` (âm lịch ${lunarDayMonth(lunarDay)})` : ''}`} onClick={() => context.goTo('week', day)}>
                          {!lunarDay ? solarNumber : lunarDay.day === 1 ? lunarDayMonth(lunarDay) : lunarDay.day}
                        </button>
                        {lunarDay && <small className={styles.solarDay}>{solarNumber}</small>}
                        {context.onAdd && !out && (
                          <button type="button" className={styles.dayAdd} aria-label={`Thêm vào ${dayMonth(day)}/${day.slice(0, 4)}`} onClick={() => context.onAdd!(addTimeOf(day))}>
                            +
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {/* thanh việc: T7, CN mở rộng sang trái; tuần cuối mở rộng lên trên */}
                {bars
                  .filter((bar) => bar.lane < CALENDAR_MONTH_LANES)
                  .map((bar) => {
                    const { task } = bar.item;
                    const count =
                      task.status === 'signup' ? (
                        <em className={`${styles.count} ${task.signupCount < (task.need ?? 1) ? styles.lacking : ''}`}>
                          {' '}
                          {task.signupCount}/{task.need ?? 1}
                        </em>
                      ) : undefined;
                    return (
                      <Bar
                        key={bar.item.key}
                        item={bar.item}
                        column={`${bar.first + 1}/${bar.last + 2}`}
                        row={bar.lane + 2}
                        long={bar.first < bar.last || bar.cutStart || bar.cutEnd}
                        cutStart={bar.cutStart}
                        cutEnd={bar.cutEnd}
                        toLeft={bar.first >= 5}
                        toTop={weekIndex === mondays.length - 1}
                        inline={count}
                        context={context}
                      />
                    );
                  })}
                {/* ngày có việc bị ẩn: "+N việc", bấm sang lịch tuần */}
                {days.map((day, index) => {
                  const hidden = bars.filter((bar) => bar.lane >= CALENDAR_MONTH_LANES && bar.first <= index && bar.last >= index).length;
                  return hidden ? (
                    <button key={day} type="button" className={styles.more} style={{ gridColumn: index + 1, gridRow: CALENDAR_MONTH_LANES + 2 }} onClick={() => context.goTo('week', day)}>
                      +{hidden}
                      <span className={styles.moreWord}> việc</span>
                    </button>
                  ) : null;
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Lịch năm (calYear của bản mẫu): 12 thẻ tháng, mỗi tháng đếm số việc theo trạng thái (mỗi việc một lần); bấm để xem tháng đó.
 * @param year     'YYYY'
 * @param items    ô của năm
 * @param context  xem CalendarContext
 * @returns        lưới năm
 */
function CalendarYear({ year, items, context }: { year: string; items: Item[]; context: CalendarContext }) {
  return (
    <div className={styles.year}>
      {Array.from({ length: 12 }, (_unused, index) => {
        const month = `${year}-${String(index + 1).padStart(2, '0')}`;
        // các việc diễn ra trong tháng, mỗi việc tính một lần
        const tasks = [...new Map(items.filter((item) => item.start.slice(0, 7) === month).map((item) => [item.task.id, item.task])).values()];
        const parts = TASK_STATUSES.map((status) => ({
          key: status,
          label: TASK_STATUS_LABEL[status],
          color: TASK_STATUS_COLOR[status],
          count: tasks.filter((task) => taskStatusOf(task, context.now) === status).length,
        })).filter((part) => part.count > 0);
        return (
          <StatTile
            key={month}
            name={`Tháng ${index + 1}`}
            nameNote={context.lunar ? `âm ${lunarMonthsOf(`${month}-01`)}` : undefined}
            countText={`${tasks.length} việc`}
            parts={parts}
            empty="Chưa có lịch"
            selected={false}
            title={`Xem lịch tháng ${index + 1}/${year}`}
            onClick={() => context.goTo('month', `${month}-01`)}
          />
        );
      })}
    </div>
  );
}

interface TaskCalendarProps {
  scope: TaskListScope;
  /** cách xem: tìm, lọc, kì đang xem */
  view: TaskListView;
  /** ghi nhóm của việc trên khối (Việc của tôi) */
  showTeam: boolean;
  /** trang đang đứng: trang việc có nút quay lại về đây */
  backTo: BackTarget;
  /** bấm + ở một ngày / ô giờ; không được thêm việc: bỏ trống */
  onAdd?: (time: CalendarAddTime) => void;
}

/**
 * Cách xem Lịch: thanh chọn kì, lịch Năm / Tháng / Tuần, chú thích màu trạng thái.
 * @param props  xem TaskCalendarProps
 * @returns      nội dung khung
 */
export function TaskCalendar({ scope, view, showTeam, backTo, onAdd }: TaskCalendarProps) {
  const { period, setPeriod, lunar, setLunar } = view;
  const range = calendarRange(period.view, period.date);
  const query = useTaskCalendar(scope, view.criteria, range);
  const now = vietnamNow();
  const { scheduleRegister, scheduleUnregister } = useTaskActions();
  const context: CalendarContext = {
    now,
    showTeam,
    lunar,
    backTo,
    onAdd,
    goTo: (nextView, date) => {
      setPeriod({ view: nextView, date });
      if (nextView === 'week') flash([dayFlashKey(date)], true);
    },
    register: scheduleRegister,
    unregister: scheduleUnregister,
  };

  // thân lịch theo kiểu xem
  let body: ReactNode;
  if (!query.data) {
    const loadError = loadErrorMessage(query);
    body = loadError ? <LoadError message={loadError} /> : <p className={styles.state}>Đang tải lịch…</p>;
  } else {
    const items = calendarItemsIn(query.data.tasks, range.from, range.to);
    body =
      period.view === 'week' ? (
        <CalendarWeek monday={range.from} items={items} context={context} />
      ) : period.view === 'month' ? (
        <CalendarMonth range={range} month={period.date.slice(0, 7)} items={items} context={context} />
      ) : (
        <CalendarYear year={range.from.slice(0, 4)} items={items} context={context} />
      );
  }

  return (
    <div className={styles.calendar}>
      <PeriodNav
        name="taskCalendarView"
        period={period}
        onChange={setPeriod}
        note={lunar ? `Âm lịch: ${lunarPeriodLabel(period.view, period.date)}` : undefined}
        extra={<Switch checked={lunar} onChange={setLunar} label="Lịch âm" />}
      />
      {body}
      <ul className={styles.key} aria-label="Màu trạng thái">
        {TASK_STATUSES.map((status) => (
          <li key={status}>
            <i style={{ background: TASK_STATUS_COLOR[status] }} />
            {TASK_STATUS_LABEL[status]}
          </li>
        ))}
      </ul>
    </div>
  );
}
