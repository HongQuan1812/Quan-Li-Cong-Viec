import { describe, expect, it } from 'vitest';
import { EMPTY_RICH_TEXT_DOC, type RichTextDoc } from '../aux-schema/rich-text';
import { TASK_MESSAGES, taskCreateErrors, taskEditErrors, taskPlanErrors, type TaskPlan } from '../api-contract/tasks';
import { TASK_REPORT_FILES_MAX, TASK_REPORT_MESSAGES, taskReportErrors } from '../api-contract/task-reports';
import { SOURCE_MESSAGES } from '../api-contract/sources';
import { formatTaskDue, formatTaskSpan, monthByOptions, repeatText, taskDueOf, taskOccurrences, taskSpanDue } from './tasks--time';
import { canAcceptTask, canCompleteTask, canMarkTaskRead, canRegisterTask, canUnregisterTask, canDeleteTask, canEditTask, canEditTaskPlan, canReassignTask, canFinishAndCompleteTask, canFinishTask, canReportTask, canSeeTask, isMyTask, showsCompleteTask, showsTaskReports, taskCreateMode } from './tasks--access';
import { taskListGroupOf, taskTickOf } from './tasks--list';
import { allTaskPeopleAccepted, allTaskDoersFinished, reassignTaskPeople, taskEventTone, taskGoneText, taskStatusOf, type TaskRuleInput } from './tasks--status';
import type { TeamAccess } from './teams--permissions';

const NOW = '2026-12-07T10:00';

/** Việc mẫu: Đang làm, hạn còn 10 ngày, An theo dõi, Bình và Chi thực hiện. */
const doing: TaskRuleInput = {
  status: 'doing',
  due: '2026-12-17T17:00',
  doneAt: null,
  ai: false,
  createdBy: { id: 'an' },
  follower: { id: 'an' },
  followerAcceptedAt: '2026-12-01T08:00',
  doers: [
    { user: { id: 'binh' }, acceptedAt: '2026-12-01T09:00', finishedAt: null },
    { user: { id: 'chi' }, acceptedAt: '2026-12-01T09:00', finishedAt: null },
  ],
  regive: null,
  mySignup: null,
};

/** Quyền của một người ở nhóm thường. */
const accessWith = (...permissions: TeamAccess['permissions']): TeamAccess => ({ isOwner: false, personal: false, permissions });

describe('trạng thái hiện của việc', () => {
  it('Chờ duyệt, Đang mở đăng kí giữ nguyên dù quá hạn', () => {
    expect(taskStatusOf({ status: 'proposed', due: '2026-12-01T17:00', doneAt: null }, NOW)).toBe('proposed');
    expect(taskStatusOf({ status: 'signup', due: '2026-12-01T17:00', doneAt: null }, NOW)).toBe('signup');
  });

  it('Hoàn thành: đúng hạn khi xong trước hạn hoặc không có hạn, trễ khi xong sau hạn', () => {
    expect(taskStatusOf({ status: 'done', due: '2026-12-05T17:00', doneAt: '2026-12-05T16:00' }, NOW)).toBe('ontime');
    expect(taskStatusOf({ status: 'done', due: null, doneAt: '2026-12-05T16:00' }, NOW)).toBe('ontime');
    expect(taskStatusOf({ status: 'done', due: '2026-12-05T17:00', doneAt: '2026-12-06T08:00' }, NOW)).toBe('overdone');
  });

  it('Quá hạn khi đã qua hạn chót; Sắp tới hạn khi còn 3 ngày trở xuống', () => {
    expect(taskStatusOf({ ...doing, due: '2026-12-07T09:59' }, NOW)).toBe('late');
    expect(taskStatusOf({ ...doing, due: '2026-12-10T10:00' }, NOW)).toBe('soon');
    expect(taskStatusOf({ ...doing, due: '2026-12-10T10:01' }, NOW)).toBe('doing');
    expect(taskStatusOf({ ...doing, status: 'assigned', due: null }, NOW)).toBe('assigned');
  });

  it('đủ người tiếp nhận, mọi người đã báo xong', () => {
    expect(allTaskPeopleAccepted(doing)).toBe(true);
    expect(allTaskPeopleAccepted({ ...doing, followerAcceptedAt: null })).toBe(false);
    expect(allTaskPeopleAccepted({ ...doing, doers: [] })).toBe(false);
    expect(allTaskDoersFinished(doing)).toBe(false);
    expect(allTaskDoersFinished({ ...doing, doers: doing.doers.map((doer) => ({ ...doer, finishedAt: NOW })) })).toBe(true);
  });
});

