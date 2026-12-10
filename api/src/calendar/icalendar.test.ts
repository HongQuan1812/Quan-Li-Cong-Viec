/* Test tệp lịch iCalendar của link iCal: thoát chữ, gập dòng dài không cắt giữa chữ UTF-8, sự kiện Cả ngày, lặp lại, Nhắc trước. */
import { describe, expect, it } from 'vitest';
import type { CalendarEventContent } from './calendar-writer';
import { buildICalendar, escapeIcalText, foldIcalLine } from './icalendar';

/** Sự kiện mẫu: hạn chót 17/12/2026 17:00. */
const sampleEvent = (changes: Partial<CalendarEventContent> = {}): CalendarEventContent => ({
  key: 'task:45',
  taskId: 45,
  type: 'dueSoon',
  summary: 'Hạn chót: Báo cáo',
  start: '2026-12-17T17:00',
  end: '2026-12-17T17:30',
  allDay: false,
  recurrence: [],
  remind: [1440, 60],
  description: 'Nhóm Đào tạo\nhttps://app.vd/#/viec/45',
  url: 'https://app.vd/#/viec/45',
  ...changes,
});

describe('tệp lịch iCalendar', () => {
  it('thoát \\ ; , và xuống dòng', () => {
    expect(escapeIcalText('a\\b;c,d\ne')).toBe('a\\\\b\\;c\\,d\\ne');
  });

  it('gập dòng dài: mỗi dòng ≤ 75 byte, không cắt giữa chữ có dấu, ghép lại ra đúng dòng cũ', () => {
    const line = `SUMMARY:${'Hạn chót việc rất dài '.repeat(10)}`;
    const folded = foldIcalLine(line);
    const parts = folded.split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) expect(Buffer.byteLength(part)).toBeLessThanOrEqual(75);
    expect(parts.slice(1).every((part) => part.startsWith(' '))).toBe(true);
    expect(parts.map((part, index) => (index ? part.slice(1) : part)).join('')).toBe(line);
  });

  it('sự kiện có giờ: giờ Việt Nam kèm múi giờ, mỗi lần Nhắc trước một báo thức, UID theo khóa', () => {
    const ics = buildICalendar([sampleEvent()], 'app.vd', new Date('2026-12-10T09:00:00Z'));
    const lines = ics.split('\r\n');
    expect(lines).toContain('DTSTART;TZID=Asia/Ho_Chi_Minh:20261217T170000');
    expect(lines).toContain('DTEND;TZID=Asia/Ho_Chi_Minh:20261217T173000');
    expect(lines).toContain('UID:task-45@app.vd');
    expect(lines).toContain('DTSTAMP:20261210T090000Z');
    expect(lines).toContain('DESCRIPTION:Nhóm Đào tạo\\nhttps://app.vd/#/viec/45');
    expect(lines.filter((line) => line.startsWith('TRIGGER:'))).toEqual(['TRIGGER:-PT1440M', 'TRIGGER:-PT60M']);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('Cả ngày: ghi ngày, ngày kết thúc là ngày sau ngày cuối; lặp lại: dòng RRULE', () => {
    const ics = buildICalendar(
      [sampleEvent({ allDay: true, start: '2026-12-31T00:00', end: '2026-12-31T23:59', recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=TH;UNTIL=20270128'] })],
      'app.vd',
      new Date('2026-12-10T09:00:00Z'),
    );
    const lines = ics.split('\r\n');
    expect(lines).toContain('DTSTART;VALUE=DATE:20261231');
    expect(lines).toContain('DTEND;VALUE=DATE:20270101');
    expect(lines).toContain('RRULE:FREQ=WEEKLY;BYDAY=TH;UNTIL=20270128');
  });
});
