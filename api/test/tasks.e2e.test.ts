/* Test nhóm API tasks (docs 04): ai thấy việc nào, Việc của tôi, trang việc, thêm việc, khung Phân công của việc Chờ duyệt, tiếp nhận, báo xong, xác nhận hoàn thành,
   sửa, đổi người, xóa, người rời nhóm (giao lại), đăng kí / hủy đăng kí / Đã đọc. Cần database đã migrate và seed (nhóm mẫu, việc mẫu 1–26, 40–54, 900–922).
   Việc mẫu chỉ đọc; thêm việc thử trên nhóm do tài khoản test tạo (xóa khi xong, việc xóa theo nhóm). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  TaskArrangeResponseSchema,
  ArrangeTasksResponseSchema,
  teamTaskArrangePath,
  TASK_MESSAGES,
  TaskAssigneesResponseSchema,
  acceptTaskPath,
  completeTaskPath,
  finishTaskPath,
  TaskDetailSchema,
  SEED_TASKS,
  approveTaskPath,
  CreateTaskResponseSchema,
  ENDPOINTS,
  LIST_PAGE_SIZE_MAX,
  SCROLL_PAGE_SIZE,
  TASK_LIST_GROUPS,
  TASK_LIST_GROUP_PARAM,
  TASK_LOAD_STATUSES,
  TASK_STATUSES,
  TASK_AI_CREATOR,
  TaskStatsResponseSchema,
  TaskCalendarResponseSchema,
  addDays,
  calendarItemsIn,
  teamTaskCalendarPath,
  weekStart,
  normalizeText,
  taskStatusOf,
  teamTaskStatsPath,
  TaskGroupCountsResponseSchema,
  TaskPageResponseSchema,
  TeamSchema,
  listQueryParams,
  membershipPath,
  taskListGroupOf,
  teamTaskCountsPath,
  vietnamNow,
  plainTextToRichText,
  taskAssigneesPath,
  taskPath,
  taskPeoplePath,
  taskPlanPath,
  taskReadPath,
  taskRegistrationPath,
  taskReportsPath,
  teamTasksPath,
  fileContentPath,
  SOURCE_MESSAGES,
  TASK_REPORT_FILES_MAX,
  TASK_REPORT_FORM_PARTS,
  TASK_REPORT_MESSAGES,
  type CreateTaskRequest,
  type EditTaskRequest,
  type ListQuery,
  type TaskListGroup,
  type TaskPlan,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { sendForm } from './send-form';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-cong-viec-';

/** Phân công: giao cho người, chưa chọn ai, hạn chót cuối năm sau (luôn sau ngày chạy test). */
const assignPlan = (changes: Partial<TaskPlan> = {}): TaskPlan => ({
  assignMode: 'assign',
  followerId: '',
  doerIds: [],
  need: null,
  closeAt: '',
  timeKind: 'due',
  due: '2099-12-31T17:00',
  start: '',
  end: '',
  allDay: false,
  repeat: null,
  ...changes,
});

/** Phân công cho tự đăng kí: 2 người, khung thời gian một buổi, hạn đăng kí trước đó một ngày. */
const signupPlan = (changes: Partial<TaskPlan> = {}): TaskPlan =>
  assignPlan({ assignMode: 'signup', need: 2, closeAt: '2099-12-09T17:00', timeKind: 'span', start: '2099-12-10T08:00', end: '2099-12-10T11:30', ...changes });

/** Form Thêm việc đủ các ô. */
const filledTask = (changes: Partial<CreateTaskRequest> = {}): CreateTaskRequest => ({
  title: 'Việc thử',
  content: plainTextToRichText('Nội dung thử'),
  workGroup: null,
  ...assignPlan(),
  split: 'one',
  sourceIds: [],
  groupId: null,
  file: null,
  ...changes,
});

/**
 * Việc đầu tiên trong các việc vừa thêm (POST thêm việc).
 * @param body  body trả về
 * @returns     việc, đúng TaskSummarySchema
 */
const createdTask = (body: unknown) => CreateTaskResponseSchema.parse(body).tasks[0]!;