describe('tiếp nhận', () => {
  /** Việc Đã giao: An theo dõi, Bình đã tiếp nhận, Chi chưa. */
  const assigned: TaskRuleInput = {
    ...doing,
    status: 'assigned',
    followerAcceptedAt: null,
    doers: [doing.doers[0]!, { user: { id: 'chi' }, acceptedAt: null, finishedAt: null }],
  };

  it('mỗi người tiếp nhận phần của mình, một lần, khi việc Đã giao', () => {
    expect(canAcceptTask(assigned, 'an', 'follow')).toBe(true);
    expect(canAcceptTask(assigned, 'an', 'do')).toBe(false);
    expect(canAcceptTask(assigned, 'chi', 'do')).toBe(true);
    expect(canAcceptTask(assigned, 'chi', 'follow')).toBe(false);
    expect(canAcceptTask(assigned, 'binh', 'do')).toBe(false);
    expect(canAcceptTask({ ...assigned, status: 'doing' }, 'chi', 'do')).toBe(false);
  });
});

describe('báo xong, xác nhận hoàn thành', () => {
  /** Bình đã báo xong, Chi chưa. */
  const halfFinished: TaskRuleInput = { ...doing, doers: [{ ...doing.doers[0]!, finishedAt: '2026-12-02T10:00' }, doing.doers[1]!] };
  const allFinished: TaskRuleInput = { ...halfFinished, doers: halfFinished.doers.map((doer) => ({ ...doer, finishedAt: '2026-12-02T11:00' })) };

  it('người thực hiện báo xong phần mình một lần, khi việc Đang làm', () => {
    expect(canFinishTask(halfFinished, 'chi')).toBe(true);
    expect(canFinishTask(halfFinished, 'binh')).toBe(false);
    expect(canFinishTask(halfFinished, 'an')).toBe(false);
    expect(canFinishTask({ ...halfFinished, status: 'assigned' }, 'chi')).toBe(false);
  });

  it('người theo dõi thấy nút khi Đang làm, bấm được khi mọi người đã báo xong', () => {
    expect(showsCompleteTask(halfFinished, 'an')).toBe(true);
    expect(canCompleteTask(halfFinished, 'an')).toBe(false);
    expect(canCompleteTask(allFinished, 'an')).toBe(true);
    expect(showsCompleteTask(allFinished, 'binh')).toBe(false);
    expect(canCompleteTask(allFinished, 'binh')).toBe(false);
    expect(showsCompleteTask({ ...allFinished, status: 'done' }, 'an')).toBe(false);
  });

  it('người thực hiện cuối cùng kiêm người theo dõi thì báo xong và hoàn thành một lần', () => {
    /** An theo dõi, cùng làm với Bình; Bình đã báo xong. */
    const followerDoes: TaskRuleInput = { ...halfFinished, doers: [halfFinished.doers[0]!, { ...halfFinished.doers[1]!, user: { id: 'an' } }] };
    expect(canFinishAndCompleteTask(followerDoes, 'an')).toBe(true);
    expect(taskTickOf(followerDoes, 'an', false).action).toBe('both');
    expect(canFinishAndCompleteTask({ ...followerDoes, doers: followerDoes.doers.map((doer) => ({ ...doer, finishedAt: null })) }, 'an')).toBe(false);
    expect(canFinishAndCompleteTask(halfFinished, 'chi')).toBe(false);
  });
});

describe('màu chấm ở Lịch sử', () => {
  it('theo trạng thái việc chuyển sang; báo xong, lưu dự kiến không đổi trạng thái thì không màu', () => {
    const task = { due: '2026-12-05T17:00', doneAt: '2026-12-06T08:00' };
    expect(taskEventTone('propose', task)).toBe('proposed');
    expect(taskEventTone('approveAssign', task)).toBe('assigned');
    expect(taskEventTone('createSignup', task)).toBe('signup');
    expect(taskEventTone('acceptDo', task)).toBe('doing');
    expect(taskEventTone('savePlan', task)).toBeNull();
    expect(taskEventTone('finish', task)).toBeNull();
    expect(taskEventTone('complete', task)).toBe('overdone');
    expect(taskEventTone('complete', { ...task, doneAt: '2026-12-05T16:00' })).toBe('ontime');
  });
});

