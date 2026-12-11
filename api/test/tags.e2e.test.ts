/* Test nhóm API Tag (docs 04, mục Tag công việc): danh sách kèm số việc (việc nhiều tag đếm ở mỗi tag), tạo, đổi tên, xóa; ô Tag của form việc;
   tag của tôi gắn cho việc; lọc danh sách việc theo tag. Cần database đã migrate và seed (Phòng Đào tạo có 3 tag công việc).
   Dữ liệu mẫu chỉ đọc; thử ghi trên nhóm do tài khoản test tạo (xóa khi xong). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  CreateTaskResponseSchema,
  ENDPOINTS,
  LIST_PAGE_SIZE_MAX,
  TAG_MESSAGES,
  TAGS_PER_ITEM_MAX,
  TagListResponseSchema,
  TagSchema,
  TaskDetailSchema,
  TaskGroupCountsResponseSchema,
  TaskPageResponseSchema,
  TeamSchema,
  listQueryParams,
  myTagPath,
  myTagsPath,
  plainTextToRichText,
  taskMyTagsPath,
  taskPath,
  teamTagPath,
  teamTagsPath,
  teamTaskCountsPath,
  teamTasksPath,
  type CreateTaskRequest,
  type ListFilterGroup,
} from '@qlcv/shared';
import { createTestApp } from './create-test-app';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-tag-';

/** Form Thêm việc: giao cho mình (người thêm có quyền Duyệt và giao), hạn chót cuối năm sau. */
const filledTask = (userId: string, changes: Partial<CreateTaskRequest> = {}): CreateTaskRequest => ({
  title: 'Việc thử tag',
  content: plainTextToRichText('Nội dung thử'),
  tags: [],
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

describe('tags', () => {
  let app: INestApplication;

  /**
   * Gọi một API dưới /api.
   * @returns  request Supertest đã gắn cookie
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put' | 'delete', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Bộ lọc theo tag (như bấm một dòng ở khung Tag công việc).
   * @param tagId  id tag; null = Chưa có tag
   * @returns      nhóm lọc gốc
   */
  const tagFilters = (tagId: string | null): ListFilterGroup => ({
    join: 'and',
    children: [{ fieldKey: 'tag', operator: tagId === null ? 'empty' : 'equals', value: tagId ?? '', from: '', to: '' }],
  });

  /**
   * Số việc khớp lọc theo tag ở một danh sách việc.
   * @returns  tổng số việc của mọi trang
   */
  const filteredTotal = async (cookie: string, path: string, tagId: string | null) => {
    const params = listQueryParams({ page: 1, pageSize: LIST_PAGE_SIZE_MAX, search: '', sort: [], filters: tagFilters(tagId) });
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
          .send({ name: 'Nhóm thử tag', tag: `W${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false })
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

  it('khung Tag công việc: theo thứ tự tạo, số việc mình thấy được khớp lọc danh sách (việc nhiều tag đếm ở mỗi tag); chỉ người có quyền Thêm việc sửa được', async () => {
    for (const userId of ['u2', 'u4']) {
      const cookie = await loginAs(app, userId);
      const list = TagListResponseSchema.parse((await call(cookie, 'get', teamTagsPath('t1', 'task')).expect(200)).body);
      expect(list.tags.map((tag) => tag.name)).toEqual(['Khảo thí', 'Tốt nghiệp', 'Đăng ký học phần']);
      expect(list.canEdit).toBe(true);
      for (const tag of list.tags) expect([tag.name, tag.count]).toEqual([tag.name, await filteredTotal(cookie, teamTasksPath('t1'), tag.id)]);
      expect(list.noneCount).toBe(await filteredTotal(cookie, teamTasksPath('t1'), null));
    }

    // Người xem mọi việc: việc 6 có cả Khảo thí lẫn Đăng ký học phần, đếm ở cả hai; Cộng tác viên không có quyền Thêm việc: xem được, không sửa được
    const all = TagListResponseSchema.parse((await call(await loginAs(app, 'u2'), 'get', teamTagsPath('t1', 'task')).expect(200)).body);
    expect(all.tags.map((tag) => tag.count)).toEqual([9, 3, 6]);
    const collaborator = await loginAs(app, 'u7');
    expect(TagListResponseSchema.parse((await call(collaborator, 'get', teamTagsPath('t2', 'task')).expect(200)).body)).toMatchObject({ tags: [], canEdit: false });
    expect((await call(collaborator, 'post', teamTagsPath('t2', 'task')).send({ name: 'Thử' }).expect(403)).body.message).toBe(TAG_MESSAGES.editForbidden.task);
    await call(collaborator, 'get', teamTagsPath('t1', 'task')).expect(404);
    await call(collaborator, 'get', '/teams/t2/tags/khong-co').expect(404);
  });

  it('số việc từng nhóm của danh sách đếm theo lọc tag', async () => {
    const cookie = await loginAs(app, 'u2');
    const tagId = 't1-tag1';
    const params = new URLSearchParams(listQueryParams({ page: 1, pageSize: 1, search: '', sort: [], filters: tagFilters(tagId) }));
    const { counts } = TaskGroupCountsResponseSchema.parse((await call(cookie, 'get', `${teamTaskCountsPath('t1')}?${params}`).expect(200)).body);
    expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(await filteredTotal(cookie, teamTasksPath('t1'), tagId));
  });

  it('tạo, đổi tên, xóa: tên bắt buộc, không trùng (không phân biệt hoa thường); xóa thì việc chỉ bỏ tag đó', async () => {
    const { owner, team, addTask } = await ownTeam();
    const create = (name: string) => call(owner.cookie, 'post', teamTagsPath(team.id, 'task')).send({ name });

    const exams = TagSchema.parse((await create('  Khảo   thí ').expect(201)).body);
    expect(exams.name).toBe('Khảo thí');
    expect((await create('KHẢO THÍ').expect(422)).body.message).toBe(TAG_MESSAGES.nameTaken);
    expect((await create(' ').expect(422)).body.message).toBe(TAG_MESSAGES.nameRequired);
    const enrolment = TagSchema.parse((await create('Tuyển sinh').expect(201)).body);

    // Đổi tên: trùng tag khác thì lỗi; mọi việc hiện tên mới
    const task = await addTask({ tags: [{ id: exams.id }, { id: enrolment.id }] });
    expect(task.tags).toEqual([exams, enrolment]);
    await call(owner.cookie, 'put', teamTagPath(team.id, 'task', exams.id)).send({ name: 'tuyển sinh' }).expect(422);
    await call(owner.cookie, 'put', teamTagPath(team.id, 'task', exams.id)).send({ name: 'Khảo thí học kỳ I' }).expect(200);
    expect(TaskDetailSchema.parse((await call(owner.cookie, 'get', taskPath(task.id)).expect(200)).body).tags.map((tag) => tag.name)).toEqual(['Khảo thí học kỳ I', 'Tuyển sinh']);

    // Xóa: việc còn, chỉ bỏ tag đó
    await call(owner.cookie, 'delete', teamTagPath(team.id, 'task', exams.id)).expect(204);
    expect(TaskDetailSchema.parse((await call(owner.cookie, 'get', taskPath(task.id)).expect(200)).body).tags).toEqual([enrolment]);
    await call(owner.cookie, 'delete', teamTagPath(team.id, 'task', exams.id)).expect(404);
    // Tag của nhóm khác thì như không có
    await call(owner.cookie, 'delete', teamTagPath(team.id, 'task', 't1-tag1')).expect(404);
    expect(TagListResponseSchema.parse((await call(owner.cookie, 'get', teamTagsPath(team.id, 'task')).expect(200)).body).tags).toEqual([{ ...enrolment, count: 1 }]);
  });

  it('ô Tag của form việc: nhiều tag, chọn có sẵn, gõ tên mới (trùng thì gắn tag đã có), bỏ trùng; không chọn được của nhóm khác; tối đa 10 tag', async () => {
    const { owner, team, addTask } = await ownTeam();
    const created = await addTask({ tags: [{ name: ' Tốt  nghiệp ' }, { name: 'Khảo thí' }] });
    expect(created.tags.map((tag) => tag.name)).toEqual(['Tốt nghiệp', 'Khảo thí']);
    const reused = await addTask({ tags: [{ name: 'tốt nghiệp' }, { id: created.tags[0]!.id }] });
    expect(reused.tags).toEqual([created.tags[0]]);
    expect(TagListResponseSchema.parse((await call(owner.cookie, 'get', teamTagsPath(team.id, 'task')).expect(200)).body).tags).toHaveLength(2);
    expect(
      (
        await call(owner.cookie, 'post', teamTasksPath(team.id))
          .send(filledTask(owner.userId, { tags: [{ id: 't1-tag1' }] }))
          .expect(422)
      ).body.message,
    ).toBe(TAG_MESSAGES.notInList);
    const tooMany = Array.from({ length: TAGS_PER_ITEM_MAX + 1 }, (_, index) => ({ name: `Tag ${index}` }));
    await call(owner.cookie, 'post', teamTasksPath(team.id)).send(filledTask(owner.userId, { tags: tooMany })).expect(422);

    // Sửa việc: bỏ một tag, giữ tag kia
    const edit = { ...filledTask(owner.userId), tags: [{ id: created.tags[1]!.id }], people: null };
    expect(TaskDetailSchema.parse((await call(owner.cookie, 'put', taskPath(created.id)).send(edit).expect(200)).body).tags).toEqual([created.tags[1]]);
  });

  it('tag của tôi: chỉ mình thấy, gắn cho việc nào mình xem được, tên mới thì tạo; sửa việc không đụng tag của tôi; lọc Việc của tôi theo tag của tôi; xóa thì bỏ ở các việc đã gắn', async () => {
    const { owner, team, addTask } = await ownTeam();
    const task = await addTask({ tags: [{ name: 'Của nhóm' }] });
    const mine = TagSchema.parse((await call(owner.cookie, 'post', myTagsPath('task')).send({ name: 'Việc gấp tuần này' }).expect(201)).body);

    // Gắn cho việc của nhóm (một tag có sẵn, một tag gõ mới): không đụng tag của nhóm
    const tagged = TaskDetailSchema.parse((await call(owner.cookie, 'put', taskMyTagsPath(task.id)).send({ tags: [{ id: mine.id }, { name: 'Đọc lại' }] }).expect(200)).body);
    expect(tagged.tags.map((tag) => tag.name)).toEqual(['Của nhóm']);
    expect(tagged.myTags.map((tag) => tag.name)).toEqual(['Việc gấp tuần này', 'Đọc lại']);
    expect(await filteredTotal(owner.cookie, ENDPOINTS.tasks.myTasks, mine.id)).toBe(1);
    expect(await filteredTotal(owner.cookie, teamTasksPath(team.id), mine.id)).toBe(0);
    const myList = TagListResponseSchema.parse((await call(owner.cookie, 'get', myTagsPath('task')).expect(200)).body);
    expect([myList.tags.map((tag) => [tag.name, tag.count]), myList.canEdit]).toEqual([[['Việc gấp tuần này', 1], ['Đọc lại', 1]], true]);

    // Sửa việc (ô Tag của nhóm) không đụng tag của tôi
    const edited = TaskDetailSchema.parse((await call(owner.cookie, 'put', taskPath(task.id)).send({ ...filledTask(owner.userId), tags: [], people: null }).expect(200)).body);
    expect([edited.tags, edited.myTags.length]).toEqual([[], 2]);

    // Người khác: không thấy, không gắn được tag của mình vào; không xem được việc thì 404
    const other = await createTestUser(app, TEST_EMAIL_PREFIX);
    expect(TagListResponseSchema.parse((await call(other.cookie, 'get', myTagsPath('task')).expect(200)).body).tags).toEqual([]);
    await call(other.cookie, 'put', taskMyTagsPath(task.id)).send({ tags: [{ id: mine.id }] }).expect(404);
    await call(other.cookie, 'delete', myTagPath('task', mine.id)).expect(404);

    // Việc cá nhân: tag của việc là tag của tôi
    const personal = CreateTaskResponseSchema.parse(
      (
        await call(owner.cookie, 'post', ENDPOINTS.tasks.personalTasks)
          .send(filledTask(owner.userId, { tags: [{ id: mine.id }] }))
          .expect(201)
      ).body,
    ).tasks[0]!;
    expect([personal.tags, personal.myTags]).toEqual([[mine], [mine]]);
    const cleared = TaskDetailSchema.parse((await call(owner.cookie, 'put', taskMyTagsPath(personal.id)).send({ tags: [] }).expect(200)).body);
    expect([cleared.tags, cleared.myTags]).toEqual([[], []]);

    // Xóa tag của tôi: bỏ luôn ở việc của nhóm đã gắn
    await call(owner.cookie, 'delete', myTagPath('task', mine.id)).expect(204);
    expect(TaskDetailSchema.parse((await call(owner.cookie, 'get', taskPath(task.id)).expect(200)).body).myTags.map((tag) => tag.name)).toEqual(['Đọc lại']);
    expect((await call(owner.cookie, 'put', taskMyTagsPath(task.id)).send({ tags: [{ id: mine.id }] }).expect(422)).body.message).toBe(TAG_MESSAGES.notInList);
  });
});
