/* Khung "Nhắc hạn chót" (docs 12, mục Nhắc hạn chót): tự đặt các lần nhắc trước hạn (1–3 lần, mỗi lần 5 phút – 7 ngày trước),
   nhắc qua kênh đã tích ở bảng "Nhận tin gì". Đổi là lưu ngay.
   Ô "Thử xem" cho chọn một hạn chót bất kì rồi hiện từng lần nhắc trên thiết bị: tin bị giờ yên lặng giữ lại tới lúc nào, loại tin đã tắt trên thiết bị. */
import { useState, type FormEvent } from 'react';
import {
  REMIND_MAX_COUNT,
  REMIND_MAX_MINUTES,
  REMIND_MIN_MINUTES,
  NOTIFY_TYPE_INFO,
  REMIND_UNITS,
  WEEKDAY_NAMES,
  pushTimeOf,
  remindLabel,
  remindMoments,
  sortRemind,
  weekdayOf,
  type NotifySettings,
  type NotifyType,
} from '@qlcv/shared';
import { Icon } from '../../app/pageIcons';
import { Button } from '../../components/Button';
import { CloseIcon } from '../../components/CloseIcon';
import { TimeInput } from '../../components/TimeInput';
import pageStyles from '../../styles/page.module.css';
import styles from './Notify.module.css';

/** Các ngày của ô Thử xem: tuần thứ Hai 14/12 – Chủ nhật 20/12/2026 (chỉ hiện thứ). */
const SAMPLE_WEEK = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'] as const;

/** Hạn chót mặc định của ô Thử xem: thứ Sáu 08:00 (cấu hình mặc định thì lần nhắc 1 giờ trước rơi vào giờ yên lặng). */
const SAMPLE_DEFAULT = { day: 4, time: '08:00' };

/**
 * Mốc giờ ngắn của ô Thử xem, vd "17:00 Thứ Năm"; trước thứ Hai của tuần thử mà cùng thứ trở về sau thì thêm "tuần trước".
 * @param vietnamTime  'YYYY-MM-DDTHH:mm'
 * @param dueDay       thứ của hạn chót thử (0 = Thứ Hai)
 * @returns            giờ và thứ
 */
function sampleTime(vietnamTime: string, dueDay: number): string {
  const weekday = weekdayOf(vietnamTime);
  const lastWeek = vietnamTime.slice(0, 10) < SAMPLE_WEEK[0] && weekday >= dueDay ? ' tuần trước' : '';
  return `${vietnamTime.slice(11, 16)} ${WEEKDAY_NAMES[weekday]}${lastWeek}`;
}

/**
 * Khung Nhắc hạn chót.
 * @param settings  cấu hình đang có
 * @param onChange  gọi với cấu hình mới khi đổi
 * @returns         khung
 */