describe('ai thấy việc nào', () => {
  const proposed: TaskRuleInput = { ...doing, status: 'proposed', follower: null, followerAcceptedAt: null, doers: [], createdBy: { id: 'dung' } };

  it('Xem mọi việc thấy hết; người thường chỉ thấy việc mình làm, mình theo dõi', () => {
    expect(canSeeTask(accessWith('seeAll'), doing, 'em')).toBe(true);
    expect(canSeeTask(accessWith(), doing, 'em')).toBe(false);
    expect(canSeeTask(accessWith(), doing, 'binh')).toBe(true);
    expect(canSeeTask(accessWith(), doing, 'an')).toBe(true);
  });

  it('việc Chờ duyệt: người duyệt được và người thêm thấy; việc AI không có người thêm', () => {
    expect(canSeeTask(accessWith('approve'), proposed, 'em')).toBe(true);
    expect(canSeeTask(accessWith('create'), proposed, 'dung')).toBe(true);
    expect(canSeeTask(accessWith('create'), proposed, 'em')).toBe(false);
    expect(canSeeTask(accessWith('create'), { ...proposed, ai: true, createdBy: null }, 'dung')).toBe(false);
  });

  it('việc Chờ duyệt đã chọn trước người: người được chọn chưa thấy, duyệt mới là giao', () => {
    const preset = { ...proposed, follower: { id: 'an' }, doers: [{ user: { id: 'binh' }, acceptedAt: null, finishedAt: null }] };
    expect(canSeeTask(accessWith('create'), preset, 'an')).toBe(false);
    expect(isMyTask(accessWith('create'), preset, 'binh')).toBe(false);
  });

  it('Việc của tôi không gồm việc chỉ thấy nhờ Xem mọi việc', () => {
    expect(isMyTask(accessWith('seeAll'), doing, 'em')).toBe(false);
    expect(isMyTask(accessWith('approve'), proposed, 'em')).toBe(true);
  });
});

