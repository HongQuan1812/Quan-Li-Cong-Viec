import { describe, expect, it } from 'vitest';
import { defaultNotifySettings } from './notify';
import { batchNotifyMessage, batchWaitUntil, canPushNow, isQuietTime, notifyContent, pushTimeOf, type NotifyTask } from './notify--delivery';

const task: NotifyTask = { id: 5, title: 'Rà soát danh sách sinh viên dự thi', due: '2026-12-10T17:00', allDay: false };

describe('notifyContent', () => {
  it('được giao việc: như Xem mẫu, bấm mở trang việc, cùng việc cùng tag', () => {
    expect(notifyContent({ type: 'assigned', role: 'do', task, sessions: 1 })).toEqual({
      title: 'Bạn được giao việc mới',
      body: 'Rà soát danh sách sinh viên dự thi · hạn 10/12 17:00',
      url: '/viec/5',
      tag: 'qlcv-task-5',
      subject: 'Rà soát danh sách sinh viên dự thi',
    });
    expect(notifyContent({ type: 'assigned', role: 'follow', task: { ...task, due: '2026-12-10T23:59', allDay: true }, sessions: 4 }).body).toBe(
      'Rà soát danh sách sinh viên dự thi · hạn 10/12 · 4 buổi',
    );
  });

  it('chờ duyệt, trả lại, báo xong', () => {
    expect(notifyContent({ type: 'approve', reason: 'new', task: { ...task, due: null }, byName: 'An', sessions: 1 }).body).toBe('Rà soát danh sách sinh viên dự thi · An thêm');
    expect(notifyContent({ type: 'approve', reason: 'regive', task, byName: 'An', sessions: 1 }).title).toBe('Có việc cần giao lại');
    expect(notifyContent({ type: 'returned', reason: 'removed', task, byName: 'Bình' }).title).toBe('Bạn không còn làm việc này');
    expect(notifyContent({ type: 'reported', task, byName: 'Chi', allFinished: true })).toMatchObject({
      title: 'Chi báo xong phần việc',
      body: 'Rà soát danh sách sinh viên dự thi · chờ bạn xác nhận hoàn thành',
    });
  });

  it('tin mới: chữ một dòng, dài thì cắt; chỉ có tệp thì đếm tệp', () => {
    const long = notifyContent({ type: 'news', postId: 'p1', teamName: 'Khoa Luật', byName: 'An', text: `Dòng 1\n${'x'.repeat(200)}`, fileCount: 0 });
    expect(long.title).toBe('Tin mới ở Khoa Luật');
    expect(long.body.startsWith('An: Dòng 1 xxx')).toBe(true);
    expect(long.body.endsWith('…')).toBe(true);
    expect(long.url).toBe('/tin-cua-toi');
    expect(notifyContent({ type: 'news', postId: 'p1', teamName: 'Khoa Luật', byName: 'An', text: '  ', fileCount: 2 }).body).toBe('An đăng 2 tệp');
  });

  it('nhóm: được mời mở Nhóm của tôi, xin vào / xin rời mở thẻ Thành viên, đã vào mở trang nhóm', () => {
    const team = { teamId: 't1', teamName: 'Khoa Luật', byName: 'An' };
    expect(notifyContent({ type: 'team', kind: 'invited', ...team })).toEqual({
      title: 'Bạn được mời vào nhóm',
      body: 'Khoa Luật · An mời',
      url: '/nhom',
      tag: 'qlcv-team-t1-invited',
      subject: 'Khoa Luật',
    });
    expect(notifyContent({ type: 'team', kind: 'joinRequest', ...team })).toMatchObject({ title: 'Có người xin vào nhóm', body: 'Khoa Luật · An xin vào', url: '/nhom/t1/thanh-vien' });
    expect(notifyContent({ type: 'team', kind: 'leaveRequest', ...team })).toMatchObject({ title: 'Có người xin rời nhóm', url: '/nhom/t1/thanh-vien' });
    expect(notifyContent({ type: 'team', kind: 'approved', ...team })).toMatchObject({ title: 'Bạn đã vào nhóm', body: 'Khoa Luật · An duyệt', url: '/nhom/t1' });
    expect(notifyContent({ type: 'team', kind: 'rejected', ...team })).toMatchObject({ title: 'Yêu cầu vào nhóm bị từ chối', body: 'Khoa Luật · An từ chối', url: '/nhom' });
  });
});

describe('batchNotifyMessage', () => {
  const assigned = (id: number, title: string) => ({ type: 'assigned' as const, content: notifyContent({ type: 'assigned', role: 'do', task: { ...task, id, title }, sessions: 1 }) });

  it('một tin thì giữ nguyên', () => {
    const only = assigned(1, 'A');
    expect(batchNotifyMessage([only])).toEqual({ title: only.content.title, body: only.content.body, url: '/viec/1', tag: 'qlcv-task-1' });
  });

  it('cùng loại: "3 việc mới được giao cho bạn", kể tên tối đa 3, mở Việc của tôi', () => {
    const message = batchNotifyMessage([assigned(1, 'A'), assigned(2, 'B'), assigned(3, 'C'), assigned(4, 'D')]);
    expect(message).toEqual({ title: '4 việc mới được giao cho bạn', body: 'A · B · C · và 1 mục khác', url: '/viec-cua-toi', tag: 'qlcv-batch' });
  });

  it('khác loại: "N thông báo mới"; cùng một việc thì mở việc đó', () => {
    const reported = { type: 'reported' as const, content: notifyContent({ type: 'reported', task: { ...task, id: 1, title: 'A' }, byName: 'Chi', allFinished: false }) };
    expect(batchNotifyMessage([assigned(1, 'A'), reported])).toEqual({ title: '2 thông báo mới', body: 'A', url: '/viec/1', tag: 'qlcv-batch' });
  });

  it('chỉ có tin về nhóm, khác trang: "N tin về nhóm", mở Nhóm của tôi', () => {
    const team = (teamId: string, teamName: string) => ({ type: 'team' as const, content: notifyContent({ type: 'team', kind: 'joinRequest', teamId, teamName, byName: 'An' }) });
    expect(batchNotifyMessage([team('t1', 'A'), team('t2', 'B')])).toEqual({ title: '2 tin về nhóm', body: 'A · B', url: '/nhom', tag: 'qlcv-batch' });
  });
});

