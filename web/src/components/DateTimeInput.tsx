/* Ô thời điểm (dateTimeInput của bản mẫu): ô ngày dd/mm/yyyy và ô giờ HH:mm (TimeInput, mọi máy như nhau), vd hạn chót của việc. Giờ để trống thì lấy giờ mặc định của ô. */
import { isIsoDate } from '../lib/format';
import { DateInput } from './DateInput';
import { TimeInput } from './TimeInput';
import styles from './DateTimeInput.module.css';

/** Giờ mặc định của ô giờ (giờ hết hạn chót, như bản mẫu). */
export const DEFAULT_TIME = '17:00';

/** Ngày và giờ đang nhập. */
export interface DateTimeValue {
  /** ngày 'YYYY-MM-DD', hoặc chữ đang gõ dở */
  date: string;
  /** giờ 'HH:mm'; '' = giờ mặc định */
  time: string;
}

/**
 * Đọc thời điểm từ ô ngày, ô giờ (readDateTime của bản mẫu).
 * @param value        ngày và giờ đang nhập
 * @param defaultTime  giờ lấy khi ô giờ trống
 * @returns            'YYYY-MM-DDTHH:mm'; '' khi ô ngày trống; ngày sai thì trả nguyên chữ đang gõ (kiểm tra sẽ báo Ngày không hợp lệ)
 */
export function dateTimeOf(value: DateTimeValue, defaultTime: string = DEFAULT_TIME): string {
  if (!value.date.trim()) return '';
  return isIsoDate(value.date) ? `${value.date}T${value.time || defaultTime}` : value.date;
}

/**
 * Tách thời điểm thành ngày, giờ để điền vào ô.
 * @param dateTime     'YYYY-MM-DDTHH:mm'; '' = trống
 * @param defaultTime  giờ điền sẵn khi chưa có
 * @returns            ngày và giờ
 */
export function dateTimeValueOf(dateTime: string, defaultTime: string = DEFAULT_TIME): DateTimeValue {
  return { date: dateTime.slice(0, 10), time: dateTime.slice(11, 16) || defaultTime };
}

interface DateTimeInputProps {
  value: DateTimeValue;
  onChange: (nextValue: DateTimeValue) => void;
  /** tên ô ngày cho trình đọc màn hình */
  label: string;
  invalid?: boolean;
  /** ẩn ô giờ (khung thời gian Cả ngày) */
  hideTime?: boolean;
}

/**
 * Ô ngày và ô giờ.
 * @param props  xem DateTimeInputProps
 * @returns      <span>
 */
export function DateTimeInput({ value, onChange, label, invalid = false, hideTime = false }: DateTimeInputProps) {
  return (
    <span className={`${styles.dateTime} ${hideTime ? styles.dateOnly : ''}`}>
      <DateInput aria-label={label} aria-invalid={invalid} value={value.date} onValueChange={(date) => onChange({ ...value, date })} />
      {!hideTime && <TimeInput aria-label={`Giờ, ${label.toLowerCase()}`} value={value.time} onValueChange={(time) => onChange({ ...value, time })} />}
    </span>
  );
}
