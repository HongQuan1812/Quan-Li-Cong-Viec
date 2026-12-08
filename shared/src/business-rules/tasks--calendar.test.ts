import { describe, expect, it } from 'vitest';
import { calendarDayLanes, calendarItemsIn, calendarRange, calendarTimeText, calendarWeekBars, taskCalendarItems, type CalendarTaskTime } from './tasks--calendar';

/** Việc chỉ có phần thời gian. */
const task = (fields: Partial<CalendarTaskTime>): CalendarTaskTime => ({ id: 1, due: null, start: null, end: null, allDay: false, repeat: null, ...fields });

describe('ô của việc trên lịch', () => {
  it('hạn chót có giờ: hạn chót ± 30 phút', () => {
    const [item] = taskCalendarItems(task({ due: '2026-12-10T17:00' }));
    expect(item).toMatchObject({ start: '2026-12-10T16:30', end: '2026-12-10T17:30', allDay: false });
    expect(calendarTimeText(item!)).toBe('16:30–17:30');
  });

  it('hạn chót cả ngày: ô cả ngày của ngày hạn chót', () => {
    const [item] = taskCalendarItems(task({ due: '2026-12-10T23:59', allDay: true }));
    expect(item).toMatchObject({ start: '2026-12-10T00:00', end: '2026-12-10T23:59', allDay: true });
    expect(calendarTimeText(item!)).toBe('Cả ngày');
  });

  it('khung thời gian lặp: mỗi lần một ô; không có thời gian: không lên lịch', () => {
    const items = taskCalendarItems(task({ start: '2026-12-07T08:00', end: '2026-12-11T09:00', due: '2026-12-11T09:00', repeat: { days: [0, 2] } }));
    expect(items.map((item) => item.start)).toEqual(['2026-12-07T08:00', '2026-12-09T08:00']);
    expect(taskCalendarItems(task({}))).toEqual([]);
  });

  it('chỉ lấy ô chạm khoảng ngày, sớm trước', () => {
    const items = calendarItemsIn([task({ id: 2, due: '2026-12-20T10:00' }), task({ id: 3, start: '2026-11-30T08:00', end: '2026-12-02T17:00' })], '2026-12-01', '2026-12-08');
    expect(items.map((item) => item.task.id)).toEqual([3]);
  });
});

describe('bố cục lịch', () => {
  it('lịch tháng đọc đủ các tuần của lưới', () => {
    expect(calendarRange('month', '2026-12-15')).toEqual({ from: '2026-11-30', to: '2027-01-04' });
  });

  it('ô trùng giờ đứng cạnh nhau', () => {
    const slots = calendarDayLanes([
      { start: '2026-12-07T08:00', end: '2026-12-07T10:00' },
      { start: '2026-12-07T09:00', end: '2026-12-07T11:00' },
      { start: '2026-12-07T13:00', end: '2026-12-07T14:00' },
    ]);
    expect(slots.map(({ lane, lanes }) => [lane, lanes])).toEqual([[0, 2], [1, 2], [0, 1]]);
  });

  it('thanh qua nhiều ngày bị cắt ở đầu tuần, thanh dài xếp trước', () => {
    const bars = calendarWeekBars([{ start: '2026-12-09T08:00', end: '2026-12-09T09:00' }, { start: '2026-12-05T08:00', end: '2026-12-09T17:00' }], '2026-12-07');
    expect(bars.map(({ first, last, lane, cutStart }) => [first, last, lane, cutStart])).toEqual([[0, 2, 0, true], [2, 2, 1, false]]);
  });
});