describe('thêm việc', () => {
  it('nhóm cá nhân tự làm; có quyền duyệt thì giao ngay; còn lại chờ duyệt', () => {
    expect(taskCreateMode({ isOwner: true, personal: true, permissions: ['create', 'approve'] })).toBe('personal');
    expect(taskCreateMode(accessWith('create', 'approve'))).toBe('assign');
    expect(taskCreateMode(accessWith('create'))).toBe('propose');
  });

  /** Phân công giao cho An theo dõi, Bình làm, hạn chót 10/12. */
  const plan: TaskPlan = {
    assignMode: 'assign',
    followerId: 'an',
    doerIds: ['binh'],
    need: null,
    closeAt: '',
    timeKind: 'due',
    due: '2026-12-10T17:00',
    start: '',
    end: '',
    allDay: false,
    repeat: null,
  };

  it('báo lỗi từng ô; chỉ đòi người khi thêm và giao, Duyệt và giao', () => {
    const empty = { ...plan, title: ' ', content: EMPTY_RICH_TEXT_DOC, split: 'one' as const, workGroup: null, sourceIds: [], groupId: null, file: null, due: '', followerId: '', doerIds: [] };
    expect(taskCreateErrors(empty, false, NOW)).toEqual({ title: TASK_MESSAGES.titleRequired, content: TASK_MESSAGES.contentRequired, when: TASK_MESSAGES.dueRequired });
    expect(taskCreateErrors(empty, true, NOW)).toMatchObject({ followerId: TASK_MESSAGES.followerRequired, doerIds: TASK_MESSAGES.doersRequired });
    expect(taskPlanErrors(plan, true, NOW)).toEqual({});
    expect(taskPlanErrors({ ...plan, due: '10/12/2026' }, true, NOW)).toEqual({ when: TASK_MESSAGES.dateInvalid });
  });

  it('khung thời gian: kết thúc sau bắt đầu', () => {
    const span: TaskPlan = { ...plan, timeKind: 'span', start: '2026-12-10T08:00', end: '2026-12-10T11:30' };
    expect(taskPlanErrors(span, true, NOW)).toEqual({});
    expect(taskPlanErrors({ ...span, end: '2026-12-10T08:00' }, true, NOW)).toEqual({ when: TASK_MESSAGES.endBeforeStart });
    expect(taskPlanErrors({ ...span, start: '' }, true, NOW)).toEqual({ when: TASK_MESSAGES.startRequired });
  });

  it('lặp lại: ngày kết thúc sau ngày bắt đầu, giờ kết thúc sau giờ bắt đầu, có thứ, có ít nhất một lần lặp', () => {
    const weekly: TaskPlan = { ...plan, timeKind: 'span', start: '2026-12-07T08:00', end: '2026-12-15T11:30', repeat: { days: [0, 2] } };
    expect(taskPlanErrors(weekly, true, NOW)).toEqual({});
    expect(taskPlanErrors({ ...weekly, end: '2026-12-07T11:30' }, true, NOW)).toEqual({ when: TASK_MESSAGES.repeatEndDay });
    expect(taskPlanErrors({ ...weekly, end: '2026-12-15T07:00' }, true, NOW)).toEqual({ when: TASK_MESSAGES.repeatEndTime });
    expect(taskPlanErrors({ ...weekly, repeat: { days: [] } }, true, NOW)).toEqual({ when: TASK_MESSAGES.repeatNoDays });
    expect(taskPlanErrors({ ...weekly, end: '2026-12-08T11:30', repeat: { days: [5] } }, true, NOW)).toEqual({ when: TASK_MESSAGES.repeatNoOccurrence });
  });

  it('các lần lặp, hạn chót là lúc kết thúc buổi cuối', () => {
    const weekly = { start: '2026-12-07T08:00', end: '2026-12-15T11:30', repeat: { days: [0, 2] } };
    expect(taskOccurrences(weekly).map((session) => session.start)).toEqual(['2026-12-07T08:00', '2026-12-09T08:00', '2026-12-14T08:00']);
    expect(taskSpanDue(weekly)).toBe('2026-12-14T11:30');
    // Hằng tháng: ngày 31 (tháng không có thì bỏ) · Thứ Bảy đầu tiên · Thứ Năm cuối cùng; hằng năm 29/02 chỉ năm nhuận
    const starts = (start: string, end: string, repeat: TaskPlan['repeat']) => taskOccurrences({ start, end, repeat }).map((session) => session.start.slice(0, 10));
    expect(starts('2026-12-31T08:00', '2027-03-31T09:00', { month: 'date' })).toEqual(['2026-12-31', '2027-01-31', '2027-03-31']);
    expect(starts('2026-12-05T08:00', '2027-02-28T09:00', { month: 'nth' })).toEqual(['2026-12-05', '2027-01-02', '2027-02-06']);
    expect(starts('2026-12-31T08:00', '2027-02-28T09:00', { month: 'last' })).toEqual(['2026-12-31', '2027-01-28', '2027-02-25']);
    expect(starts('2028-02-29T08:00', '2033-01-01T09:00', { year: true })).toEqual(['2028-02-29', '2032-02-29']);
  });

  it('lựa chọn Vào của lặp hằng tháng theo ngày bắt đầu', () => {
    expect(monthByOptions('2026-12-05')).toEqual([['date', 'Ngày 5'], ['nth', 'Thứ Bảy đầu tiên']]);
    expect(monthByOptions('2026-12-31')).toEqual([['date', 'Ngày 31'], ['nth', 'Thứ Năm thứ 5'], ['last', 'Thứ Năm cuối cùng']]);
    expect(repeatText({ month: 'last' }, '2026-12-31')).toBe('Thứ Năm cuối cùng hằng tháng');
    expect(repeatText({ year: true }, '2026-12-05')).toBe('Ngày 05/12 hằng năm');
  });

  it('cho tự đăng kí: cần số người, hạn đăng kí sau bây giờ, trước lúc bắt đầu hoặc trước hạn chót; không đòi người', () => {
    const signup: TaskPlan = { ...plan, assignMode: 'signup', followerId: '', doerIds: [], need: 2, closeAt: '2026-12-09T17:00', timeKind: 'span', start: '2026-12-10T08:00', end: '2026-12-10T11:30' };
    expect(taskPlanErrors(signup, true, NOW)).toEqual({});
    const signupByDue: TaskPlan = { ...signup, timeKind: 'due', due: '2026-12-10T17:00' };
    expect(taskPlanErrors(signupByDue, true, NOW)).toEqual({});
    expect(taskPlanErrors({ ...signupByDue, closeAt: '2026-12-10T17:00' }, true, NOW)).toEqual({ closeAt: TASK_MESSAGES.closeAtAfterDue });
    // Hạn chót Cả ngày: hạn là hết ngày, hạn đăng kí trong ngày đó vẫn được
    expect(taskPlanErrors({ ...signupByDue, due: '2026-12-10T00:00', allDay: true, closeAt: '2026-12-10T12:00' }, true, NOW)).toEqual({});
    expect(taskPlanErrors({ ...signup, need: 0 }, true, NOW)).toEqual({ need: TASK_MESSAGES.needRange });
    expect(taskPlanErrors({ ...signup, closeAt: '2026-12-01T17:00' }, true, NOW)).toEqual({ closeAt: TASK_MESSAGES.closeAtPast });
    expect(taskPlanErrors({ ...signup, closeAt: '2026-12-10T09:00' }, true, NOW)).toEqual({ closeAt: TASK_MESSAGES.closeAtAfterStart });
  });

  it('khung Phân công: người thêm, người duyệt đổi được khi còn Chờ duyệt', () => {
    const proposed = { ...doing, status: 'proposed' as const, createdBy: { id: 'dung' } };
    expect(canEditTaskPlan(false, proposed, 'dung')).toBe(true);
    expect(canEditTaskPlan(true, proposed, 'em')).toBe(true);
    expect(canEditTaskPlan(false, proposed, 'em')).toBe(false);
    expect(canEditTaskPlan(true, doing, 'an')).toBe(false);
  });

  it('ghi khung thời gian như bản mẫu', () => {
    expect(formatTaskSpan({ start: '2026-12-10T08:00', end: '2026-12-10T11:30', allDay: false, repeat: null })).toBe('Thứ Năm 10/12/2026 · 08:00–11:30');
    expect(formatTaskSpan({ start: '2026-12-10T00:00', end: '2026-12-10T23:59', allDay: true, repeat: null })).toBe('Thứ Năm 10/12/2026 · Cả ngày');
    expect(formatTaskSpan({ start: '2026-12-10T08:00', end: '2026-12-11T17:00', allDay: false, repeat: null })).toBe('Thứ Năm 10/12/2026 08:00 → Thứ Sáu 11/12/2026 17:00');
    // Hạn chót: có giờ, Cả ngày (hết ngày 23:59)
    expect(formatTaskDue('2026-12-10T17:00', false)).toBe('17:00 · 10/12/2026');
    expect(formatTaskDue('2026-12-10T23:59', true)).toBe('Thứ Năm 10/12/2026 · Cả ngày');
    expect([taskDueOf('2026-12-10T08:00', true), taskDueOf('2026-12-10T08:00', false)]).toEqual(['2026-12-10T23:59', '2026-12-10T08:00']);
    expect(formatTaskSpan({ start: '2026-12-10T08:00', end: '2026-12-12T11:30', allDay: false, repeat: { days: [0, 1, 2, 3, 4, 5, 6] } })).toBe(
      'Hằng ngày 08:00–11:30, từ 10/12/2026 đến 12/12/2026',
    );
    expect(formatTaskSpan({ start: '2026-12-07T00:00', end: '2026-12-15T23:59', allDay: true, repeat: { days: [0, 2] } })).toBe('Thứ Hai, Thứ Tư hằng tuần, từ 07/12/2026 đến 15/12/2026');
  });
});

