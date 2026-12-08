/* Test luật khung Công việc theo thành viên và kì Năm / Tháng / Tuần. */
import { describe, expect, it } from 'vitest';
import { memberWorkParams, parseMemberWorkQuery, type MemberWorkQuery } from '../api-contract/member-work';
import { heatLevel, memberWorkColumns, memberWorkDays, memberWorkTable, type MemberWorkTask } from './member-work';
import { periodHas, periodLabel, periodRange, stepPeriod, weeksOfMonth } from './periods';

const QUERY: MemberWorkQuery = { view: 'month', date: '2026-12-08', byDay: false, role: 'doer', status: 'all', tasks: null };
const MEMBERS = [
  { id: 'an', name: 'An' },
  { id: 'binh', name: 'Bình' },
];

/** Việc mẫu: An thực hiện, Bình theo dõi, hạn chót 10/12. */
const task = (extra: Partial<MemberWorkTask> = {}): MemberWorkTask => ({
  title: 'Trực',
  status: 'doing',
  followerId: 'binh',
  doerIds: ['an'],
  registrantIds: [],
  due: '2026-12-10T17:00',
  span: null,
  ...extra,
});

describe('kì Năm / Tháng / Tuần', () => {
  it('khoảng ngày, lùi / tiến, chữ của kì', () => {
    expect(periodRange('week', '2026-12-10')).toEqual({ from: '2026-12-07', to: '2026-12-14' });
    expect(periodRange('month', '2026-12-10')).toEqual({ from: '2026-12-01', to: '2027-01-01' });
    expect(stepPeriod('month', '2026-12-10', 1)).toBe('2027-01-01');
    expect(stepPeriod('year', '2026-12-10', -1)).toBe('2025-01-01');
    expect(periodLabel('week', '2026-12-31')).toBe('28/12 – 03/01/2027');
    expect(periodLabel('month', '2026-12-10')).toBe('Tháng 12/2026');
    expect(periodHas('month', '2026-12-01', '2026-12-31')).toBe(true);
  });

  it('tuần thuộc tháng theo ngày Thứ Năm', () => {
    // 01/12/2026 là Thứ Ba: tuần 30/11 có Thứ Năm 03/12 nên thuộc tháng 12; tuần 28/12 có Thứ Năm 31/12
    expect(weeksOfMonth('2026-12-15')).toEqual(['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
  });
});

describe('khung Công việc theo thành viên', () => {
  it('cột: tuần của tháng, ngày khi Xem theo ngày, tháng của năm', () => {
    expect(memberWorkColumns('month', '2026-12-08', false)[0]).toMatchObject({ from: '2026-11-30', to: '2026-12-07', head: '30/11', note: '– 06/12' });
    expect(memberWorkColumns('month', '2026-12-08', true)).toHaveLength(31);
    expect(memberWorkColumns('year', '2026-12-08', false).at(-1)).toMatchObject({ from: '2026-12-01', to: '2027-01-01', text: 'Tháng 12' });
    expect(memberWorkColumns('week', '2026-12-08', false)[0]).toMatchObject({ head: '07/12', note: 'T2' });
  });

  it('ngày tính việc: ngày kết thúc; việc lặp mỗi lần một', () => {
    expect(memberWorkDays(task())).toEqual(['2026-12-10']);
    const span = { start: '2026-12-07T08:00', end: '2026-12-09T11:00', repeat: { days: [0, 1, 2, 3, 4, 5, 6] } };
    expect(memberWorkDays(task({ span }))).toEqual(['2026-12-07', '2026-12-08', '2026-12-09']);
  });

  it('đếm theo vai trò, trạng thái, tên việc; xếp nhiều việc lên trước', () => {
    const tasks = [task(), task({ title: 'Họp', status: 'done', doerIds: ['an', 'binh'], followerId: 'an' }), task({ title: 'Mở', status: 'signup', doerIds: [] })];
    const doer = memberWorkTable(tasks, MEMBERS, QUERY);
    expect(doer.names).toEqual(['Họp', 'Mở', 'Trực']);
    expect(doer.rows.map((row) => [row.user.id, row.total])).toEqual([
      ['an', 2],
      ['binh', 1],
    ]);
    expect(doer.rows[0]!.cells[1]).toBe(2);
    // Cả hai: vừa thực hiện vừa theo dõi một việc tính 1
    expect(memberWorkTable(tasks, MEMBERS, { ...QUERY, role: 'both' }).rows.map((row) => row.total)).toEqual([2, 2]);
    expect(memberWorkTable(tasks, MEMBERS, { ...QUERY, status: 'open' }).rows.map((row) => row.total)).toEqual([1, 0]);
    expect(memberWorkTable(tasks, MEMBERS, { ...QUERY, tasks: ['Họp'] }).picks).toEqual(['Họp']);
    expect(memberWorkTable(tasks, MEMBERS, QUERY, 'Trực').rows[0]!.total).toBe(1);
    expect(doer).toMatchObject({ period: 'tháng 12/2026', unit: 'tuần' });
  });

  it('lượt đăng kí: việc tự đăng kí trong kì mình đã đăng kí, khi đếm Thực hiện / Cả hai; xếp sau Tổng việc', () => {
    const tasks = [
      task({ title: 'Mở', status: 'signup', doerIds: [], followerId: null, registrantIds: ['binh', 'an'] }),
      task({ title: 'Đã chốt', status: 'assigned', doerIds: ['binh'], followerId: null, registrantIds: ['binh'] }),
      // ngoài kì
      task({ title: 'Mở', status: 'signup', doerIds: [], followerId: null, registrantIds: ['binh'], due: '2027-01-10T17:00' }),
    ];
    const doer = memberWorkTable(tasks, MEMBERS, QUERY);
    expect(doer.showRegs).toBe(true);
    expect(doer.rows.map((row) => [row.user.id, row.total, row.regs])).toEqual([
      ['binh', 1, 2],
      ['an', 0, 1],
    ]);
    expect(memberWorkTable(tasks, MEMBERS, { ...QUERY, tasks: ['Mở'] }).rows.map((row) => row.regs)).toEqual([1, 1]);
    expect(memberWorkTable(tasks, MEMBERS, { ...QUERY, status: 'done' }).rows.map((row) => row.regs)).toEqual([0, 0]);
    const follower = memberWorkTable(tasks, MEMBERS, { ...QUERY, role: 'follower' });
    expect(follower.showRegs).toBe(false);
    expect(follower.rows.map((row) => row.regs)).toEqual([0, 0]);
  });

  it('mức đậm theo ô nhiều nhất', () => {
    expect([0, 1, 2, 4].map((count) => heatLevel(count, 4))).toEqual([0, 1, 2, 4]);
  });

  it('tham số GET đọc lại được', () => {
    const query: MemberWorkQuery = { ...QUERY, byDay: true, tasks: ['Trực'] };
    expect(parseMemberWorkQuery(memberWorkParams(query))).toEqual(query);
    expect(parseMemberWorkQuery({ ...memberWorkParams(QUERY), view: 'day' })).toBeNull();
  });
});
