/* Test nhóm API Nhóm công việc (docs 04, mục Nhóm công việc): danh sách kèm số việc, tạo, đổi tên, xóa; ô Nhóm công việc của form việc;
   nhóm công việc của tôi gắn cho việc; lọc danh sách việc theo nhóm công việc. Cần database đã migrate và seed (Phòng Đào tạo có 3 nhóm công việc).
   Dữ liệu mẫu chỉ đọc; thử ghi trên nhóm do tài khoản test tạo (xóa khi xong). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  CreateTaskResponseSchema,
  ENDPOINTS,
  LIST_PAGE_SIZE_MAX,
  TaskDetailSchema,
  TaskGroupCountsResponseSchema,
  TaskPageResponseSchema,
  TeamSchema,
  WORK_GROUP_MESSAGES,
  WorkGroupListResponseSchema,
  WorkGroupSchema,
  listQueryParams,
  myWorkGroupPath,
  plainTextToRichText,
  taskMyWorkGroupPath,
  taskPath,
  teamTaskCountsPath,
  teamTasksPath,
  teamWorkGroupPath,
  teamWorkGroupsPath,
  type CreateTaskRequest,
  type ListFilterGroup,
} from '@qlcv/shared';
import { createTestApp } from './create-test-app';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-nhom-cong-viec-';

/** Form Thêm việc: giao cho mình (người thêm có quyền Duyệt và giao), hạn chót cuối năm sau. */
const filledTask = (userId: string, changes: Partial<CreateTaskRequest> = {}): CreateTaskRequest => ({
  title: 'Việc thử nhóm công việc',
  content: plainTextToRichText('Nội dung thử'),
  workGroup: null,
  assignMode: 'assign',
  followerId: userId,
  doerIds: [userId],
  need: null,
  closeAt: '',
  timeKind: 'due',
  due: '2099-12-31T17:00',
  start: '',
  end: '',
  allDay: false,
  repeat: null,
  split: 'one',
  sourceIds: [],
  groupId: null,
  file: null,
  ...changes,
});