describe('tasks', () => {
  let app: INestApplication;

  /**
   * Gọi một API dưới /api.
   * @returns  request Supertest đã gắn cookie
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put' | 'delete', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Một trang danh sách việc.
   * @returns  trang, đúng TaskPageResponseSchema
   */
  const listPage = async (cookie: string, path: string, listQuery: Partial<ListQuery> = {}, group?: TaskListGroup) => {
    const params = listQueryParams({ page: 1, pageSize: SCROLL_PAGE_SIZE, search: '', sort: [], filters: { join: 'and', children: [] }, ...listQuery });
    if (group) params[TASK_LIST_GROUP_PARAM] = group;
    return TaskPageResponseSchema.parse((await call(cookie, 'get', `${path}?${new URLSearchParams(params)}`).expect(200)).body);
  };

  /**
   * Id các việc mẫu một người thấy ở một đường dẫn danh sách (bỏ qua việc thêm tay khi bấm thử).
   * @returns  id, xếp tăng dần
   */
  const listIds = async (userId: string, path: string) => {
    const { tasks } = await listPage(await loginAs(app, userId), path, { pageSize: LIST_PAGE_SIZE_MAX });
    const seedIds = new Set(SEED_TASKS.map((task) => task.id));
    return tasks.map((task) => task.id).filter((id) => seedIds.has(id)).sort((a, b) => a - b);
  };

  /**
   * Gửi POST tiếp nhận.
   * @returns  request Supertest
   */
  const accept = (cookie: string, taskId: number, role: string) => call(cookie, 'post', acceptTaskPath(taskId)).send({ role });

  /**
   * Gửi POST báo cáo tiến độ (multipart): nội dung, tệp đính kèm.
   * @param files  tệp đính kèm [tên, nội dung]
   * @returns      request Supertest
   */
  const sendReport = (cookie: string, taskId: number, text: string, files: readonly (readonly [string, string])[] = []) =>
    sendForm(
      call(cookie, 'post', taskReportsPath(taskId)),
      TASK_REPORT_FORM_PARTS.report,
      { content: plainTextToRichText(text) },
      files.map(([name, body]) => [TASK_REPORT_FORM_PARTS.files, name, body] as const),
    );

  /**
   * Nhóm mới: chủ nhóm theo dõi (tự tiếp nhận lúc giao), hai thành viên thực hiện.
   * @returns  nhóm, ba người, hàm giao một việc mới cho họ (Đã giao)
   */
  const teamWithTwoDoers = async () => {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const first = await createTestUser(app, TEST_EMAIL_PREFIX);
    const second = await createTestUser(app, TEST_EMAIL_PREFIX);
    const team = TeamSchema.parse(
      (
        await call(owner.cookie, 'post', '/teams')
          .send({ name: 'Nhóm thử việc', tag: `T${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false })
          .expect(201)
      ).body,
    );
    await call(first.cookie, 'post', `/teams/${team.id}/join`).expect(200);
    await call(second.cookie, 'post', `/teams/${team.id}/join`).expect(200);
    const giveTask = async () =>
      createdTask((await call(owner.cookie, 'post', teamTasksPath(team.id)).send(filledTask({ followerId: owner.userId, doerIds: [first.userId, second.userId] })).expect(201)).body);
    return { team, owner, first, second, giveTask };
  };

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('thẻ Phân công: Xem mọi việc thấy hết; người duyệt thấy thêm việc Chờ duyệt; người thường chỉ thấy việc mình làm, theo dõi', async () => {
    // Việc đang mở đăng kí (26, 50–54, 913–921): cả nhóm thấy
    const signupIds = [26, 50, 51, 52, 53, 54, 913, 914, 915, 916, 917, 918, 919, 920, 921];
    // Việc trên lịch (40–49, 900–912, 922): u3 theo dõi / thực hiện / duyệt được (Chờ duyệt 910–912), u4 thực hiện / đã thêm (910–912)
    const ascending = (ids: number[]) => [...ids].sort((first, second) => first - second);
    const calendarIds = [40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 900, 901, 902, 903, 904, 905, 906, 907, 908, 909, 910, 911, 912, 922];
    const u3CalendarIds = [40, 41, 43, 44, 46, 47, 48, 49, 901, 903, 904, 905, 906, 908, 910, 911, 912, 922];
    expect(await listIds('u2', teamTasksPath('t1'))).toEqual(ascending([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 19, 20, 21, 22, 23, 24, 25, ...signupIds, ...calendarIds]));
    expect(await listIds('u3', teamTasksPath('t1'))).toEqual(ascending([1, 2, 3, 4, 5, 9, 10, 11, 13, 14, 15, 19, 20, 21, 22, 23, 24, 25, ...signupIds, ...u3CalendarIds]));
    // Việc 20 đang chờ giao lại: người thực hiện còn lại vẫn thấy
    expect(await listIds('u4', teamTasksPath('t1'))).toEqual(ascending([4, 5, 7, 8, 12, 20, 21, 22, 25, ...signupIds, 40, 42, 44, 47, 906, 910, 911, 912, 922]));
    // Người được chọn trước ở việc Chờ duyệt chưa thấy việc
    expect(await listIds('u5', teamTasksPath('t1'))).not.toContain(21);
    await call(await loginAs(app, 'u4'), 'get', teamTasksPath('t2')).expect(404);
  });

  it('Việc của tôi gom mọi nhóm; danh sách xếp việc mới tạo lên trên', async () => {
    // Việc đang mở đăng kí: mọi việc ở nhóm mình (kể cả chưa đăng kí, chưa đọc: 52, 53, 54, 915, 921); việc trên lịch mình theo dõi, thực hiện, duyệt được
    expect(await listIds('u3', '/tasks/mine')).toEqual([
      1, 2, 3, 4, 5, 9, 10, 11, 13, 14, 15, 17, 19, 20, 21, 22, 23, 24, 25, 26, 40, 41, 43, 44, 46, 47, 48, 49, 50, 51, 52, 53, 54, 901, 903, 904, 905, 906, 908, 910, 911, 912, 913, 914,
      915, 916, 917, 918, 919, 920, 921, 922,
    ]);
    expect(await listIds('u4', '/tasks/mine')).toEqual(expect.arrayContaining([50, 52, 53, 54, 913, 915, 916, 917]));
    const { tasks } = await listPage(await loginAs(app, 'u3'), '/tasks/mine', { pageSize: LIST_PAGE_SIZE_MAX });
    const createdTimes = tasks.map((task) => task.createdAt);
    expect(createdTimes).toEqual([...createdTimes].sort().reverse());
  });

  it('nhóm của danh sách: database chia, đếm đúng như taskListGroupOf; mỗi nhóm tải từng trang', async () => {
    for (const [userId, listPath, countsPath] of [
      ['u2', teamTasksPath('t1'), teamTaskCountsPath('t1')],
      ['u4', teamTasksPath('t1'), teamTaskCountsPath('t1')],
      ['u3', ENDPOINTS.tasks.myTasks, ENDPOINTS.tasks.myTaskCounts],
    ] as const) {
      const cookie = await loginAs(app, userId);
      const { counts } = TaskGroupCountsResponseSchema.parse((await call(cookie, 'get', countsPath).expect(200)).body);
      const allIds: number[] = [];
      for (const group of TASK_LIST_GROUPS) {
        const { tasks, total } = await listPage(cookie, listPath, { pageSize: LIST_PAGE_SIZE_MAX }, group);
        expect([group, total, tasks.length]).toEqual([group, counts[group], counts[group]]);
        expect(tasks.filter((task) => taskListGroupOf(task, userId, vietnamNow()) !== group)).toEqual([]);
        allIds.push(...tasks.map((task) => task.id));
      }
      // Các nhóm cộng lại đúng bằng cả danh sách
      expect(allIds.sort((a, b) => a - b)).toEqual((await listPage(cookie, listPath, { pageSize: LIST_PAGE_SIZE_MAX })).tasks.map((task) => task.id).sort((a, b) => a - b));
    }

    // Trang 2 tiếp đúng sau trang 1; hỏi quá trang cuối thì trả trang cuối
    const cookie = await loginAs(app, 'u2');
    const whole = await listPage(cookie, teamTasksPath('t1'), { pageSize: LIST_PAGE_SIZE_MAX });
    const second = await listPage(cookie, teamTasksPath('t1'), { page: 2, pageSize: 3 });
    expect(second.tasks.map((task) => task.id)).toEqual(whole.tasks.slice(3, 6).map((task) => task.id));
    expect((await listPage(cookie, teamTasksPath('t1'), { page: 999, pageSize: 3 })).page).toBe(Math.ceil(whole.total / 3));
    await call(cookie, 'get', `${teamTasksPath('t1')}?sort=khongco:asc`).expect(422);
  });

  it('bảng việc: tìm trong tên, nội dung, người; lọc theo trạng thái hiện, người thực hiện; sắp xếp theo Thời hạn, ô trống cuối', async () => {
    const cookie = await loginAs(app, 'u2');
    const path = teamTasksPath('t1');
    const all = (await listPage(cookie, path, { pageSize: LIST_PAGE_SIZE_MAX })).tasks;
    const rule = (fieldKey: string, value: string) => ({ join: 'and' as const, children: [{ fieldKey, operator: 'equals' as const, value, from: '', to: '' }] });

    // Tìm theo tên (không dấu, không phân biệt hoa thường) và theo người thực hiện
    const word = all[0]!.title.split(' ')[0]!;
    const byTitle = await listPage(cookie, path, { pageSize: LIST_PAGE_SIZE_MAX, search: normalizeText(word).toUpperCase() });
    expect(byTitle.tasks.map((task) => task.id)).toContain(all[0]!.id);
    const doer = all.find((task) => task.doers.length)!.doers[0]!.user;
    const byDoerName = await listPage(cookie, path, { pageSize: LIST_PAGE_SIZE_MAX, search: doer.name });
    expect(byDoerName.tasks.length).toBeGreaterThan(0);

    // Tìm theo người đăng kí (việc đang mở đăng kí): người đó không theo dõi, không thực hiện việc
    const signupTask = all.find((task) => task.status === 'signup' && task.signupCount > 0)!;
    const { signupPeople, follower } = TaskDetailSchema.parse((await call(cookie, 'get', taskPath(signupTask.id)).expect(200)).body);
    const registrant = signupPeople!.registrations.find((entry) => entry.user.id !== follower?.id)!.user;
    const byRegistrant = await listPage(cookie, path, { pageSize: LIST_PAGE_SIZE_MAX, search: registrant.name });
    expect(byRegistrant.tasks.map((task) => task.id)).toContain(signupTask.id);

    // Lọc trạng thái hiện: đúng như taskStatusOf
    const now = vietnamNow();
    for (const status of TASK_STATUSES) {
      const { tasks } = await listPage(cookie, path, { pageSize: LIST_PAGE_SIZE_MAX, filters: rule('status', status) });
      expect([status, tasks.map((task) => task.id).sort()]).toEqual([status, all.filter((task) => taskStatusOf(task, now) === status).map((task) => task.id).sort()]);
    }

    // Lọc người thực hiện, người liên quan
    const doing = (await listPage(cookie, path, { pageSize: LIST_PAGE_SIZE_MAX, filters: rule('doer', doer.id) })).tasks;
    expect(doing.map((task) => task.id).sort()).toEqual(all.filter((task) => task.doers.some((one) => one.user.id === doer.id)).map((task) => task.id).sort());
    const related = (await listPage(cookie, path, { pageSize: LIST_PAGE_SIZE_MAX, filters: rule('person', doer.id) })).tasks;
    expect(related.map((task) => task.id).sort()).toEqual(
      all.filter((task) => task.follower?.id === doer.id || task.doers.some((one) => one.user.id === doer.id)).map((task) => task.id).sort(),
    );

    // Sắp xếp Thời hạn tăng dần: việc không có hạn xuống cuối
    const dues = (await listPage(cookie, path, { pageSize: LIST_PAGE_SIZE_MAX, sort: [{ id: 'due', desc: false }] })).tasks.map((task) => task.due);
    const withDue = dues.filter((due) => due !== null);
    expect(withDue).toEqual([...withDue].sort());
    expect(dues.slice(withDue.length).every((due) => due === null)).toBe(true);

    // Lựa chọn lọc người: thành viên nhóm; nhóm của danh sách sai thì 422
    const { filterOptions } = TaskGroupCountsResponseSchema.parse((await call(cookie, 'get', teamTaskCountsPath('t1')).expect(200)).body);
    expect(filterOptions.follower?.map((option) => option.value)).toContain(doer.id);
    expect(filterOptions.createdBy?.[0]).toEqual({ value: TASK_AI_CREATOR, label: 'AI' });
    await call(cookie, 'get', `${path}?${TASK_LIST_GROUP_PARAM}=khongco`).expect(422);
  });

  it('cách xem Lịch: việc thấy được, khớp tìm, có ô trên lịch trong khoảng ngày; khoảng ngày sai thì 422', async () => {
    const from = weekStart(vietnamNow().slice(0, 10));
    const range = { from, to: addDays(from, 7) };
    const calendarIds = async (userId: string, path: string, params: Record<string, string> = {}) => {
      const { tasks } = TaskCalendarResponseSchema.parse((await call(await loginAs(app, userId), 'get', `${path}?${new URLSearchParams({ ...range, ...params })}`).expect(200)).body);
      // máy chủ nới khoảng ngày, mọi việc trả về đều ở gần khoảng; trình duyệt lọc đúng bằng calendarItemsIn
      return new Set(calendarItemsIn(tasks, range.from, range.to).map((item) => item.task.id));
    };

    // Tuần seed: ca trực Thứ Hai (40), họp (43), coi thi (44), kiểm kê (901), họp giao ban lặp (906); đi công tác tuần sau (46) không có
    const week = await calendarIds('u2', teamTaskCalendarPath('t1'));
    for (const id of [40, 43, 44, 901, 906]) expect(week).toContain(id);
    expect(week).not.toContain(46);
    expect([...(await calendarIds('u2', teamTaskCalendarPath('t1'), { search: 'Coi thi kết thúc' }))]).toEqual([44]);

    // Việc của tôi: việc mình làm (u4 trực Thứ Hai, dự giao ban), không có họp không dự
    const mine = await calendarIds('u4', ENDPOINTS.tasks.myTaskCalendar);
    expect(mine).toContain(40);
    expect(mine).toContain(906);
    expect(mine).not.toContain(43);

    const cookie = await loginAs(app, 'u2');
    await call(cookie, 'get', `${teamTaskCalendarPath('t1')}?from=${range.to}&to=${range.from}`).expect(422);
    await call(cookie, 'get', teamTaskCalendarPath('t1')).expect(422);
  });

  it('thống kê: Theo trạng thái đếm mọi việc thấy được; Theo nhóm đếm việc đang mở đăng kí, việc chưa xong mình làm, theo dõi', async () => {
    const now = vietnamNow();
    for (const [userId, listPath, statsPath] of [
      ['u2', teamTasksPath('t1'), teamTaskStatsPath('t1')],
      ['u4', teamTasksPath('t1'), teamTaskStatsPath('t1')],
      ['u3', ENDPOINTS.tasks.myTasks, ENDPOINTS.tasks.myTaskStats],
    ] as const) {
      const cookie = await loginAs(app, userId);
      const stats = TaskStatsResponseSchema.parse((await call(cookie, 'get', statsPath).expect(200)).body);
      const all = (await listPage(cookie, listPath, { pageSize: LIST_PAGE_SIZE_MAX })).tasks;
      for (const status of TASK_STATUSES) expect([status, stats.statuses[status]]).toEqual([status, all.filter((task) => taskStatusOf(task, now) === status).length]);
    }

    // Người thường (u4) ở Phân công không thấy Chờ duyệt; Theo nhóm chỉ có ở Việc của tôi
    const plain = TaskStatsResponseSchema.parse((await call(await loginAs(app, 'u4'), 'get', teamTaskStatsPath('t1')).expect(200)).body);
    expect([plain.showsProposed, plain.teams]).toEqual([false, []]);

    // Theo nhóm: mỗi nhóm mình ở một thẻ, đếm đúng việc đang mở đăng kí, việc chưa xong đã giao mình làm / theo dõi
    const cookie = await loginAs(app, 'u3');
    const mine = TaskStatsResponseSchema.parse((await call(cookie, 'get', ENDPOINTS.tasks.myTaskStats).expect(200)).body);
    const myTasks = (await listPage(cookie, ENDPOINTS.tasks.myTasks, { pageSize: LIST_PAGE_SIZE_MAX })).tasks;
    for (const load of mine.teams) {
      const open = myTasks.filter(
        (task) =>
          task.team.id === load.team.id &&
          (task.status === 'signup' || (['assigned', 'doing'].includes(task.status) && (task.follower?.id === 'u3' || task.doers.some((doer) => doer.user.id === 'u3')))),
      );
      for (const status of TASK_LOAD_STATUSES) expect([load.team.name, status, load.counts[status]]).toEqual([load.team.name, status, open.filter((task) => taskStatusOf(task, now) === status).length]);
    }
    const totals = mine.teams.map((load) => TASK_LOAD_STATUSES.reduce((sum, status) => sum + load.counts[status], 0));
    expect(totals).toEqual([...totals].sort((a, b) => b - a));
  });

  it('trang việc: thấy được thì có nội dung, người làm; không thấy được thì 404', async () => {
    const cookie = await loginAs(app, 'u4');
    const task = TaskDetailSchema.parse((await call(cookie, 'get', taskPath(5)).expect(200)).body);
    expect(task.follower?.name).toBe('Nguyễn Văn Khoa');
    expect(task.doers.map((doer) => [doer.user.id, !!doer.acceptedAt, !!doer.finishedAt])).toEqual([
      ['u5', true, false],
      ['u4', true, true],
    ]);
    expect(task.approvedBy?.id).toBe('u3');
    await call(cookie, 'get', taskPath(1)).expect(404);
    await call(cookie, 'get', taskPath(16)).expect(404);
    await call(cookie, 'get', '/tasks/abc').expect(404);
  });

  it('người chọn được khi thêm việc, duyệt, đổi người: mọi thành viên theo thứ tự vào nhóm; cần quyền Thêm việc hoặc Duyệt và giao việc', async () => {
    const people = TaskAssigneesResponseSchema.parse((await call(await loginAs(app, 'u1'), 'get', taskAssigneesPath('t2')).expect(200)).body).people;
    expect(people.map((person) => person.id)).toEqual(['u1', 'u3', 'u7', 'u8']);
    await call(await loginAs(app, 'u3'), 'get', taskAssigneesPath('t2')).expect(403);
  });

  it('thêm việc: chỉ Thêm việc thì Chờ duyệt; có Duyệt và giao thì giao ngay, người thêm tự nhận phần mình', async () => {
    // Nhóm mới: chủ nhóm đủ quyền, người vào là Thành viên (chỉ Thêm việc)
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const joiner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const team = TeamSchema.parse(
      (
        await call(owner.cookie, 'post', '/teams')
          .send({ name: 'Nhóm việc', tag: `V${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false })
          .expect(201)
      ).body,
    );
    await call(joiner.cookie, 'post', `/teams/${team.id}/join`).expect(200);

    // Thành viên thêm: Chờ duyệt; chọn trước người được (chưa ai tiếp nhận, kể cả chính mình), không chọn cũng được
    await call(joiner.cookie, 'get', taskAssigneesPath(team.id)).expect(200);
    const proposed = createdTask((await call(joiner.cookie, 'post', teamTasksPath(team.id)).send(filledTask({ followerId: owner.userId, doerIds: [joiner.userId] })).expect(201)).body);
    expect([proposed.status, proposed.follower?.id, proposed.followerAcceptedAt, proposed.doers.map((doer) => [doer.user.id, doer.acceptedAt])]).toEqual([
      'proposed',
      owner.userId,
      null,
      [[joiner.userId, null]],
    ]);
    const bare = createdTask((await call(joiner.cookie, 'post', teamTasksPath(team.id)).send(filledTask()).expect(201)).body);
    expect([bare.status, bare.follower, bare.doers]).toEqual(['proposed', null, []]);
    await call(joiner.cookie, 'post', teamTasksPath(team.id)).send(filledTask({ doerIds: ['u4'] })).expect(422);

    // Chủ nhóm giao cho người khác: Đã giao; giao cho chính mình: Đang làm
    const assigned = createdTask((await call(owner.cookie, 'post', teamTasksPath(team.id)).send(filledTask({ followerId: owner.userId, doerIds: [joiner.userId] })).expect(201)).body);
    expect([assigned.status, !!assigned.followerAcceptedAt, assigned.doers[0]?.acceptedAt]).toEqual(['assigned', true, null]);
    const doing = createdTask((await call(owner.cookie, 'post', teamTasksPath(team.id)).send(filledTask({ followerId: owner.userId, doerIds: [owner.userId] })).expect(201)).body);
    expect(doing.status).toBe('doing');

    // Thiếu ô, người không ở nhóm
    const missing = await call(owner.cookie, 'post', teamTasksPath(team.id)).send(filledTask({ title: ' ' })).expect(422);
    expect(missing.body.message).toBe(TASK_MESSAGES.titleRequired);
    const outsider = await call(owner.cookie, 'post', teamTasksPath(team.id)).send(filledTask({ followerId: owner.userId, doerIds: ['u4'] })).expect(422);
    expect(outsider.body.message).toBe(TASK_MESSAGES.personNotMember);

    // Chủ nhóm cho tự đăng kí: mở đăng kí ngay, không có người thực hiện, hạn chót là lúc kết thúc
    const signup = createdTask((await call(owner.cookie, 'post', teamTasksPath(team.id)).send(filledTask(signupPlan({ doerIds: [joiner.userId] }))).expect(201)).body);
    expect([signup.status, signup.need, signup.doers, signup.due, signup.start]).toEqual(['signup', 2, [], '2099-12-10T11:30', '2099-12-10T08:00']);

    // Cho tự đăng kí theo hạn chót: hạn đăng kí phải trước hạn chót
    const byDue = signupPlan({ timeKind: 'due', due: '2099-12-10T17:00', start: '', end: '' });
    const signupByDue = createdTask((await call(owner.cookie, 'post', teamTasksPath(team.id)).send(filledTask(byDue)).expect(201)).body);
    expect([signupByDue.status, signupByDue.due, signupByDue.start]).toEqual(['signup', '2099-12-10T17:00', null]);
    const lateClose = await call(owner.cookie, 'post', teamTasksPath(team.id)).send(filledTask({ ...byDue, closeAt: '2099-12-10T17:00' })).expect(422);
    expect(lateClose.body.message).toBe(TASK_MESSAGES.closeAtAfterDue);

    // Hạn chót Cả ngày: máy chủ lấy hết ngày (23:59), không cần giờ
    const allDayDue = createdTask((await call(joiner.cookie, 'post', teamTasksPath(team.id)).send(filledTask({ due: '2099-12-10T08:00', allDay: true })).expect(201)).body);
    expect([allDayDue.due, allDayDue.allDay, allDayDue.start]).toEqual(['2099-12-10T23:59', true, null]);
  });

  it('lặp lại: một việc cho cả đợt (hạn chót là lúc kết thúc buổi cuối) hoặc mỗi buổi một việc', async () => {
    const me = await createTestUser(app, TEST_EMAIL_PREFIX);
    // Thứ Hai, Thứ Tư hằng tuần, 08:00–11:30, từ Thứ Hai 07/12/2099 đến Thứ Ba 15/12/2099: buổi 07, 09, 14
    const weekly = assignPlan({ timeKind: 'span', start: '2099-12-07T08:00', end: '2099-12-15T11:30', repeat: { days: [2, 0] } });
    const one = createdTask((await call(me.cookie, 'post', '/tasks/personal').send(filledTask(weekly)).expect(201)).body);
    expect([one.repeat, one.start, one.end, one.due]).toEqual([{ days: [0, 2] }, '2099-12-07T08:00', '2099-12-15T11:30', '2099-12-14T11:30']);

    const each = CreateTaskResponseSchema.parse((await call(me.cookie, 'post', '/tasks/personal').send(filledTask({ ...weekly, split: 'each' })).expect(201)).body).tasks;
    expect(each.map((task) => [task.start, task.end, task.due, task.repeat])).toEqual([
      ['2099-12-07T08:00', '2099-12-07T11:30', '2099-12-07T11:30', null],
      ['2099-12-09T08:00', '2099-12-09T11:30', '2099-12-09T11:30', null],
      ['2099-12-14T08:00', '2099-12-14T11:30', '2099-12-14T11:30', null],
    ]);

    // Lặp mà ngày kết thúc không sau ngày bắt đầu
    const sameDay = await call(me.cookie, 'post', '/tasks/personal').send(filledTask({ ...weekly, end: '2099-12-07T11:30' })).expect(422);
    expect(sameDay.body.message).toBe(TASK_MESSAGES.repeatEndDay);
  });

  it('khung Phân công của việc Chờ duyệt: người thêm, người duyệt đổi được; Duyệt và giao mới giao / mở đăng kí', async () => {
    // Nhóm mới: chủ nhóm duyệt được; hai thành viên chỉ Thêm việc
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const creator = await createTestUser(app, TEST_EMAIL_PREFIX);
    const other = await createTestUser(app, TEST_EMAIL_PREFIX);
    const team = TeamSchema.parse(
      (
        await call(owner.cookie, 'post', '/teams')
          .send({ name: 'Nhóm duyệt', tag: `D${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false })
          .expect(201)
      ).body,
    );
    await call(creator.cookie, 'post', `/teams/${team.id}/join`).expect(200);
    await call(other.cookie, 'post', `/teams/${team.id}/join`).expect(200);
    const added = createdTask((await call(creator.cookie, 'post', teamTasksPath(team.id)).send(filledTask()).expect(201)).body);

    // Người thêm đổi sang cho tự đăng kí, rồi lại giao cho người; người khác không đổi được; chưa đủ người vẫn lưu được
    const asSignup = TaskDetailSchema.parse((await call(creator.cookie, 'put', taskPlanPath(added.id)).send(signupPlan()).expect(200)).body);
    expect([asSignup.status, asSignup.need, asSignup.start]).toEqual(['proposed', 2, '2099-12-10T08:00']);
    await call(creator.cookie, 'put', taskPlanPath(added.id)).send(assignPlan({ doerIds: [other.userId] })).expect(200);
    const forbidden = await call(other.cookie, 'put', taskPlanPath(added.id)).send(assignPlan()).expect(404);
    expect(forbidden.body.message).toBe(TASK_MESSAGES[404]);
    await call(creator.cookie, 'post', approveTaskPath(added.id)).send(assignPlan()).expect(403);

    // Duyệt và giao: phải đủ người; xong thì Đã giao, chưa ai tiếp nhận; duyệt rồi thì không đổi phân công được nữa
    const missing = await call(owner.cookie, 'post', approveTaskPath(added.id)).send(assignPlan({ followerId: owner.userId })).expect(422);
    expect(missing.body.message).toBe(TASK_MESSAGES.doersRequired);
    const approved = TaskDetailSchema.parse(
      (await call(owner.cookie, 'post', approveTaskPath(added.id)).send(assignPlan({ followerId: owner.userId, doerIds: [creator.userId, other.userId] })).expect(200)).body,
    );
    expect([approved.status, approved.approvedBy?.id, approved.followerAcceptedAt, approved.doers.map((doer) => doer.acceptedAt)]).toEqual(['assigned', owner.userId, null, [null, null]]);
    expect((await call(creator.cookie, 'put', taskPlanPath(added.id)).send(assignPlan()).expect(409)).body.message).toBe(TASK_MESSAGES.notProposed);

    // Duyệt việc chọn tự đăng kí: Đang mở đăng kí
    const second = createdTask((await call(creator.cookie, 'post', teamTasksPath(team.id)).send(filledTask(signupPlan())).expect(201)).body);
    expect(second.status).toBe('proposed');
    const opened = TaskDetailSchema.parse((await call(owner.cookie, 'post', approveTaskPath(second.id)).send(signupPlan()).expect(200)).body);
    expect([opened.status, opened.assignedAt]).toEqual(['signup', null]);

    // Lịch sử: thêm việc, mỗi lần lưu, duyệt; ai làm; cũ nhất trước
    const history = (task: { history: { kind: string; by: { id: string } | null }[] }) => task.history.map((event) => [event.kind, event.by?.id]);
    expect(history(approved)).toEqual([
      ['propose', creator.userId],
      ['savePlan', creator.userId],
      ['savePlan', creator.userId],
      ['approveAssign', owner.userId],
    ]);
    expect(history(opened)).toEqual([
      ['propose', creator.userId],
      ['approveSignup', owner.userId],
    ]);
  });

  it('tiếp nhận: mỗi người tiếp nhận phần của mình một lần; đủ người thì Đang làm, kể cả khi tiếp nhận cùng lúc', async () => {
    const { owner, first, second, giveTask } = await teamWithTwoDoers();

    // Một người tiếp nhận: còn Đã giao; không tiếp nhận lại được, không tiếp nhận phần không phải của mình
    const task = await giveTask();
    const once = TaskDetailSchema.parse((await accept(first.cookie, task.id, 'do').expect(200)).body);
    expect([once.status, once.doers.map((doer) => !!doer.acceptedAt)]).toEqual(['assigned', [true, false]]);
    expect((await accept(first.cookie, task.id, 'do').expect(409)).body.message).toBe(TASK_MESSAGES.cannotAccept);
    await accept(first.cookie, task.id, 'follow').expect(409);
    await accept(owner.cookie, task.id, 'follow').expect(409);
    await accept(first.cookie, task.id, 'lead').expect(422);

    // Người cuối tiếp nhận: Đang làm; Lịch sử ghi từng lần
    const all = TaskDetailSchema.parse((await accept(second.cookie, task.id, 'do').expect(200)).body);
    expect(all.status).toBe('doing');
    expect(all.history.map((event) => [event.kind, event.by?.id])).toEqual([
      ['createAssign', owner.userId],
      ['acceptFollow', owner.userId],
      ['acceptDo', first.userId],
      ['acceptDo', second.userId],
    ]);
    await accept(first.cookie, task.id, 'do').expect(409);

    // Hai người tiếp nhận cùng lúc: vẫn Đang làm
    const raced = await giveTask();
    await Promise.all([accept(first.cookie, raced.id, 'do').expect(200), accept(second.cookie, raced.id, 'do').expect(200)]);
    expect(TaskDetailSchema.parse((await call(owner.cookie, 'get', taskPath(raced.id)).expect(200)).body).status).toBe('doing');

    // Người ngoài: không thấy việc
    await accept(await loginAs(app, 'u1'), task.id, 'do').expect(404);
  });

  it('báo xong, xác nhận hoàn thành: mỗi người báo xong phần mình; người theo dõi xác nhận khi mọi người đã xong', async () => {
    const { owner, first, second, giveTask } = await teamWithTwoDoers();
    const finish = (cookie: string, taskId: number) => call(cookie, 'post', finishTaskPath(taskId));
    const complete = (cookie: string, taskId: number) => call(cookie, 'post', completeTaskPath(taskId));

    // Đã giao: chưa báo xong được
    const task = await giveTask();
    expect((await finish(first.cookie, task.id).expect(409)).body.message).toBe(TASK_MESSAGES.cannotFinish);
    await accept(first.cookie, task.id, 'do').expect(200);
    await accept(second.cookie, task.id, 'do').expect(200);

    // Một người báo xong: vẫn Đang làm, chưa xác nhận được; không báo lại, người theo dõi không báo xong
    const once = TaskDetailSchema.parse((await finish(first.cookie, task.id).expect(200)).body);
    expect([once.status, once.doers.map((doer) => !!doer.finishedAt)]).toEqual(['doing', [true, false]]);
    await finish(first.cookie, task.id).expect(409);
    await finish(owner.cookie, task.id).expect(409);
    expect((await complete(owner.cookie, task.id).expect(409)).body.message).toBe(TASK_MESSAGES.doersNotFinished);

    // Mọi người xong: chỉ người theo dõi xác nhận; Hoàn thành, ghi doneAt, Lịch sử ghi từng lần
    await finish(second.cookie, task.id).expect(200);
    expect((await complete(first.cookie, task.id).expect(409)).body.message).toBe(TASK_MESSAGES.cannotComplete);
    const done = TaskDetailSchema.parse((await complete(owner.cookie, task.id).expect(200)).body);
    expect([done.status, !!done.doneAt]).toEqual(['done', true]);
    expect(done.history.map((event) => [event.kind, event.by?.id]).slice(-3)).toEqual([
      ['finish', first.userId],
      ['finish', second.userId],
      ['complete', owner.userId],
    ]);
    await complete(owner.cookie, task.id).expect(409);

    // Người ngoài: không thấy việc
    await finish(await loginAs(app, 'u1'), task.id).expect(404);

    // Người thực hiện cuối cùng kiêm người theo dõi (việc cá nhân): xác nhận là báo xong luôn
    const personal = createdTask((await call(owner.cookie, 'post', '/tasks/personal').send(filledTask()).expect(201)).body);
    const marked = TaskDetailSchema.parse((await complete(owner.cookie, personal.id).expect(200)).body);
    expect([marked.status, marked.doers.map((doer) => !!doer.finishedAt)]).toEqual(['done', [true]]);
    expect(marked.history.map((event) => [event.kind, event.by?.id]).slice(-2)).toEqual([
      ['finish', owner.userId],
      ['complete', owner.userId],
    ]);
  });

  it('báo cáo tiến độ: người theo dõi, người thực hiện gửi khi Đã giao / Đang làm; trang việc trả cũ nhất trước', async () => {
    const { owner, first, second, giveTask } = await teamWithTwoDoers();
    const task = await giveTask();
    const report = (cookie: string, text: string) => sendReport(cookie, task.id, text);

    // Đã giao: người thực hiện, người theo dõi gửi được; cũ nhất trước
    await report(first.cookie, 'Đã gọi 10 sinh viên').expect(200);
    const sent = TaskDetailSchema.parse((await report(owner.cookie, 'Nhớ gửi danh sách').expect(200)).body);
    expect(sent.reports.map((sentReport) => [sentReport.by?.id, sentReport.content])).toEqual([
      [first.userId, plainTextToRichText('Đã gọi 10 sinh viên')],
      [owner.userId, plainTextToRichText('Nhớ gửi danh sách')],
    ]);

    // Nội dung trống, body sai, người ngoài
    expect((await report(second.cookie, '').expect(422)).body.message).toBe(TASK_REPORT_MESSAGES.required);
    await sendForm(call(second.cookie, 'post', taskReportsPath(task.id)), TASK_REPORT_FORM_PARTS.report, { content: 'chữ thường' }).expect(422);
    await report(await loginAs(app, 'u1'), 'Ghé ngang').expect(404);

    // Hoàn thành rồi: không gửi nữa, báo cáo cũ vẫn còn, không vào Lịch sử
    await accept(first.cookie, task.id, 'do').expect(200);
    await accept(second.cookie, task.id, 'do').expect(200);
    await call(first.cookie, 'post', finishTaskPath(task.id)).expect(200);
    await call(second.cookie, 'post', finishTaskPath(task.id)).expect(200);
    await call(owner.cookie, 'post', completeTaskPath(task.id)).expect(200);
    expect((await report(first.cookie, 'Thêm nữa').expect(409)).body.message).toBe(TASK_MESSAGES.cannotReport);
    const done = TaskDetailSchema.parse((await call(owner.cookie, 'get', taskPath(task.id)).expect(200)).body);
    expect(done.reports).toHaveLength(2);
    expect(done.history.map((event) => event.kind)).not.toContain('report');

    // Việc mẫu có báo cáo như bản mẫu
    const seeded = TaskDetailSchema.parse((await call(await loginAs(app, 'u3'), 'get', taskPath(5)).expect(200)).body);
    expect(seeded.reports.map((seededReport) => seededReport.by?.id)).toEqual(['u5', 'u4']);
  });

  it('báo cáo tiến độ: tệp đính kèm (chỉ tệp, hoặc kèm nội dung); ai xem được việc thì xem được tệp; tệp sai không lưu; xóa việc thì xóa tệp', async () => {
    const { owner, first, second, giveTask } = await teamWithTwoDoers();
    const task = await giveTask();
    const prisma = app.get(PrismaService);
    const fileCount = () => prisma.fileObject.count();

    // Chỉ tệp: nội dung trống, tệp theo thứ tự chọn, tên có dấu giữ nguyên
    const sent = TaskDetailSchema.parse(
      (await sendReport(first.cookie, task.id, '', [['Danh sách đã gọi.pdf', '%PDF-1.4 a'], ['tong-hop.xlsx', 'xlsx']]).expect(200)).body,
    );
    const [onlyFiles] = sent.reports;
    expect(onlyFiles!.files.map((file) => [file.name, file.size, file.missing])).toEqual([
      ['Danh sách đã gọi.pdf', 10, false],
      ['tong-hop.xlsx', 4, false],
    ]);

    // Người xem được việc đọc được tệp; người ngoài nhóm: 404
    for (const cookie of [owner.cookie, first.cookie, second.cookie]) {
      expect((await call(cookie, 'get', fileContentPath(onlyFiles!.files[0]!.id)).buffer(true).expect(200)).body.toString()).toBe('%PDF-1.4 a');
    }
    await call(await loginAs(app, 'u1'), 'get', fileContentPath(onlyFiles!.files[0]!.id)).expect(404);

    // Tệp sai định dạng, quá số tệp: 422, không lưu tệp nào
    const before = await fileCount();
    expect((await sendReport(second.cookie, task.id, 'Kèm tệp', [['chay-thu.exe', 'x']]).expect(422)).body.message).toBe(SOURCE_MESSAGES.fileType('chay-thu.exe'));
    const tooMany = Array.from({ length: TASK_REPORT_FILES_MAX + 1 }, (_, index) => [`tep-${index}.pdf`, 'x'] as const);
    expect((await sendReport(second.cookie, task.id, 'Kèm tệp', tooMany).expect(422)).body.message).toBe(TASK_REPORT_MESSAGES.tooManyFiles);
    // Không gửi được (người ngoài): tệp vừa lưu bị xóa
    await sendReport(await loginAs(app, 'u1'), task.id, '', [['ghe-ngang.pdf', 'x']]).expect(404);
    expect(await fileCount()).toBe(before);

    // Xóa việc: xóa tệp đính kèm
    await call(owner.cookie, 'delete', taskPath(task.id)).expect(204);
    expect(await prisma.fileObject.count({ where: { id: { in: onlyFiles!.files.map((file) => file.id) } } })).toBe(0);

    // Việc mẫu có báo cáo chỉ có tệp như bản mẫu
    const seeded = TaskDetailSchema.parse((await call(await loginAs(app, 'u2'), 'get', taskPath(7)).expect(200)).body);
    expect(seeded.reports.map((seededReport) => seededReport.files.map((file) => file.name))).toEqual([['so-do-quy-trinh-don-su-vu.pdf']]);
  });

  it('sửa việc: người thêm, người duyệt; sửa tên, nội dung, thời gian; kèm người thì đổi người', async () => {
    const { owner, first, second, giveTask } = await teamWithTwoDoers();
    const task = await giveTask();
    const edit = (cookie: string, changes: Partial<EditTaskRequest> = {}) =>
      call(cookie, 'put', taskPath(task.id)).send({ ...filledTask({ title: 'Việc đã sửa', due: '2099-11-30T09:00' }), people: null, ...changes });

    // Người thực hiện (không thêm, không duyệt): không sửa được
    expect((await edit(first.cookie).expect(403)).body.message).toBe(TASK_MESSAGES.editForbidden);
    expect((await edit(owner.cookie, { title: ' ' }).expect(422)).body.message).toBe(TASK_MESSAGES.titleRequired);

    // Người duyệt: sửa tên, hạn chót; trạng thái, người giữ nguyên
    const edited = TaskDetailSchema.parse((await edit(owner.cookie).expect(200)).body);
    expect([edited.title, edited.due, edited.status, edited.doers.length]).toEqual(['Việc đã sửa', '2099-11-30T09:00', 'assigned', 2]);

    // Kèm người: đổi người như hộp Đổi người
    const withPeople = TaskDetailSchema.parse((await edit(owner.cookie, { people: { followerId: owner.userId, doerIds: [second.userId] } }).expect(200)).body);
    expect(withPeople.doers.map((doer) => doer.user.id)).toEqual([second.userId]);
  });

  it('đổi người: người còn giữ giữ mốc, người mới phải tiếp nhận; chưa đủ người tiếp nhận thì về Đã giao', async () => {
    const { owner, first, second, giveTask } = await teamWithTwoDoers();
    const task = await giveTask();
    const reassign = (cookie: string, followerId: string, doerIds: string[]) => call(cookie, 'put', taskPeoplePath(task.id)).send({ followerId, doerIds });
    await accept(first.cookie, task.id, 'do').expect(200);
    await accept(second.cookie, task.id, 'do').expect(200);
    await call(first.cookie, 'post', finishTaskPath(task.id)).expect(200);

    // Thiếu quyền Duyệt và giao việc, thiếu người, người ngoài nhóm
    expect((await reassign(first.cookie, owner.userId, [first.userId]).expect(403)).body.message).toBe(TASK_MESSAGES.reassignForbidden);
    expect((await reassign(owner.cookie, owner.userId, []).expect(422)).body.message).toBe(TASK_MESSAGES.doersRequired);
    expect((await reassign(owner.cookie, 'u2', [first.userId]).expect(422)).body.message).toBe(TASK_MESSAGES.personNotMember);

    // Bỏ Chi (second), thêm chủ nhóm làm người thực hiện: Bình (first) giữ mốc, chủ nhóm phải tiếp nhận → Đã giao
    const changed = TaskDetailSchema.parse((await reassign(owner.cookie, owner.userId, [owner.userId, first.userId]).expect(200)).body);
    expect(changed.status).toBe('assigned');
    expect(changed.doers.map((doer) => [doer.user.id, !!doer.acceptedAt, !!doer.finishedAt])).toEqual([
      [owner.userId, false, false],
      [first.userId, true, true],
    ]);
    expect(!!changed.followerAcceptedAt).toBe(true);

    // Bỏ người chưa tiếp nhận: còn lại đã tiếp nhận hết → Đang làm
    expect(TaskDetailSchema.parse((await reassign(owner.cookie, owner.userId, [first.userId]).expect(200)).body).status).toBe('doing');

    // Đổi người theo dõi: người mới phải tiếp nhận lại → Đã giao
    const newFollower = TaskDetailSchema.parse((await reassign(owner.cookie, second.userId, [first.userId]).expect(200)).body);
    expect([newFollower.status, newFollower.followerAcceptedAt]).toEqual(['assigned', null]);
  });

  it('xóa việc: người duyệt, người thêm việc; xóa xong không còn việc', async () => {
    const { owner, first, giveTask } = await teamWithTwoDoers();
    const task = await giveTask();
    expect((await call(first.cookie, 'delete', taskPath(task.id)).expect(403)).body.message).toBe(TASK_MESSAGES.deleteForbidden);
    await call(owner.cookie, 'delete', taskPath(task.id)).expect(204);
    await call(owner.cookie, 'get', taskPath(task.id)).expect(404);

    // Người thêm việc (chỉ có quyền Thêm việc) xóa được việc mình thêm
    const proposed = createdTask((await call(first.cookie, 'post', teamTasksPath(task.team.id)).send(filledTask()).expect(201)).body);
    expect(proposed.status).toBe('proposed');
    await call(first.cookie, 'delete', taskPath(proposed.id)).expect(204);
  });

  it('người rời nhóm: việc đã giao về Chờ duyệt, gộp nhiều lần rời; giao lại thì mọi người tiếp nhận lại', async () => {
    const { owner, first, second, giveTask } = await teamWithTwoDoers();
    const [kept, merged] = [await giveTask(), await giveTask()];
    const teamId = kept.team.id;
    await accept(second.cookie, kept.id, 'do').expect(200);
    const planned = createdTask((await call(first.cookie, 'post', teamTasksPath(teamId)).send(filledTask({ followerId: owner.userId, doerIds: [first.userId, second.userId] })).expect(201)).body);
    const detail = async (taskId: number) => TaskDetailSchema.parse((await call(owner.cookie, 'get', taskPath(taskId)).expect(200)).body);
    const goneOf = (task: { regive: { gone: { user: { id: string }; role: string }[] } | null }) => task.regive?.gone.map((gone) => [gone.user.id, gone.role]);

    // Người thứ nhất tự rời: việc đã giao về Chờ duyệt; việc Chờ duyệt thường chỉ bỏ người đó khỏi phân công
    await call(first.cookie, 'post', membershipPath('leave', { teamId })).expect(200);
    const sentBack = await detail(kept.id);
    expect([sentBack.status, goneOf(sentBack), sentBack.doers.map((doer) => doer.user.id), sentBack.followerAcceptedAt !== null]).toEqual([
      'proposed',
      [[first.userId, 'do']],
      [second.userId],
      true,
    ]);
    expect(sentBack.history.at(-1)).toMatchObject({ kind: 'sendBack', by: null, gone: [{ user: { id: first.userId }, role: 'do' }] });
    expect(await detail(planned.id)).toMatchObject({ status: 'proposed', regive: null, doers: [{ user: { id: second.userId } }] });

    // Người còn lại vẫn thấy việc; ai thấy cũng ở nhóm Cần giao lại
    await call(second.cookie, 'get', taskPath(kept.id)).expect(200);
    expect((await listPage(second.cookie, teamTasksPath(teamId), {}, 'regive')).tasks.map((task) => task.id)).toContain(kept.id);
    expect((await listPage(owner.cookie, teamTasksPath(teamId), {}, 'regive')).tasks.map((task) => task.id).sort()).toEqual([kept.id, merged.id].sort());

    // Như Chờ duyệt thường: người còn lại chỉ xem, không sửa, không đổi phân công
    const replan = assignPlan({ followerId: owner.userId, doerIds: [second.userId] });
    expect((await call(second.cookie, 'put', taskPlanPath(kept.id)).send(replan).expect(403)).body.message).toBe(TASK_MESSAGES.planForbidden);

    // Giao lại: Đã giao, mọi người (kể cả người cũ được giữ lại) tiếp nhận lại; mốc cũ chỉ còn ở Lịch sử
    const regiven = TaskDetailSchema.parse((await call(owner.cookie, 'post', approveTaskPath(kept.id)).send(replan).expect(200)).body);
    expect([regiven.status, regiven.regive, regiven.approvedBy, regiven.followerAcceptedAt, regiven.doers.map((doer) => doer.acceptedAt), regiven.history.at(-1)?.kind]).toEqual([
      'assigned',
      null,
      null,
      null,
      [null],
      'approveAssign',
    ]);
    expect(regiven.history.some((event) => event.kind === 'acceptDo' && event.by?.id === second.userId)).toBe(true);

    // Bị bỏ khỏi nhóm: việc vừa giao lại mở lần giao lại mới; việc đang chờ thì gộp vào lần đang chờ
    await call(owner.cookie, 'delete', membershipPath('member', { teamId, userId: second.userId })).expect(204);
    const again = await detail(kept.id);
    expect([goneOf(again), again.history.filter((event) => event.kind === 'sendBack').length]).toEqual([[[second.userId, 'do']], 2]);
    const both = await detail(merged.id);
    expect([goneOf(both), both.doers, both.history.filter((event) => event.kind === 'sendBack').length]).toEqual([
      [
        [first.userId, 'do'],
        [second.userId, 'do'],
      ],
      [],
      1,
    ]);
    expect((await detail(planned.id)).doers).toEqual([]);

    // Giao lại bằng cách cho tự đăng kí: làm lại từ đầu (không còn người thực hiện, người theo dõi chưa tiếp nhận), Đang mở đăng kí, đóng lần giao lại
    const reopened = TaskDetailSchema.parse((await call(owner.cookie, 'post', approveTaskPath(merged.id)).send(signupPlan({ followerId: owner.userId })).expect(200)).body);
    expect([reopened.status, reopened.regive, reopened.doers, reopened.followerAcceptedAt, reopened.history.at(-1)?.kind]).toEqual(['signup', null, [], null, 'approveSignup']);
  });

  it('đăng kí: Đã đọc, đăng kí, hủy đăng kí (vẫn là đã đọc); Việc của tôi; mục Đăng kí; hết hạn thì thôi', async () => {
    const { team, owner, first, second } = await teamWithTwoDoers();
    const task = createdTask((await call(owner.cookie, 'post', teamTasksPath(team.id)).send(filledTask({ ...signupPlan(), followerId: owner.userId })).expect(201)).body);
    expect([task.status, task.signupCount, task.mySignup]).toEqual(['signup', 0, null]);
    const detail = async (cookie: string) => TaskDetailSchema.parse((await call(cookie, 'get', taskPath(task.id)).expect(200)).body);
    const myIds = async (cookie: string, group: TaskListGroup) => (await listPage(cookie, ENDPOINTS.tasks.myTasks, {}, group)).tasks.map((mine) => mine.id);

    // Chưa làm gì: vẫn ở Việc của tôi, nhóm Đang mở đăng kí; Đã đọc: vào nhóm Đã đọc, không bấm lại được
    expect(await myIds(first.cookie, 'signup')).toContain(task.id);
    const read = TaskDetailSchema.parse((await call(first.cookie, 'post', taskReadPath(task.id)).expect(200)).body);
    expect(read.mySignup).toBe('read');
    expect(await myIds(first.cookie, 'read')).toContain(task.id);
    expect((await call(first.cookie, 'post', taskReadPath(task.id)).expect(409)).body.message).toBe(TASK_MESSAGES.cannotMarkRead);

    // Đăng kí: nhóm Đã đăng kí, không đăng kí lại được; chưa đăng kí thì không hủy được
    const registered = TaskDetailSchema.parse((await call(first.cookie, 'post', taskRegistrationPath(task.id)).expect(200)).body);
    expect([registered.mySignup, registered.signupCount]).toEqual(['registered', 1]);
    expect(await myIds(first.cookie, 'registered')).toContain(task.id);
    expect((await call(first.cookie, 'post', taskRegistrationPath(task.id)).expect(409)).body.message).toBe(TASK_MESSAGES.cannotRegister);
    expect((await call(second.cookie, 'delete', taskRegistrationPath(task.id)).expect(409)).body.message).toBe(TASK_MESSAGES.cannotUnregister);
    await call(second.cookie, 'post', taskRegistrationPath(task.id)).expect(200);

    // Hủy đăng kí: về Đã đọc, Lịch sử bỏ dòng Đăng kí của người đó
    const cancelled = TaskDetailSchema.parse((await call(first.cookie, 'delete', taskRegistrationPath(task.id)).expect(200)).body);
    expect([cancelled.mySignup, cancelled.signupCount]).toEqual(['read', 1]);
    expect(cancelled.history.map((event) => [event.kind, event.by?.id])).toEqual([
      ['createSignup', owner.userId],
      ['read', first.userId],
      ['register', second.userId],
    ]);

    // Mục Đăng kí: chủ nhóm (Xem thành viên) thấy ai đăng kí, ai đã đọc, ai chưa đọc
    expect((await detail(owner.cookie)).signupPeople).toMatchObject({
      registrations: [{ user: { id: second.userId } }],
      reads: [{ user: { id: first.userId } }],
      unread: [],
    });

    // Việc đã hết hạn đăng kí (việc mẫu 50): không đăng kí, không bấm Đã đọc được; việc giao cho người không có mục Đăng kí
    const u5 = await loginAs(app, 'u5');
    await call(u5, 'post', taskRegistrationPath(50)).expect(409);
    await call(u5, 'post', taskReadPath(50)).expect(409);
    expect(TaskDetailSchema.parse((await call(u5, 'get', taskPath(50)).expect(200)).body).signupPeople?.registrations.map((entry) => entry.user.id)).toEqual(['u4', 'u9', 'u12']);
    expect(TaskDetailSchema.parse((await call(u5, 'get', taskPath(5)).expect(200)).body).signupPeople).toBeNull();

    // Người ngoài: không thấy việc
    await call(await loginAs(app, 'u1'), 'post', taskRegistrationPath(task.id)).expect(404);
  });

  it('Chốt người: đề xuất ít buổi trước, đăng kí sớm trước; giao việc được tích, người được xếp đã tiếp nhận, lí do; quyền, việc đã chốt', async () => {
    const { team, owner, first, second } = await teamWithTwoDoers();
    const arrangePath = teamTaskArrangePath(team.id);
    // Hai ca cùng đầu việc (cùng tên), mỗi ca 1 người; An (first) đăng kí trước cả hai ca
    const addShift = async (start: string, end: string) =>
      createdTask(
        (await call(owner.cookie, 'post', teamTasksPath(team.id)).send(filledTask({ ...signupPlan({ need: 1, start, end }), title: 'Trực thử', followerId: owner.userId })).expect(201)).body,
      );
    const early = await addShift('2099-12-10T08:00', '2099-12-10T11:30');
    const late = await addShift('2099-12-11T08:00', '2099-12-11T11:30');
    for (const shift of [early, late]) {
      await call(first.cookie, 'post', taskRegistrationPath(shift.id)).expect(200);
      await call(second.cookie, 'post', taskRegistrationPath(shift.id)).expect(200);
    }

    // Còn hạn đăng kí: chưa có gì để chốt; hết hạn thì có đủ hai ca
    expect(TaskArrangeResponseSchema.parse((await call(owner.cookie, 'get', arrangePath).expect(200)).body).tasks).toEqual([]);
    await app.get(PrismaService).task.updateMany({ where: { id: { in: [early.id, late.id] } }, data: { closeAt: new Date(Date.now() - 60_000) } });
    const { tasks } = TaskArrangeResponseSchema.parse((await call(owner.cookie, 'get', arrangePath).expect(200)).body);
    expect(tasks.map((item) => [item.task.id, item.picked.map((pick) => [pick.user.id, pick.shifts]), item.left.map((pick) => [pick.user.id, pick.shifts])])).toEqual([
      [early.id, [[first.userId, 0]], [[second.userId, 0]]],
      [late.id, [[second.userId, 0]], [[first.userId, 1]]],
    ]);
    expect(tasks[0]!.picked[0]!.reason).toMatch(/^0 buổi trong tháng · đăng kí /);

    // Không có quyền Duyệt và giao việc: không xem, không chốt được
    await call(first.cookie, 'get', arrangePath).expect(403);
    await call(first.cookie, 'post', arrangePath).send({ tasks: [{ taskId: early.id, userIds: [first.userId] }] }).expect(403);

    // Quá số người cần: 422, chưa giao gì
    const tooMany = await call(owner.cookie, 'post', arrangePath).send({ tasks: [{ taskId: early.id, userIds: [first.userId, second.userId] }] }).expect(422);
    expect(tooMany.body.message).toBe(TASK_MESSAGES.arrangePickInvalid);

    // Chốt ca sớm cho Bình (người duyệt tự chọn), để lại ca muộn: người theo dõi là người chốt nên vào thẳng Đang làm
    expect(ArrangeTasksResponseSchema.parse((await call(owner.cookie, 'post', arrangePath).send({ tasks: [{ taskId: early.id, userIds: [second.userId] }] }).expect(200)).body).count).toBe(1);
    const arranged = TaskDetailSchema.parse((await call(owner.cookie, 'get', taskPath(early.id)).expect(200)).body);
    expect([arranged.status, arranged.doers.map((doer) => [doer.user.id, !!doer.acceptedAt]), arranged.history.at(-1)?.kind]).toEqual(['doing', [[second.userId, true]], 'arrange']);
    expect(arranged.signupPeople?.registrations.map((entry) => [entry.user.id, entry.reason?.replace(/đăng kí .*/, '')])).toEqual([
      [first.userId, undefined],
      [second.userId, 'Người Thử Nghiệm chọn · 0 buổi trong tháng · '],
    ]);

    // Ca sớm đã chốt: không chốt lại được; ca muộn còn chờ, Bình giờ đã 1 buổi nên đề xuất An
    expect((await call(owner.cookie, 'post', arrangePath).send({ tasks: [{ taskId: early.id, userIds: [second.userId] }] }).expect(409)).body.message).toBe(TASK_MESSAGES.arrangeStale);
    const rest = TaskArrangeResponseSchema.parse((await call(owner.cookie, 'get', arrangePath).expect(200)).body).tasks;
    expect(rest.map((item) => [item.task.id, item.picked.map((pick) => [pick.user.id, pick.shifts])])).toEqual([[late.id, [[first.userId, 0]]]]);
  });

  it('thêm việc cá nhân: mình làm, mình theo dõi, vào thẳng Đang làm; chỉ mình thấy', async () => {
    const me = await createTestUser(app, TEST_EMAIL_PREFIX);
    const task = createdTask((await call(me.cookie, 'post', '/tasks/personal').send(filledTask()).expect(201)).body);
    expect([task.status, task.team.personal, task.follower?.id, task.doers.map((doer) => doer.user.id)]).toEqual(['doing', true, me.userId, [me.userId]]);
    expect((await listPage(me.cookie, ENDPOINTS.tasks.myTasks)).tasks.map((mine) => mine.id)).toEqual([task.id]);
    // Lịch sử: tạo và giao, rồi tự tiếp nhận cả theo dõi lẫn thực hiện
    const detail = TaskDetailSchema.parse((await call(me.cookie, 'get', taskPath(task.id)).expect(200)).body);
    expect(detail.history.map((event) => [event.kind, event.by?.id])).toEqual([
      ['createAssign', me.userId],
      ['acceptFollow', me.userId],
      ['acceptDo', me.userId],
    ]);
    await call(await loginAs(app, 'u1'), 'get', taskPath(task.id)).expect(404);
  });
});