describe('danh sách việc', () => {
  it('chia nhóm theo trạng thái; mình đã báo xong phần mình thì ở Xong phần mình', () => {
    expect(taskListGroupOf(doing, 'binh', NOW)).toBe('active');
    expect(taskListGroupOf({ ...doing, due: '2026-12-01T17:00' }, 'binh', NOW)).toBe('late');
    expect(taskListGroupOf({ ...doing, status: 'proposed' }, 'binh', NOW)).toBe('pending');
    expect(taskListGroupOf({ ...doing, status: 'done' }, 'binh', NOW)).toBe('done');
    const binhFinished = { ...doing, doers: [{ ...doing.doers[0]!, finishedAt: NOW }, doing.doers[1]!] };
    expect(taskListGroupOf(binhFinished, 'binh', NOW)).toBe('mine');
    expect(taskListGroupOf(binhFinished, 'chi', NOW)).toBe('active');
  });

  it('ô đánh dấu: người làm báo xong, người theo dõi xác nhận khi mọi người đã xong', () => {
    expect(taskTickOf(doing, 'binh', false)).toMatchObject({ kind: 'finish', action: 'finish' });
    expect(taskTickOf(doing, 'an', false)).toMatchObject({ kind: 'half', tip: 'Còn 2/2 người chưa xong' });
    const allDone = { ...doing, doers: doing.doers.map((doer) => ({ ...doer, finishedAt: NOW })) };
    expect(taskTickOf(allDone, 'an', false)).toMatchObject({ kind: 'done', action: 'done' });
    expect(taskTickOf(allDone, 'binh', false)).toMatchObject({ kind: 'mine', mineDone: true });
    const onlyBinhLeft = { ...doing, follower: { id: 'binh' }, doers: [doing.doers[0]!, { ...doing.doers[1]!, finishedAt: NOW }] };
    expect(taskTickOf(onlyBinhLeft, 'binh', false)).toMatchObject({ kind: 'both', action: 'both' });
    expect(taskTickOf({ ...doing, status: 'proposed' }, 'em', true).tip).toBe('Vào trang để duyệt');
    expect(taskTickOf({ ...doing, status: 'done' }, 'em', false).kind).toBe('checked');
  });
});

