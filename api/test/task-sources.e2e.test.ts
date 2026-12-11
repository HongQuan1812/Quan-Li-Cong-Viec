/* Test gắn nguồn vào việc (6e): ô Nguồn của form việc (thêm, sửa việc; nguồn của nhóm, nguồn được chia sẻ, việc cá nhân), nguồn chọn được (pick),
   mục Nguồn ở trang việc, dòng nguồn ở dòng việc, Công việc gắn nguồn này, trạng thái trích việc, số việc, Lịch sử của nguồn, nút + Thêm việc.
   Cần database đã migrate và seed (s1 của Phòng Đào tạo t1, s4 chia sẻ cho Cộng tác viên t2, s20 của t2). Việc thêm trong test thì xóa khi xong. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  CreateTaskResponseSchema,
  ENDPOINTS,
  SourceDetailSchema,
  SourceGroupPickResponseSchema,
  SourcePickResponseSchema,
  TASK_MESSAGES,
  TASK_ORIGIN_GROUP,
  TaskCitesResponseSchema,
  TaskDetailSchema,
  TaskGroupCountsResponseSchema,
  TaskPageResponseSchema,
  listQueryParams,
  plainTextToRichText,
  sourcePath,
  linkedTasksPaths,
  taskCitesPath,
  taskPath,
  teamTasksPath,
  type CreateTaskRequest,
  type ListQuery,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { loginAs } from './test-users';

/** Tên việc thêm trong test (xóa khi xong). */
const TEST_TITLE = 'Việc thử gắn nguồn';

/** Lần hỏi mặc định: trang 1, chưa tìm, sắp xếp, lọc. */
const FIRST_PAGE: ListQuery = { page: 1, pageSize: 100, search: '', sort: [], filters: { join: 'and', children: [] } };