describe('giờ yên lặng, gom tin', () => {
  const quiet = { ...defaultNotifySettings().quiet, weekend: true, overdue: false }; // 18:00–07:30, cả cuối tuần; tin quá hạn chờ

  it('qua đêm: 18:00 tới trước 07:30', () => {
    expect(isQuietTime(quiet, '2026-12-09T17:59')).toBe(false); // thứ Tư
    expect(isQuietTime(quiet, '2026-12-09T18:00')).toBe(true);
    expect(isQuietTime(quiet, '2026-12-10T07:29')).toBe(true);
    expect(isQuietTime(quiet, '2026-12-10T07:30')).toBe(false);
  });

  it('trong ngày, cả cuối tuần, tắt', () => {
    expect(isQuietTime({ ...quiet, from: '12:00', to: '13:00' }, '2026-12-09T12:30')).toBe(true);
    expect(isQuietTime({ ...quiet, from: '12:00', to: '13:00' }, '2026-12-09T13:00')).toBe(false);
    expect(isQuietTime(quiet, '2026-12-12T10:00')).toBe(true); // thứ Bảy
    expect(isQuietTime({ ...quiet, weekend: false }, '2026-12-13T10:00')).toBe(false); // Chủ nhật
    expect(isQuietTime({ ...quiet, on: false }, '2026-12-12T23:00')).toBe(false);
  });

  it('tin quá hạn chờ như tin khác, trừ khi chọn vẫn gửi ngay', () => {
    expect(canPushNow('assigned', quiet, '2026-12-09T20:00')).toBe(false);
    expect(canPushNow('overdue', quiet, '2026-12-09T20:00')).toBe(false);
    expect(canPushNow('overdue', { ...quiet, overdue: true }, '2026-12-09T20:00')).toBe(true);
    expect(canPushNow('dueSoon', { ...quiet, overdue: true }, '2026-12-09T20:00')).toBe(false);
  });

  it('lúc hiện trên thiết bị: giờ yên lặng giữ tới khi hết giờ, cuối tuần giữ tới sáng thứ Hai', () => {
    expect(pushTimeOf('dueSoon', quiet, '2026-12-09T17:00')).toBe('2026-12-09T17:00');
    expect(pushTimeOf('dueSoon', quiet, '2026-12-09T22:00')).toBe('2026-12-10T07:30');
    expect(pushTimeOf('overdue', { ...quiet, overdue: true }, '2026-12-09T22:00')).toBe('2026-12-09T22:00');
    expect(pushTimeOf('dueSoon', quiet, '2026-12-11T20:00')).toBe('2026-12-14T07:30'); // tối thứ Sáu
  });

  it('gom tin: chờ 10 phút sau lần gửi gần nhất', () => {
    const last = new Date('2026-12-09T03:00:00Z');
    expect(batchWaitUntil(true, last)?.toISOString()).toBe('2026-12-09T03:10:00.000Z');
    expect(batchWaitUntil(false, last)).toBeNull();
    expect(batchWaitUntil(true, null)).toBeNull();
  });
});

describe('Thay đổi trong nhóm', () => {
  const at = { teamId: 't1', teamName: 'Khoa Luật' };
  it('xóa tài khoản: chỉ dòng có xảy ra', () => {
    const change = { kind: 'accountDeleted' as const, name: 'An', voteEndsAt: '2026-12-13T09:00', newOwner: null, tempManager: null, sentBackCount: 2, lostFileCount: 0, movedCount: 1, unsharedCount: 0 };
    expect(notifyContent({ type: 'teamChange', ...at, change })).toMatchObject({
      title: 'Tài khoản An đã bị xóa',
      body: 'Khoa Luật · Đang bầu chủ nhóm mới (hết hạn 13/12 09:00) · 2 việc về Chờ duyệt · 1 nguồn, tổ hợp chuyển sang thuộc nhóm',
      url: '/nhom/t1',
    });
  });
  it('rời nhóm, chủ nhóm mới', () => {
    expect(notifyContent({ type: 'teamChange', ...at, change: { kind: 'left', name: 'An', lostFileCount: 3 } })).toMatchObject({ title: 'An đã rời nhóm', body: 'Khoa Luật · 3 tệp Drive thành Mất tệp' });
    expect(notifyContent({ type: 'teamChange', ...at, change: { kind: 'newOwner', name: 'Bảo' } })).toMatchObject({ title: 'Bảo là chủ nhóm mới', body: 'Khoa Luật' });
  });
});