describe('sửa, đổi người, xóa việc', () => {
  it('sửa: việc chưa xong; người duyệt, người thêm việc (không phải việc AI); người theo dõi như người thực hiện, không sửa', () => {
    expect(canEditTask(false, doing, 'an')).toBe(true);
    expect(canEditTask(false, { ...doing, createdBy: { id: 'dung' } }, 'an')).toBe(false);
    const followedByDung = { ...doing, follower: { id: 'dung' } };
    expect(canEditTask(false, followedByDung, 'an')).toBe(true);
    expect(canEditTask(true, doing, 'dung')).toBe(true);
    expect(canEditTask(false, doing, 'binh')).toBe(false);
    expect(canEditTask(false, { ...doing, ai: true }, 'an')).toBe(false);
    expect(canEditTask(true, { ...doing, status: 'done' }, 'an')).toBe(false);
  });

  it('đổi người: quyền Duyệt và giao việc, việc Đã giao / Đang làm', () => {
    expect(canReassignTask(true, doing)).toBe(true);
    expect(canReassignTask(true, { status: 'assigned' })).toBe(true);
    expect(canReassignTask(false, doing)).toBe(false);
    expect(canReassignTask(true, { status: 'proposed' })).toBe(false);
    expect(canReassignTask(true, { status: 'signup' })).toBe(false);
    expect(canReassignTask(true, { status: 'done' })).toBe(false);
  });

  it('xóa: người duyệt, hoặc người thêm việc (không phải việc AI)', () => {
    expect(canDeleteTask(false, doing, 'an')).toBe(true);
    expect(canDeleteTask(true, doing, 'dung')).toBe(true);
    expect(canDeleteTask(false, doing, 'binh')).toBe(false);
    expect(canDeleteTask(false, { ...doing, ai: true }, 'an')).toBe(false);
  });

  const person = (id: string) => ({ user: { id }, acceptedAt: null, finishedAt: null });

  it('đổi người: người còn giữ giữ mốc, người mới phải tiếp nhận → Đã giao', () => {
    const finished = { ...doing, doers: [{ ...doing.doers[0]!, finishedAt: '2026-12-05T08:00' }, doing.doers[1]!] };
    const result = reassignTaskPeople(finished, 'an', [person('binh'), person('dung')]);
    expect(result.followerAcceptedAt).toBe(finished.followerAcceptedAt);
    expect(result.doers).toEqual([
      { user: { id: 'binh' }, acceptedAt: '2026-12-01T09:00', finishedAt: '2026-12-05T08:00' },
      { user: { id: 'dung' }, acceptedAt: null, finishedAt: null },
    ]);
    expect(result.status).toBe('assigned');
  });

  it('đổi người theo dõi: người mới phải tiếp nhận lại', () => {
    const result = reassignTaskPeople(doing, 'dung', [person('binh'), person('chi')]);
    expect(result.followerAcceptedAt).toBeNull();
    expect(result.status).toBe('assigned');
  });

  it('bỏ người chưa tiếp nhận: còn lại đã tiếp nhận hết thì Đã giao → Đang làm; Đang làm giữ nguyên', () => {
    const assigned = { ...doing, status: 'assigned' as const, doers: [doing.doers[0]!, person('chi')] };
    expect(reassignTaskPeople(assigned, 'an', [person('binh')]).status).toBe('doing');
    expect(reassignTaskPeople(doing, 'an', [person('chi')]).status).toBe('doing');
  });

  it('hộp Sửa: kiểm tên, nội dung, thời gian; có ô Phân công thì phải đủ người', () => {
    const time = { timeKind: 'due' as const, due: '2026-12-20T17:00', start: '', end: '', allDay: false, repeat: null };
    const content: RichTextDoc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Làm' }] }] };
    expect(taskEditErrors({ ...time, title: 'Việc', content, workGroup: null, people: null, sourceIds: null, groupId: null, file: null })).toEqual({});
    expect(taskEditErrors({ ...time, title: ' ', content: EMPTY_RICH_TEXT_DOC, workGroup: null, sourceIds: null, groupId: null, file: null, due: '', people: { followerId: '', doerIds: [] } })).toEqual({
      title: TASK_MESSAGES.titleRequired,
      content: TASK_MESSAGES.contentRequired,
      when: TASK_MESSAGES.dueRequired,
      followerId: TASK_MESSAGES.followerRequired,
      doerIds: TASK_MESSAGES.doersRequired,
    });
  });
});

