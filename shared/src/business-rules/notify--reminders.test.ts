import { describe, expect, it } from 'vitest';
import { remindAmountOf, remindLabel } from './notify';
import { notifyContent, type NotifyTask } from './notify--delivery';
import { remindMoments, remindsNow, taskReminderOf, type TaskReminderInput } from './notify--reminders';

const assigned: TaskReminderInput = { status: 'doing', due: '2026-12-10T17:00', closeAt: null };
const signup: TaskReminderInput = { status: 'signup', due: '2026-12-20T17:00', closeAt: '2026-12-10T17:00' };

describe('remindLabel, remindAmountOf', () => {
  it('đơn vị lớn nhất chia hết', () => {
    expect(remindLabel(1440)).toBe('1 ngày trước');
    expect(remindLabel(2 * 1440)).toBe('2 ngày trước');
    expect(remindLabel(120)).toBe('2 giờ trước');
    expect(remindLabel(90)).toBe('90 phút trước');
    expect(remindAmountOf(1500)).toEqual({ amount: 25, unit: 60 });
  });
});

describe('remindMoments', () => {
  it('theo Nhắc trước, sớm trước, qua đầu năm', () => {
    expect(remindMoments('2026-12-10T17:00', [60, 1440])).toEqual(['2026-12-09T17:00', '2026-12-10T16:00']);
    expect(remindMoments('2026-12-10T17:00', [15])).toEqual(['2026-12-10T16:45']);
    expect(remindMoments('2027-01-01T08:00', [3 * 1440])).toEqual(['2026-12-29T08:00']);
  });
});

describe('taskReminderOf', () => {
  it('sắp tới hạn khi hạn chót còn trong 7 ngày, quá hạn khi qua hạn (cả lúc đêm)', () => {
    expect(taskReminderOf(assigned, '2026-12-03T16:59')).toBeNull();
    expect(taskReminderOf(assigned, '2026-12-03T17:00')).toEqual({ kind: 'dueSoon', at: '2026-12-10T17:00' });
    expect(taskReminderOf(assigned, '2026-12-10T17:00')).toEqual({ kind: 'dueSoon', at: '2026-12-10T17:00' });
    expect(taskReminderOf(assigned, '2026-12-10T17:01')).toEqual({ kind: 'overdue', at: '2026-12-10T17:00' });
    expect(taskReminderOf({ ...assigned, due: '2026-12-10T23:30' }, '2026-12-10T23:40')?.kind).toBe('overdue');
  });

  it('chỉ việc Đã giao, Đang làm có hạn chót', () => {
    expect(taskReminderOf({ ...assigned, status: 'assigned' }, '2026-12-11T08:00')?.kind).toBe('overdue');
    expect(taskReminderOf({ ...assigned, status: 'done' }, '2026-12-11T08:00')).toBeNull();
    expect(taskReminderOf({ ...assigned, status: 'proposed' }, '2026-12-11T08:00')).toBeNull();
    expect(taskReminderOf({ ...assigned, due: null }, '2026-12-11T08:00')).toBeNull();
  });

  it('đang mở đăng kí: sắp đóng khi hạn đăng kí còn trong 7 ngày, tới khi đóng; không nhắc hạn chót', () => {
    expect(taskReminderOf(signup, '2026-12-03T16:59')).toBeNull();
    expect(taskReminderOf(signup, '2026-12-03T17:00')).toEqual({ kind: 'signupClose', at: '2026-12-10T17:00' });
    expect(taskReminderOf(signup, '2026-12-10T17:00')).toBeNull();
    expect(taskReminderOf({ ...signup, closeAt: null }, '2026-12-09T08:00')).toBeNull();
    expect(taskReminderOf({ ...signup, due: '2026-12-01T17:00' }, '2026-12-05T08:00')?.kind).toBe('signupClose');
  });
});

describe('remindsNow', () => {
  const due = '2026-12-10T17:00';

  it('mỗi lúc nhắc một lần: tới lúc mà lần kiểm trước chưa tới', () => {
    expect(remindsNow(due, [1440, 60], '2026-12-09T16:50', '2026-12-09T17:00')).toBe(true);
    expect(remindsNow(due, [1440, 60], '2026-12-09T17:00', '2026-12-09T17:10')).toBe(false);
    expect(remindsNow(due, [1440, 60], '2026-12-10T15:55', '2026-12-10T16:05')).toBe(true);
    expect(remindsNow(due, [1440], '2026-12-10T15:55', '2026-12-10T16:05')).toBe(false);
  });

  it('lần đầu xét hạn này: có lúc nhắc đã qua thì nhắc một lần; qua hạn thì thôi', () => {
    expect(remindsNow(due, [1440], null, '2026-12-09T20:00')).toBe(true);
    expect(remindsNow(due, [1440], null, '2026-12-08T20:00')).toBe(false);
    expect(remindsNow(due, [1440], null, '2026-12-10T17:01')).toBe(false);
  });
});

describe('notifyContent của nhắc định kì', () => {
  const task: NotifyTask = { id: 7, title: 'Nộp báo cáo', due: '2026-12-10T17:00', allDay: false };

  it('sắp tới hạn, quá hạn, sắp đóng đăng kí: bấm mở trang việc', () => {
    expect(notifyContent({ type: 'dueSoon', task })).toEqual({ title: 'Việc sắp tới hạn chót', body: 'Nộp báo cáo · hạn 10/12 17:00', url: '/viec/7', tag: 'qlcv-task-7', subject: 'Nộp báo cáo' });
    expect(notifyContent({ type: 'overdue', task: { ...task, due: '2026-12-10T23:59', allDay: true } }).body).toBe('Nộp báo cáo · hạn 10/12');
    expect(notifyContent({ type: 'signupClose', task, closeAt: '2026-12-09T17:00' })).toMatchObject({ title: 'Sắp đóng đăng kí', body: 'Nộp báo cáo · đóng 09/12 17:00' });
  });
});
