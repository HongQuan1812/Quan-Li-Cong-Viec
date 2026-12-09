import { describe, expect, it } from 'vitest';
import { defaultNotifySettings } from './notify';
import { calendarEventsOf, calendarRepeatRule, type CalendarTaskInput } from './notify--calendar';

const NOW = '2026-12-09T10:00';
const base: CalendarTaskInput = { id: 1, teamId: 't1', series: null, title: 'Rà soát', status: 'doing', due: null, start: null, end: null, allDay: false, repeat: null, closeAt: null, role: 'working' };

describe('calendarEventsOf', () => {
  it('hạn chót: bắt đầu đúng hạn, dài 30 phút, nhắc theo Nhắc trước; Cả ngày: sự kiện cả ngày', () => {
    const [timed] = calendarEventsOf([{ ...base, due: '2026-12-11T17:00' }], defaultNotifySettings(), NOW);
    expect(timed).toMatchObject({ key: 'task:1', type: 'dueSoon', summary: 'Hạn chót: Rà soát', start: '2026-12-11T17:00', end: '2026-12-11T17:30', allDay: false, recurrence: [], remind: [1440, 60] });
    const [allDay] = calendarEventsOf([{ ...base, due: '2026-12-11T23:59', allDay: true }], defaultNotifySettings(), NOW);
    expect(allDay).toMatchObject({ start: '2026-12-11T00:00', end: '2026-12-11T23:59', allDay: true });
  });

  it('khung thời gian: đúng giờ; lặp lại: lần đầu + RRULE', () => {
    const [once] = calendarEventsOf([{ ...base, start: '2026-12-10T08:00', end: '2026-12-10T10:00', due: '2026-12-10T10:00' }], defaultNotifySettings(), NOW);
    expect(once).toMatchObject({ type: 'timeWindow', summary: 'Rà soát', start: '2026-12-10T08:00', end: '2026-12-10T10:00', recurrence: [] });
    // Thứ Hai, Thứ Tư từ Thứ Năm 10/12: lần đầu Thứ Hai 14/12, lần cuối Thứ Tư 23/12
    const [weekly] = calendarEventsOf([{ ...base, start: '2026-12-10T08:00', end: '2026-12-24T10:00', repeat: { days: [0, 2] } }], defaultNotifySettings(), NOW);
    expect(weekly).toMatchObject({ start: '2026-12-14T08:00', end: '2026-12-14T10:00', recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20261223T010000Z'] });
  });

  it('đã đăng kí: ghi buổi; chưa đăng kí: hạn đăng kí (đã qua thì không); việc Hoàn thành, Chờ duyệt: không', () => {
    const shift = { ...base, status: 'signup' as const, start: '2026-12-12T08:00', end: '2026-12-12T11:00', closeAt: '2026-12-10T17:00' };
    expect(calendarEventsOf([{ ...shift, role: 'registered' }], defaultNotifySettings(), NOW)[0]).toMatchObject({ key: 'task:1', type: 'timeWindow' });
    expect(calendarEventsOf([{ ...shift, role: 'member' }], defaultNotifySettings(), NOW)[0]).toMatchObject({
      key: 'close:1',
      type: 'signupClose',
      summary: 'Hạn đăng kí: Rà soát',
      start: '2026-12-10T17:00',
      end: '2026-12-10T17:30',
    });
    expect(calendarEventsOf([{ ...shift, role: 'member' }], defaultNotifySettings(), '2026-12-10T17:00')).toEqual([]);
    expect(calendarEventsOf([{ ...base, status: 'done', due: '2026-12-11T17:00' }, { ...base, id: 2, status: 'proposed', due: '2026-12-11T17:00' }], defaultNotifySettings(), NOW)).toEqual([]);
  });

  it('hạn đăng kí của các buổi cùng đầu việc, cùng hạn đăng kí: gộp một sự kiện', () => {
    const shift = { ...base, status: 'signup' as const, role: 'member' as const, series: 'Trực thư viện', closeAt: '2026-12-10T17:00' };
    const drafts = calendarEventsOf(
      [{ ...shift, id: 3, title: 'Trực thư viện 15/12' }, { ...shift, id: 2, title: 'Trực thư viện 14/12' }, { ...shift, id: 4, closeAt: '2026-12-11T17:00' }],
      defaultNotifySettings(),
      NOW,
    );
    expect(drafts.map(({ key, summary }) => ({ key, summary }))).toEqual([
      { key: 'close:2', summary: 'Hạn đăng kí: Trực thư viện (2 buổi)' },
      { key: 'close:4', summary: 'Hạn đăng kí: Rà soát' },
    ]);
  });

  it('bỏ tích cột Google Calendar của loại tin thì không ghi', () => {
    const settings = defaultNotifySettings();
    settings.types.dueSoon.calendar = false;
    const tasks = [{ ...base, due: '2026-12-11T17:00' }, { ...base, id: 2, start: '2026-12-10T08:00', end: '2026-12-10T10:00' }];
    expect(calendarEventsOf(tasks, settings, NOW).map((draft) => draft.key)).toEqual(['task:2']);
  });
});

describe('calendarRepeatRule', () => {
  it('lặp tháng theo ngày, thứ mấy, thứ cuối cùng; lặp năm; Cả ngày ghi ngày', () => {
    expect(calendarRepeatRule({ month: 'date' }, '2026-12-10T08:00', '2027-03-10T08:00', false)).toBe('RRULE:FREQ=MONTHLY;BYMONTHDAY=10;UNTIL=20270310T010000Z');
    expect(calendarRepeatRule({ month: 'nth' }, '2026-12-10T08:00', '2027-03-11T08:00', false)).toBe('RRULE:FREQ=MONTHLY;BYDAY=2TH;UNTIL=20270311T010000Z');
    expect(calendarRepeatRule({ month: 'last' }, '2026-12-31T08:00', '2027-03-25T08:00', false)).toBe('RRULE:FREQ=MONTHLY;BYDAY=-1TH;UNTIL=20270325T010000Z');
    expect(calendarRepeatRule({ year: true }, '2026-12-10T00:00', '2028-12-10T00:00', true)).toBe('RRULE:FREQ=YEARLY;UNTIL=20281210');
  });
});