/** Form Thêm việc: giao cho một người, hạn chót cuối năm sau. */
const filledTask = (userId: string, changes: Partial<CreateTaskRequest> = {}): CreateTaskRequest => ({
  title: TEST_TITLE,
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

describe('task-sources', () => {
  let app: INestApplication;

  /**
   * Gọi một API dưới /api.
   * @returns  request Supertest đã gắn cookie
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Thêm việc, trả việc đầu tiên vừa thêm.
   * @param path  đường dẫn thêm việc (nhóm, việc cá nhân)
   * @returns     việc, đúng TaskSummarySchema
   */
  const addTask = async (cookie: string, path: string, taskInput: CreateTaskRequest) => CreateTaskResponseSchema.parse((await call(cookie, 'post', path).send(taskInput).expect(201)).body).tasks[0]!;

  /** Trang nguồn, đúng SourceDetailSchema. */
  const sourceDetail = async (cookie: string, sourceId: string) => SourceDetailSchema.parse((await call(cookie, 'get', sourcePath(sourceId)).expect(200)).body);

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.get(PrismaService).task.deleteMany({ where: { title: { startsWith: TEST_TITLE } } });
    await app.close();
  });

  it('thêm việc gắn nguồn: nguồn của nhóm, nguồn được chia sẻ; nguồn nhóm không dùng được 422; trang việc, dòng việc ghi nguồn', async () => {
    const approver = await loginAs(app, 'u3');
    const task = await addTask(approver, teamTasksPath('t1'), filledTask('u3', { sourceIds: ['s1'] }));
    expect(task.origin).toEqual({ kind: 'source', title: 'Kết luận họp giao ban phòng tuần 48', type: 'text' });
    const detail = TaskDetailSchema.parse((await call(approver, 'get', taskPath(task.id)).expect(200)).body);
    expect(detail.sources).toMatchObject([{ id: 's1', type: 'text', file: { name: expect.any(String), missing: false }, viewable: true }]);

    // s20 của Cộng tác viên, không chia sẻ cho Phòng Đào tạo
    const refused = await call(approver, 'post', teamTasksPath('t1')).send(filledTask('u3', { sourceIds: ['s20'] })).expect(422);
    expect(refused.body.message).toBe(TASK_MESSAGES.sourceNotAllowed);
    await call(approver, 'post', teamTasksPath('t1')).send(filledTask('u3', { sourceIds: ['khong-co'] })).expect(422);

    // Mỗi việc một nguồn riêng lẻ: hai nguồn thì 422
    await call(approver, 'post', teamTasksPath('t1')).send(filledTask('u3', { sourceIds: ['s1', 's2'] })).expect(422);

    // s4 của Phòng Đào tạo chia sẻ cho Cộng tác viên: việc của t2 gắn được
    const coordinator = await loginAs(app, 'u1');
    expect((await addTask(coordinator, teamTasksPath('t2'), filledTask('u1', { sourceIds: ['s4'] }))).origin).toMatchObject({ kind: 'source', type: 'text' });
  });

  it('sửa việc: đổi nguồn; null giữ nguyên; danh sách việc lọc theo Nguồn, Loại nguồn', async () => {
    const approver = await loginAs(app, 'u3');
    const task = await addTask(approver, teamTasksPath('t1'), filledTask('u3', { title: `${TEST_TITLE} sửa`, sourceIds: ['s2'] }));
    const edit = (sourceIds: string[] | null) => call(approver, 'put', taskPath(task.id)).send({ ...filledTask('u3', { title: `${TEST_TITLE} sửa` }), people: null, sourceIds });

    expect(TaskDetailSchema.parse((await edit(null).expect(200)).body).sources.map((source) => source.id)).toEqual(['s2']);

    // Bỏ nguồn thì bỏ đoạn trích trên tệp của nguồn đó
    const s2File = (await app.get(PrismaService).source.findUniqueOrThrow({ where: { id: 's2' } })).fileId;
    await call(approver, 'post', taskCitesPath(task.id)).send({ fileId: s2File, place: { start: '00:00:01', end: '00:00:05' }, text: 'Đoạn trích thử' }).expect(201);
    expect(TaskDetailSchema.parse((await edit(['s3']).expect(200)).body).sources.map((source) => source.id)).toEqual(['s3']);
    expect(TaskCitesResponseSchema.parse((await call(approver, 'get', taskCitesPath(task.id)).expect(200)).body).cites).toEqual([]);

    // Lọc danh sách việc: Loại nguồn Ghi âm không còn việc này; Nguồn gõ tên nguồn
    const page = async (listQuery: Partial<ListQuery>) =>
      TaskPageResponseSchema.parse((await call(approver, 'get', `${teamTasksPath('t1')}?${new URLSearchParams(listQueryParams({ ...FIRST_PAGE, ...listQuery }))}`).expect(200)).body);
    const byType = (value: string) => page({ filters: { join: 'and', children: [{ fieldKey: 'originType', operator: 'equals', value, from: '', to: '' }] } });
    expect((await byType('audio')).tasks.some((row) => row.id === task.id)).toBe(false);
    expect((await byType('text')).tasks.some((row) => row.id === task.id)).toBe(true);
    const titled = await page({ search: `${TEST_TITLE} sửa`, filters: { join: 'and', children: [{ fieldKey: 'source', operator: 'contains', value: 'học vụ', from: '', to: '' }] } });
    expect(titled.tasks.map((row) => row.id)).toEqual([task.id]);
    expect((await edit([]).expect(200)).body.sources).toEqual([]);
  });

  it('trang nguồn: Công việc gắn nguồn này, số việc, trạng thái trích việc, Lịch sử chỉ tính việc mình xem được; Thuộc nhóm chọn sẵn của + Thêm việc', async () => {
    // Việc cá nhân của u3 gắn s1: chỉ u3 thấy
    const approver = await loginAs(app, 'u3');
    const personal = await addTask(approver, ENDPOINTS.tasks.personalTasks, filledTask('u3', { title: `${TEST_TITLE} cá nhân`, sourceIds: ['s1'] }));

    const mine = await sourceDetail(approver, 's1');
    expect(mine).toMatchObject({ extract: 'done', taskTeamId: 't1' });
    expect(mine.history[0]).toMatchObject({ kind: 'create', task: null });
    expect(mine.history.find((event) => event.task?.id === personal.id)).toMatchObject({ kind: 'link', by: { id: 'u3' }, ai: false });
    const listed = TaskPageResponseSchema.parse((await call(approver, 'get', `${linkedTasksPaths({ sourceId: 's1' }).list}?${new URLSearchParams(listQueryParams(FIRST_PAGE))}`).expect(200)).body);
    expect(listed.total).toBe(mine.taskCount);
    expect(listed.tasks.map((task) => task.id)).toContain(personal.id);
    const counts = TaskGroupCountsResponseSchema.parse((await call(approver, 'get', `${linkedTasksPaths({ sourceId: 's1' }).counts}?search=`).expect(200)).body);
    expect(Object.values(counts.counts).reduce((sum, count) => sum + count, 0)).toBe(mine.taskCount);

    // u4 (Chuyên viên, không xem mọi việc) không thấy việc cá nhân của u3
    const member = await loginAs(app, 'u4');
    const theirs = await sourceDetail(member, 's1');
    expect(theirs.taskCount).toBeLessThan(mine.taskCount);
    expect(theirs.history.some((event) => event.task?.id === personal.id)).toBe(false);
    expect(theirs.taskTeamId).toBe('t1');

    // Không có quyền Thêm việc vẫn chọn sẵn nhóm sở hữu (form báo lỗi)
    expect((await sourceDetail(await loginAs(app, 'u11'), 's9')).taskTeamId).toBe('t1');

    // Không xem được nguồn: 404
    await call(member, 'get', linkedTasksPaths({ sourceId: 's20' }).list).expect(404);
  });

  it('nguồn chọn được ở form việc: nguồn của nhóm và nguồn chia sẻ cho nhóm; việc cá nhân: Nguồn của tôi; không có quyền nguồn thì không có ô Nguồn', async () => {
    const coordinator = await loginAs(app, 'u1');
    const pick = async (cookie: string, teamId: string) => SourcePickResponseSchema.parse((await call(cookie, 'get', `/sources/pick${teamId ? `?teamId=${teamId}` : ''}`).expect(200)).body);

    const ofTeam = await pick(coordinator, 't2');
    expect(ofTeam).toMatchObject({ canView: true, canAdd: true });
    expect(ofTeam.sources.map((source) => source.id)).toEqual(expect.arrayContaining(['s4', 's20']));
    expect(ofTeam.sources.some((source) => source.id === 's1')).toBe(false);
    expect((await pick(coordinator, '')).sources.map((source) => source.id)).toEqual(expect.arrayContaining(['s1', 's4', 's20']));

    // Cộng tác viên (u7): không có quyền nguồn ở t2; không ở nhóm: 404
    expect(await pick(await loginAs(app, 'u7'), 't2')).toEqual({ canView: false, canAdd: false, sources: [] });
    await call(await loginAs(app, 'u4'), 'get', '/sources/pick?teamId=t2').expect(404);
  });

  it('việc thuộc tổ hợp: tổ hợp chọn được, nguồn của việc là nguồn của tổ hợp, dòng việc, trang việc, Công việc của tổ hợp; ra khỏi tổ hợp', async () => {
    const approver = await loginAs(app, 'u3');

    // Tổ hợp chọn được ở Phòng Đào tạo (t1); Cộng tác viên (t2) không thấy tổ hợp của t1
    const groupPick = async (cookie: string, teamId: string) =>
      SourceGroupPickResponseSchema.parse((await call(cookie, 'get', `${ENDPOINTS.sourceGroups.pick}${teamId ? `?teamId=${teamId}` : ''}`).expect(200)).body);
    const ofTeam = await groupPick(approver, 't1');
    expect(ofTeam.canAdd).toBe(true);
    expect(ofTeam.groups.map((group) => group.id)).toEqual(expect.arrayContaining(['g1', 'g2', 'g3', 'g4']));
    expect((await groupPick(await loginAs(app, 'u1'), 't2')).groups.some((group) => group.id === 'g1')).toBe(false);

    // Thêm việc thuộc g1: nguồn là s1, s11 (theo thứ tự trong tổ hợp), sourceIds gửi kèm bỏ qua
    const task = await addTask(approver, teamTasksPath('t1'), filledTask('u3', { title: `${TEST_TITLE} tổ hợp`, sourceIds: ['s2'], groupId: 'g1' }));
    expect(task.origin).toEqual({ kind: 'group', title: expect.any(String) });
    const detail = TaskDetailSchema.parse((await call(approver, 'get', taskPath(task.id)).expect(200)).body);
    expect(detail.sources.map((source) => source.id)).toEqual(['s1', 's11']);
    expect(detail.group).toMatchObject({ id: 'g1', sourceCount: 2, viewable: true });

    // Công việc của tổ hợp; lọc Loại nguồn Tổ hợp
    const groupTasks = TaskPageResponseSchema.parse(
      (await call(approver, 'get', `${linkedTasksPaths({ groupId: 'g1' }).list}?${new URLSearchParams(listQueryParams(FIRST_PAGE))}`).expect(200)).body,
    );
    expect(groupTasks.tasks.map((row) => row.id)).toContain(task.id);
    const byGroupType = TaskPageResponseSchema.parse(
      (
        await call(
          approver,
          'get',
          `${teamTasksPath('t1')}?${new URLSearchParams(listQueryParams({ ...FIRST_PAGE, filters: { join: 'and', children: [{ fieldKey: 'originType', operator: 'equals', value: TASK_ORIGIN_GROUP, from: '', to: '' }] } }))}`,
        ).expect(200)
      ).body,
    );
    expect(byGroupType.tasks.map((row) => row.id)).toContain(task.id);
    expect(byGroupType.tasks.every((row) => row.origin?.kind === 'group')).toBe(true);

    // Sửa: giữ tổ hợp; ra khỏi tổ hợp chọn một nguồn của tổ hợp (giữ được) thì chỉ còn nguồn đó
    const edit = (sourceIds: string[] | null, groupId: string | null) =>
      call(approver, 'put', taskPath(task.id)).send({ ...filledTask('u3', { title: `${TEST_TITLE} tổ hợp` }), people: null, sourceIds, groupId });
    expect(TaskDetailSchema.parse((await edit([], 'g1').expect(200)).body).group?.id).toBe('g1');
    const left = TaskDetailSchema.parse((await edit(['s11'], null).expect(200)).body);
    expect(left.group).toBeNull();
    expect(left.sources.map((source) => source.id)).toEqual(['s11']);

    // Tổ hợp không có: 422
    const refused = await call(approver, 'post', teamTasksPath('t1')).send(filledTask('u3', { groupId: 'khong-co' })).expect(422);
    expect(refused.body.message).toBe(TASK_MESSAGES.groupNotAllowed);
    await call(await loginAs(app, 'u7'), 'get', linkedTasksPaths({ groupId: 'g1' }).list).expect(404);
  });
});