describe('báo cáo tiến độ', () => {
  it('mục hiện khi việc đã giao; ẩn khi Chờ duyệt, Đang mở đăng kí', () => {
    expect(showsTaskReports(doing)).toBe(true);
    expect(showsTaskReports({ status: 'assigned', regive: null })).toBe(true);
    expect(showsTaskReports({ status: 'done', regive: null })).toBe(true);
    expect(showsTaskReports({ status: 'proposed', regive: null })).toBe(false);
    expect(showsTaskReports({ status: 'signup', regive: null })).toBe(false);
  });

  it('người theo dõi, người thực hiện thêm được khi Đã giao / Đang làm', () => {
    expect(canReportTask(doing, 'an')).toBe(true);
    expect(canReportTask(doing, 'chi')).toBe(true);
    expect(canReportTask({ ...doing, status: 'assigned' }, 'binh')).toBe(true);
    expect(canReportTask(doing, 'dung')).toBe(false);
    expect(canReportTask({ ...doing, status: 'done' }, 'an')).toBe(false);
    expect(canReportTask({ ...doing, status: 'proposed' }, 'an')).toBe(false);
  });

  it('có nội dung, tệp đính kèm, hoặc cả hai; tệp như tệp gốc, không quá số tệp', () => {
    const content: RichTextDoc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Đã gọi 10 sinh viên' }] }] };
    const pdf = { name: 'danh-sach.pdf', size: 1000 };
    expect(taskReportErrors({ content }, [])).toEqual({});
    expect(taskReportErrors({ content: EMPTY_RICH_TEXT_DOC }, [pdf])).toEqual({});
    expect(taskReportErrors({ content: EMPTY_RICH_TEXT_DOC }, [])).toEqual({ content: TASK_REPORT_MESSAGES.required });
    expect(taskReportErrors({ content }, [{ name: 'a.exe', size: 1 }])).toEqual({ files: SOURCE_MESSAGES.fileType('a.exe') });
    expect(taskReportErrors({ content }, Array(TASK_REPORT_FILES_MAX + 1).fill(pdf))).toEqual({ files: TASK_REPORT_MESSAGES.tooManyFiles });
  });
});