export function RemindCard({ settings, onChange }: { settings: NotifySettings; onChange: (settings: NotifySettings) => void }) {
  const [adding, setAdding] = useState(false);
  const canAdd = settings.remind.length < REMIND_MAX_COUNT;
  const changeRemind = (remind: number[]) => onChange({ ...settings, remind: sortRemind(remind) });

  return (
    <section className={pageStyles.card} aria-labelledby="notify-remind-title">
      <h2 id="notify-remind-title" className={styles.cardTitle}>
        Nhắc hạn chót
      </h2>
      <p className={styles.lead}>Nhắc trước hạn chót của việc bạn làm hoặc theo dõi, và trước hạn đăng kí của việc bạn chưa đăng kí.</p>

      {/* Các lần nhắc: mỗi lần một thẻ, bấm × để bỏ (còn một lần thì không bỏ được) */}
      <div className={styles.remindRow}>
        <span className={styles.fieldLabel} id="notify-remind-label">
          Nhắc trước
        </span>
        <ul className={styles.chips} aria-labelledby="notify-remind-label">
          {settings.remind.map((minutes) => (
            <li key={minutes} className={styles.chip}>
              {remindLabel(minutes)}
              {settings.remind.length > 1 && (
                <button type="button" className={styles.chipRemove} aria-label={`Bỏ lần nhắc ${remindLabel(minutes)}`} title="Bỏ lần nhắc này" onClick={() => changeRemind(settings.remind.filter((other) => other !== minutes))}>
                  <CloseIcon size={13} />
                </button>
              )}
            </li>
          ))}
        </ul>
        {canAdd && !adding && (
          <Button size="sm" onClick={() => setAdding(true)}>
            + Thêm lần nhắc
          </Button>
        )}
      </div>
      {canAdd && adding && (
        <AddRemind
          remind={settings.remind}
          onAdd={(minutes) => {
            changeRemind([...settings.remind, minutes]);
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      )}
      {!canAdd && <p className={styles.hint}>Đã đủ {REMIND_MAX_COUNT} lần nhắc. Bấm × để bỏ bớt.</p>}

      <RemindSample settings={settings} />
    </section>
  );
}

/**
 * Dòng thêm một lần nhắc (hiện khi bấm + Thêm lần nhắc): số, đơn vị, nút Thêm, Hủy.
 * @param remind    các lần nhắc đang có (không thêm trùng)
 * @param onAdd     gọi với số phút của lần nhắc mới
 * @param onCancel  đóng dòng, không thêm
 * @returns         form
 */
function AddRemind({ remind, onAdd, onCancel }: { remind: readonly number[]; onAdd: (minutes: number) => void; onCancel: () => void }) {
  const [amount, setAmount] = useState('2');
  const [unit, setUnit] = useState<number>(REMIND_UNITS[1].minutes);
  const [error, setError] = useState('');

  /** Kiểm rồi thêm: 5 phút – 7 ngày, không trùng. */
  const add = (event: FormEvent) => {
    event.preventDefault();
    const minutes = Number(amount) * unit;
    if (!Number.isInteger(minutes) || minutes < REMIND_MIN_MINUTES || minutes > REMIND_MAX_MINUTES) return setError('Chọn từ 5 phút tới 7 ngày trước.');
    if (remind.includes(minutes)) return setError('Đã có lần nhắc này.');
    setError('');
    onAdd(minutes);
  };

  return (
    <form className={styles.addRemind} onSubmit={add} onKeyDown={(event) => event.key === 'Escape' && onCancel()} noValidate>
      <span>Nhắc</span>
      <input
        autoFocus
        className={styles.amount}
        type="number"
        inputMode="numeric"
        min={1}
        value={amount}
        onChange={(event) => {
          setAmount(event.target.value);
          setError('');
        }}
        aria-label="Nhắc trước bao nhiêu"
      />
      <select
        className={styles.select}
        value={unit}
        onChange={(event) => {
          setUnit(Number(event.target.value));
          setError('');
        }}
        aria-label="Đơn vị"
      >
        {REMIND_UNITS.map((option) => (
          <option key={option.minutes} value={option.minutes}>
            {option.label}
          </option>
        ))}
      </select>
      <span>trước</span>
      <span className={styles.addActions}>
        <Button type="submit" size="sm" variant="primary">
          Thêm
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Hủy
        </Button>
      </span>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

/** Một dòng của ô Thử xem. */
interface SampleRow {
  kind: 'remind' | 'due';
  /** lúc tới, giờ Việt Nam */
  at: string;
  /** loại tin gửi lúc đó (giờ yên lặng xét theo loại tin) */
  type: NotifyType;
}

/**
 * Ô Thử xem: chọn hạn chót (thứ, giờ), hiện từng lần nhắc rồi hạn chót theo thông báo trên thiết bị; lần nào rơi vào giờ yên lặng thì ghi lúc
 * thông báo hiện thật, loại tin đã tắt trên thiết bị thì ghi đã tắt.
 * @param settings  cấu hình đang có (Nhắc trước, loại tin, giờ yên lặng)
 * @returns         ô ví dụ
 */
function RemindSample({ settings }: { settings: NotifySettings }) {
  const [day, setDay] = useState(SAMPLE_DEFAULT.day);
  const [time, setTime] = useState(SAMPLE_DEFAULT.time);
  const due = `${SAMPLE_WEEK[day]}T${time}`;
  const rows: SampleRow[] = [
    ...remindMoments(due, settings.remind).map((at): SampleRow => ({ kind: 'remind', at, type: 'dueSoon' })),
    { kind: 'due', at: due, type: 'overdue' },
  ];

  return (
    <div className={styles.sample}>
      <div className={styles.sampleHead}>
        <span>Thử xem: việc có hạn chót</span>
        <select className={styles.select} value={day} onChange={(event) => setDay(Number(event.target.value))} aria-label="Thứ của hạn chót thử">
          {WEEKDAY_NAMES.map((name, index) => (
            <option key={name} value={index}>
              {name}
            </option>
          ))}
        </select>
        <span>lúc</span>
        <span className={styles.timeInput}>
          <TimeInput value={time} onValueChange={setTime} aria-label="Giờ của hạn chót thử" />
        </span>
      </div>
      <ol className={styles.sampleList}>
        {rows.map((row) => {
          const pushOn = settings.types[row.type].push;
          const shownAt = pushTimeOf(row.type, settings.quiet, row.at);
          return (
            <li key={row.at} className={row.kind === 'due' ? styles.sampleDue : undefined}>
              <span className={styles.sampleIcon}>
                <Icon size={14} strokeWidth={2}>
                  {row.kind === 'remind' ? (
                    <>
                      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                    </>
                  ) : (
                    <>
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 7v5l3 2" />
                    </>
                  )}
                </Icon>
              </span>
              <b>{sampleTime(row.at, day)}</b>
              <span>{row.kind === 'remind' ? 'Nhắc "Sắp tới hạn chót"' : 'Hạn chót: chưa xong thì báo "Đã quá hạn"'}</span>
              {!pushOn && <span className={styles.sampleQuiet}>Đã tắt "{NOTIFY_TYPE_INFO[row.type].label}" trên thiết bị</span>}
              {pushOn && shownAt !== row.at && (
                <span className={styles.sampleQuiet}>
                  <Icon size={13} strokeWidth={2}>
                    <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
                  </Icon>
                  <span>
                    Thiết bị: đang giờ yên lặng, hiện lúc <b>{sampleTime(shownAt, day)}</b>
                  </span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className={styles.sampleNote}>Máy chủ kiểm mỗi 10 phút nên tin có thể tới chậm vài phút.</p>
    </div>
  );
}
