/* Tệp lịch iCalendar (RFC 5545) của link iCal (docs 12, mục Kênh Link iCal): đúng các sự kiện ghi lên Google Calendar (calendarEventsOf của shared),
   giờ Việt Nam kèm múi giờ, lặp lại thành RRULE, Nhắc trước thành VALARM. Ứng dụng lịch đăng kí theo dõi link này và tự tải lại. */
import { addDays, CALENDAR_NAME, CALENDAR_TIME_ZONE } from '@qlcv/shared';
import type { CalendarEventContent } from './calendar-writer';

/** Gợi ý ứng dụng lịch tải lại sau ngần này (ứng dụng tự quyết). */
const REFRESH_INTERVAL = 'PT15M';

/** Dòng dài hơn ngần này byte thì gập (RFC 5545 mục 3.1). */
const LINE_LIMIT_BYTES = 75;

/** Múi giờ Việt Nam: +07, không đổi giờ mùa hè. */
const VIETNAM_TIME_ZONE_LINES = [
  'BEGIN:VTIMEZONE',
  `TZID:${CALENDAR_TIME_ZONE}`,
  'BEGIN:STANDARD',
  'DTSTART:19700101T000000',
  'TZOFFSETFROM:+0700',
  'TZOFFSETTO:+0700',
  'TZNAME:+07',
  'END:STANDARD',
  'END:VTIMEZONE',
];

/**
 * Chữ trong giá trị TEXT: thoát \ ; , và xuống dòng.
 * @param text  chữ
 * @returns     chữ đã thoát
 */
export function escapeIcalText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/**
 * Gập một dòng dài thành nhiều dòng ≤ 75 byte (dòng sau bắt đầu bằng một dấu cách), không cắt giữa một chữ UTF-8.
 * @param line  dòng
 * @returns     dòng đã gập, nối bằng CRLF
 */
export function foldIcalLine(line: string): string {
  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;
  for (const character of line) {
    const bytes = Buffer.byteLength(character);
    // Dòng tiếp theo có thêm dấu cách đầu dòng
    const limit = parts.length ? LINE_LIMIT_BYTES - 1 : LINE_LIMIT_BYTES;
    if (currentBytes + bytes > limit) {
      parts.push(current);
      current = '';
      currentBytes = 0;
    }
    current += character;
    currentBytes += bytes;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

/**
 * Giờ Việt Nam 'YYYY-MM-DDTHH:mm' sang dạng của iCalendar.
 * @param vietnamTime  'YYYY-MM-DDTHH:mm'
 * @returns            vd '20261217T170000'
 */
function icalLocalTime(vietnamTime: string): string {
  return `${vietnamTime.replace(/[-:]/g, '')}00`;
}

/**
 * Các dòng của một sự kiện.
 * @param event   nội dung (như ghi lên Google)
 * @param uidOf   UID riêng theo khóa sự kiện
 * @param stamp   DTSTAMP (UTC)
 * @returns       các dòng VEVENT
 */
function eventLines(event: CalendarEventContent, uidOf: (key: string) => string, stamp: string): string[] {
  // Cả ngày: ngày kết thúc của iCalendar là ngày sau ngày cuối
  const time = (name: 'DTSTART' | 'DTEND', moment: string, isEnd: boolean) =>
    event.allDay
      ? `${name};VALUE=DATE:${(isEnd ? addDays(moment.slice(0, 10), 1) : moment.slice(0, 10)).replace(/-/g, '')}`
      : `${name};TZID=${CALENDAR_TIME_ZONE}:${icalLocalTime(moment)}`;

  // Nhắc trước: mỗi lần một báo thức
  const alarms = event.remind.flatMap((minutes) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeIcalText(event.summary)}`, `TRIGGER:-PT${minutes}M`, 'END:VALARM']);
  return [
    'BEGIN:VEVENT',
    `UID:${uidOf(event.key)}`,
    `DTSTAMP:${stamp}`,
    time('DTSTART', event.start, false),
    time('DTEND', event.end, true),
    ...event.recurrence,
    `SUMMARY:${escapeIcalText(event.summary)}`,
    `DESCRIPTION:${escapeIcalText(event.description)}`,
    `URL:${event.url}`,
    ...alarms,
    'END:VEVENT',
  ];
}

/**
 * Tệp lịch Công việc của một người.
 * @param events  các sự kiện (như ghi lên Google Calendar)
 * @param host    tên máy của app, để UID không trùng với lịch khác (vd 'localhost')
 * @param now     bây giờ (DTSTAMP)
 * @returns       nội dung text/calendar, dòng kết thúc bằng CRLF
 */
export function buildICalendar(events: readonly CalendarEventContent[], host: string, now: Date): string {
  const stamp = `${now.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
  const uidOf = (key: string) => `${key.replace(':', '-')}@${host}`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Quan li cong viec//Lich Cong viec//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcalText(CALENDAR_NAME)}`,
    `X-WR-TIMEZONE:${CALENDAR_TIME_ZONE}`,
    `REFRESH-INTERVAL;VALUE=DURATION:${REFRESH_INTERVAL}`,
    `X-PUBLISHED-TTL:${REFRESH_INTERVAL}`,
    ...VIETNAM_TIME_ZONE_LINES,
    ...events.flatMap((event) => eventLines(event, uidOf, stamp)),
    'END:VCALENDAR',
  ];
  return `${lines.map(foldIcalLine).join('\r\n')}\r\n`;
}