describe('người rời nhóm: giao lại', () => {
  /** Việc về Chờ duyệt vì An (theo dõi) rời nhóm: Bình, Chi còn giữ mốc. */
  const regive: TaskRuleInput = { ...doing, status: 'proposed', follower: null, followerAcceptedAt: null, createdBy: { id: 'dung' }, regive: { gone: [{ user: { id: 'an' }, role: 'follow' }] } };

  it('ai thấy việc cũng thấy ở Cần giao lại', () => {
    expect(taskListGroupOf(regive, 'em', NOW)).toBe('regive');
    expect(taskListGroupOf(regive, 'binh', NOW)).toBe('regive');
  });

  it('người còn lại vẫn thấy việc; người được chọn trước ở việc Chờ duyệt thường thì chưa', () => {
    expect(isMyTask(accessWith(), regive, 'binh')).toBe(true);
    expect(isMyTask(accessWith(), { ...regive, regive: null }, 'binh')).toBe(false);
    expect(isMyTask(accessWith(), regive, 'em')).toBe(false);
  });

  it('đang chờ giao lại như Chờ duyệt thường: người thêm, người duyệt sửa, đổi phân công; người còn lại chỉ xem; mục Báo cáo tiến độ vẫn hiện, chưa gửi được', () => {
    expect(canEditTask(false, regive, 'dung')).toBe(true);
    expect(canEditTask(true, regive, 'em')).toBe(true);
    const followedByBinh = { ...regive, follower: { id: 'binh' } };
    expect(canEditTask(false, followedByBinh, 'binh')).toBe(false);
    expect(canEditTaskPlan(false, regive, 'dung')).toBe(true);
    expect(canEditTaskPlan(true, regive, 'em')).toBe(true);
    expect(canEditTaskPlan(false, regive, 'binh')).toBe(false);
    expect(showsTaskReports(regive)).toBe(true);
    expect(canReportTask(regive, 'binh')).toBe(false);
  });

  it('dòng Về Chờ duyệt ở Lịch sử có chấm màu Chờ duyệt', () => {
    expect(taskEventTone('sendBack', regive)).toBe('proposed');
  });

  it('tên người đã rời: người thực hiện trước, người theo dõi sau', () => {
    expect(
      taskGoneText([
        { user: { id: 'an', name: 'An' }, role: 'follow' },
        { user: { id: 'binh', name: 'Bình' }, role: 'do' },
      ]),
    ).toBe('Bình (thực hiện), An (theo dõi)');
  });
});

describe('đăng kí việc đang mở đăng kí', () => {
  const open: TaskRuleInput & { closeAt: string | null } = { ...doing, status: 'signup', follower: { id: 'an' }, doers: [], closeAt: '2026-12-08T17:00' };

  it('đăng kí, hủy đăng kí, Đã đọc: còn hạn đăng kí, theo tình trạng của mình', () => {
    expect([canRegisterTask(open, NOW), canUnregisterTask(open, NOW), canMarkTaskRead(open, NOW)]).toEqual([true, false, true]);
    const read = { ...open, mySignup: 'read' as const };
    expect([canRegisterTask(read, NOW), canUnregisterTask(read, NOW), canMarkTaskRead(read, NOW)]).toEqual([true, false, false]);
    const registered = { ...open, mySignup: 'registered' as const };
    expect([canRegisterTask(registered, NOW), canUnregisterTask(registered, NOW), canMarkTaskRead(registered, NOW)]).toEqual([false, true, false]);
    // hết hạn đăng kí, đã chốt người: không gì cả
    expect(canRegisterTask({ ...open, closeAt: '2026-12-07T09:59' }, NOW)).toBe(false);
    expect(canUnregisterTask({ ...registered, status: 'assigned' }, NOW)).toBe(false);
  });

  it('Việc của tôi, nhóm ở danh sách, ô tích', () => {
    expect(isMyTask(accessWith(), open, 'em')).toBe(true);
    expect(isMyTask(accessWith(), { ...open, mySignup: 'read' }, 'em')).toBe(true);
    expect(taskListGroupOf(open, 'em', NOW)).toBe('signup');
    expect(taskListGroupOf({ ...open, mySignup: 'registered' }, 'em', NOW)).toBe('registered');
    expect(taskListGroupOf({ ...open, mySignup: 'read' }, 'em', NOW)).toBe('read');
    expect(taskTickOf({ ...open, mySignup: 'registered' }, 'em', false)).toMatchObject({ kind: 'mine', ticked: true });
    expect(taskTickOf({ ...open, mySignup: 'read' }, 'em', false)).toMatchObject({ kind: 'go', tip: 'Bạn đã đọc · vào trang để đăng kí' });
  });
});