describe('work-groups', () => {
  let app: INestApplication;

  /**
   * Gọi một API dưới /api.
   * @returns  request Supertest đã gắn cookie
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put' | 'delete', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Bộ lọc theo nhóm công việc (như bấm một dòng ở khung Theo nhóm công việc).
   * @param workGroupId  id nhóm công việc; null = Chưa có nhóm công việc
   * @returns            nhóm lọc gốc
   */
  const workGroupFilters = (workGroupId: string | null): ListFilterGroup => ({
    join: 'and',
    children: [{ fieldKey: 'workGroup', operator: workGroupId === null ? 'empty' : 'equals', value: workGroupId ?? '', from: '', to: '' }],
  });

  /**
   * Số việc khớp lọc theo nhóm công việc ở một danh sách việc.
   * @returns  tổng số việc của mọi trang
   */
  const filteredTotal = async (cookie: string, path: string, workGroup: string | null) => {
    const params = listQueryParams({ page: 1, pageSize: LIST_PAGE_SIZE_MAX, search: '', sort: [], filters: workGroupFilters(workGroup) });
    return TaskPageResponseSchema.parse((await call(cookie, 'get', `${path}?${new URLSearchParams(params)}`).expect(200)).body).total;
  };

  /**
   * Nhóm mới do một tài khoản test tạo (đủ quyền), kèm việc giao cho chính người đó.
   * @returns  chủ nhóm, nhóm, hàm thêm việc
   */
  const ownTeam = async () => {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const team = TeamSchema.parse(
      (
        await call(owner.cookie, 'post', '/teams')
          .send({ name: 'Nhóm thử nhóm công việc', tag: `W${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false })
          .expect(201)
      ).body,
    );
    const addTask = async (changes: Partial<CreateTaskRequest> = {}) =>
      CreateTaskResponseSchema.parse((await call(owner.cookie, 'post', teamTasksPath(team.id)).send(filledTask(owner.userId, changes)).expect(201)).body).tasks[0]!;
    return { owner, team, addTask };
  };

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('khung Theo nhóm công việc: theo thứ tự tạo, số việc mình thấy được khớp lọc danh sách; chỉ người có quyền Thêm việc sửa được', async () => {
    for (const userId of ['u2', 'u4']) {
      const cookie = await loginAs(app, userId);
      const list = WorkGroupListResponseSchema.parse((await call(cookie, 'get', teamWorkGroupsPath('t1')).expect(200)).body);
      expect(list.workGroups.map((workGroup) => workGroup.name)).toEqual(['Khảo thí', 'Tốt nghiệp', 'Đăng ký học phần']);
      expect(list.canEdit).toBe(true);
      for (const workGroup of list.workGroups)
        expect([workGroup.name, workGroup.taskCount]).toEqual([workGroup.name, await filteredTotal(cookie, teamTasksPath('t1'), workGroup.id)]);
      expect(list.noneCount).toBe(await filteredTotal(cookie, teamTasksPath('t1'), null));
    }

    // Người xem mọi việc thấy đủ 9 việc Khảo thí; Cộng tác viên không có quyền Thêm việc: xem được, không sửa được
    const all = WorkGroupListResponseSchema.parse((await call(await loginAs(app, 'u2'), 'get', teamWorkGroupsPath('t1')).expect(200)).body);
    expect(all.workGroups.map((workGroup) => workGroup.taskCount)).toEqual([9, 3, 5]);
    const collaborator = await loginAs(app, 'u7');
    expect(WorkGroupListResponseSchema.parse((await call(collaborator, 'get', teamWorkGroupsPath('t2')).expect(200)).body)).toMatchObject({ workGroups: [], canEdit: false });
    expect((await call(collaborator, 'post', teamWorkGroupsPath('t2')).send({ name: 'Thử' }).expect(403)).body.message).toBe(WORK_GROUP_MESSAGES.editForbidden);
    await call(collaborator, 'get', teamWorkGroupsPath('t1')).expect(404);
  });

  it('số việc từng nhóm của danh sách đếm theo lọc nhóm công việc', async () => {
    const cookie = await loginAs(app, 'u2');
    const workGroupId = 't1-wg1';
    const params = new URLSearchParams(listQueryParams({ page: 1, pageSize: 1, search: '', sort: [], filters: workGroupFilters(workGroupId) }));
    const { counts } = TaskGroupCountsResponseSchema.parse((await call(cookie, 'get', `${teamTaskCountsPath('t1')}?${params}`).expect(200)).body);
    expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(await filteredTotal(cookie, teamTasksPath('t1'), workGroupId));
  });

  it('tạo, đổi tên, xóa: tên bắt buộc, không trùng (không phân biệt hoa thường); xóa thì việc về Chưa có nhóm công việc', async () => {
    const { owner, team, addTask } = await ownTeam();
    const create = (name: string) => call(owner.cookie, 'post', teamWorkGroupsPath(team.id)).send({ name });

    const exams = WorkGroupSchema.parse((await create('  Khảo   thí ').expect(201)).body);
    expect(exams.name).toBe('Khảo thí');
    expect((await create('KHẢO THÍ').expect(422)).body.message).toBe(WORK_GROUP_MESSAGES.nameTaken);
    expect((await create(' ').expect(422)).body.message).toBe(WORK_GROUP_MESSAGES.nameRequired);
    const enrolment = WorkGroupSchema.parse((await create('Tuyển sinh').expect(201)).body);

    // Đổi tên: trùng nhóm khác thì lỗi; mọi việc hiện tên mới
    const task = await addTask({ workGroup: { id: exams.id } });
    expect(task.workGroup).toEqual(exams);
    await call(owner.cookie, 'put', teamWorkGroupPath(team.id, exams.id)).send({ name: 'tuyển sinh' }).expect(422);
    await call(owner.cookie, 'put', teamWorkGroupPath(team.id, exams.id)).send({ name: 'Khảo thí học kỳ I' }).expect(200);
    expect(TaskDetailSchema.parse((await call(owner.cookie, 'get', taskPath(task.id)).expect(200)).body).workGroup?.name).toBe('Khảo thí học kỳ I');

    // Xóa: việc còn, về Chưa có nhóm công việc
    await call(owner.cookie, 'delete', teamWorkGroupPath(team.id, exams.id)).expect(204);
    expect(TaskDetailSchema.parse((await call(owner.cookie, 'get', taskPath(task.id)).expect(200)).body).workGroup).toBeNull();
    await call(owner.cookie, 'delete', teamWorkGroupPath(team.id, exams.id)).expect(404);
    // Nhóm công việc của nhóm khác thì như không có
    await call(owner.cookie, 'delete', teamWorkGroupPath(team.id, 't1-wg1')).expect(404);
    expect(WorkGroupListResponseSchema.parse((await call(owner.cookie, 'get', teamWorkGroupsPath(team.id)).expect(200)).body).workGroups).toEqual([{ ...enrolment, taskCount: 0 }]);
  });

  it('ô Nhóm công việc của form việc: chọn có sẵn, gõ tên mới (trùng thì chọn nhóm đã có), bỏ trống; không chọn được của nhóm khác', async () => {
    const { owner, team, addTask } = await ownTeam();
    const created = await addTask({ workGroup: { name: ' Tốt  nghiệp ' } });
    expect(created.workGroup?.name).toBe('Tốt nghiệp');
    const reused = await addTask({ workGroup: { name: 'tốt nghiệp' } });
    expect(reused.workGroup?.id).toBe(created.workGroup?.id);
    expect(WorkGroupListResponseSchema.parse((await call(owner.cookie, 'get', teamWorkGroupsPath(team.id)).expect(200)).body).workGroups).toHaveLength(1);
    expect(
      (
        await call(owner.cookie, 'post', teamTasksPath(team.id))
          .send(filledTask(owner.userId, { workGroup: { id: 't1-wg1' } }))
          .expect(422)
      ).body.message,
    ).toBe(WORK_GROUP_MESSAGES.notInList);

    // Sửa việc: đổi sang không thuộc nhóm nào
    const edit = { ...filledTask(owner.userId), workGroup: null, people: null };
    expect(TaskDetailSchema.parse((await call(owner.cookie, 'put', taskPath(created.id)).send(edit).expect(200)).body).workGroup).toBeNull();
  });

  it('nhóm công việc của tôi: chỉ mình thấy, gắn cho việc nào mình xem được; lọc Việc của tôi theo nhóm công việc của tôi; xóa thì bỏ ở các việc đã gắn', async () => {
    const { owner, team, addTask } = await ownTeam();
    const task = await addTask({ workGroup: { name: 'Của nhóm' } });
    const mine = WorkGroupSchema.parse((await call(owner.cookie, 'post', ENDPOINTS.workGroups.myWorkGroups).send({ name: 'Việc gấp tuần này' }).expect(201)).body);

    // Gắn cho việc của nhóm: không đụng nhóm công việc của nhóm
    const tagged = TaskDetailSchema.parse((await call(owner.cookie, 'put', taskMyWorkGroupPath(task.id)).send({ workGroupId: mine.id }).expect(200)).body);
    expect([tagged.workGroup?.name, tagged.myWorkGroup]).toEqual(['Của nhóm', mine]);
    expect(await filteredTotal(owner.cookie, ENDPOINTS.tasks.myTasks, mine.id)).toBe(1);
    expect(await filteredTotal(owner.cookie, teamTasksPath(team.id), mine.id)).toBe(0);
    const myList = WorkGroupListResponseSchema.parse((await call(owner.cookie, 'get', ENDPOINTS.workGroups.myWorkGroups).expect(200)).body);
    expect([myList.workGroups, myList.canEdit]).toEqual([[{ ...mine, taskCount: 1 }], true]);

    // Người khác: không thấy, không gắn được nhóm công việc của mình vào; không xem được việc thì 404
    const other = await createTestUser(app, TEST_EMAIL_PREFIX);
    expect(WorkGroupListResponseSchema.parse((await call(other.cookie, 'get', ENDPOINTS.workGroups.myWorkGroups).expect(200)).body).workGroups).toEqual([]);
    await call(other.cookie, 'put', taskMyWorkGroupPath(task.id)).send({ workGroupId: mine.id }).expect(404);
    await call(other.cookie, 'delete', myWorkGroupPath(mine.id)).expect(404);

    // Việc cá nhân: nhóm công việc của việc là của tôi
    const personal = CreateTaskResponseSchema.parse(
      (
        await call(owner.cookie, 'post', ENDPOINTS.tasks.personalTasks)
          .send(filledTask(owner.userId, { workGroup: { id: mine.id } }))
          .expect(201)
      ).body,
    ).tasks[0]!;
    expect([personal.workGroup, personal.myWorkGroup]).toEqual([mine, mine]);
    const cleared = TaskDetailSchema.parse((await call(owner.cookie, 'put', taskMyWorkGroupPath(personal.id)).send({ workGroupId: null }).expect(200)).body);
    expect([cleared.workGroup, cleared.myWorkGroup]).toEqual([null, null]);

    // Xóa nhóm công việc của tôi: bỏ luôn ở việc của nhóm đã gắn
    await call(owner.cookie, 'delete', myWorkGroupPath(mine.id)).expect(204);
    expect(TaskDetailSchema.parse((await call(owner.cookie, 'get', taskPath(task.id)).expect(200)).body).myWorkGroup).toBeNull();
    expect((await call(owner.cookie, 'put', taskMyWorkGroupPath(task.id)).send({ workGroupId: mine.id }).expect(422)).body.message).toBe(WORK_GROUP_MESSAGES.notInList);
  });
});
