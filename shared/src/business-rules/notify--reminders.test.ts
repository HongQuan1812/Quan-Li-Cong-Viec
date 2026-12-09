import { describe, expect, it } from 'vitest';
import { notifyContent, type NotifyTask } from './notify--delivery';
import { remindStartOf, taskReminderOf, type TaskReminderInput } from './notify--reminders';

const assigned: TaskReminderInput = { status: 'doing', due: '2026-12-10T17:00', closeAt: null };
const signup: TaskReminderInput = { status: 'signup', due: '2026-12-20T17:00', closeAt: '2026-12-10T17:00' };

describe('remindStartOf', () => {
  it('07:00 ngày trước, qua đầu tháng, đầu năm', () => {
    expect(remindStartOf('2026-12-10T17:00')).toBe('2026-12-09T07:00');
    expect(remindStartOf('2026-03-01T08:00')).toBe('2026-02-28T07:00');
    expect(remindStartOf('2027-01-01T00:30')).toBe('2026-12-31T07:00');
  });
});

describe('taskReminderOf', () => {
  it('sắp tới hạn chót từ 07:00 ngày trước hạn', () => {
    expect(taskReminderOf(assigned, '2026-12-09T06:59')).toBeNull();
    expect(taskReminderOf(assigned, '2026-12-09T07:00')).toEqual({ kind: 'dueSoon', at: '2026-12-10T17:00' });
    expect(taskReminderOf(assigned, '2026-12-10T17:00')).toEqual({ kind: 'dueSoon', at: '2026-12-10T17:00' });
    expect(taskReminderOf(assigned, '2026-12-08T20:00')).toBeNull();
  });

  it('quá hạn khi qua hạn chót, trước 07:00 thì chờ sáng', () => {
    expect(taskReminderOf(assigned, '2026-12-10T17:01')).toEqual({ kind: 'overdue', at: '2026-12-10T17:00' });
    const lateNight = { ...assigned, due: '2026-12-10T23:59' };
    expect(taskReminderOf(lateNight, '2026-12-11T03:00')).toBeNull();
    expect(taskReminderOf(lateNight, '2026-12-11T07:00')).toEqual({ kind: 'overdue', at: '2026-12-10T23:59' });
  });

  it('chỉ việc Đã giao, Đang làm có hạn chót', () => {
    expect(taskReminderOf({ ...assigned, status: 'assigned' }, '2026-12-11T08:00')?.kind).toBe('overdue');
    expect(taskReminderOf({ ...assigned, status: 'done' }, '2026-12-11T08:00')).toBeNull();
    expect(taskReminderOf({ ...assigned, status: 'proposed' }, '2026-12-11T08:00')).toBeNull();
    expect(taskReminderOf({ ...assigned, due: null }, '2026-12-11T08:00')).toBeNull();
  });

  it('đang mở đăng kí: sắp đóng từ 07:00 ngày trước hạn đăng kí tới khi đóng; không nhắc hạn chót', () => {
    expect(taskReminderOf(signup, '2026-12-09T06:59')).toBeNull();
    expect(taskReminderOf(signup, '2026-12-09T07:00')).toEqual({ kind: 'signupClose', at: '2026-12-10T17:00' });
    expect(taskReminderOf(signup, '2026-12-10T17:00')).toBeNull();
    expect(taskReminderOf({ ...signup, closeAt: null }, '2026-12-09T08:00')).toBeNull();
    expect(taskReminderOf({ ...signup, due: '2026-12-01T17:00' }, '2026-12-05T08:00')).toBeNull();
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
