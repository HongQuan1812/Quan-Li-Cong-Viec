/* Test tệp riêng của việc (docs 06, mục Tệp riêng của việc): thêm / sửa việc gửi multipart (TASK_FORM_PARTS), một trong ba với nguồn riêng lẻ, tổ hợp;
   giữ / thay / bỏ tệp; ai xem được việc thì mở được tệp; đoạn trích chỉ cho việc dùng tệp; mỗi buổi một việc dùng chung tệp, xóa việc cuối thì xóa tệp;
   dòng việc, cột Loại nguồn; thẻ Dung lượng phần Tệp riêng; tệp từ Google Drive (bản giả dev-google-drive), trang Tôi đếm việc.
   Cần database đã migrate và seed (t1 Phòng Đào tạo: u3 có quyền xem nguồn; u7 không ở t1). Việc, tài khoản thêm trong test thì xóa khi xong. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  CreateTaskResponseSchema,
  DriveAccountsResponseSchema,
  FileCitesResponseSchema,
  SourceStorageResponseSchema,
  TASK_FORM_PARTS,
  TASK_MESSAGES,
  TaskDetailSchema,
  fileCitesPath,
  fileContentPath,
  plainTextToRichText,
  taskCitesPath,
  taskPath,
  teamSourcesStoragePath,
  teamTasksPath,
  type CreateTaskRequest,
  type EditTaskRequest,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { FilesService } from '../src/files/files.service';
import { personalTeamId } from '../src/teams/personal-team';
import { createTestApp } from './create-test-app';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Tên việc thêm trong test (xóa khi xong). */
const TEST_TITLE = 'Việc thử tệp riêng';

/** Email của các tài khoản test tạo ra (xóa khi xong). */
const TEST_EMAIL_PREFIX = 'thu-tep-rieng-viec-';

/** Form Thêm việc: giao cho một người, hạn chót cuối năm sau, chưa có nguồn. */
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

/** Form Sửa công việc từ một việc đã thêm bằng filledTask: giữ các ô, đổi ô Nguồn. */
const editedTask = (changes: Partial<EditTaskRequest>): EditTaskRequest => ({
  title: TEST_TITLE,
  content: plainTextToRichText('Nội dung thử'),
  workGroup: null,
  people: null,
  timeKind: 'due',
  due: '2099-12-31T17:00',
  start: '',
  end: '',
  allDay: false,
  repeat: null,
  sourceIds: [],
  groupId: null,
  file: null,
  ...changes,
});

describe('task-files', () => {
  let app: INestApplication;

  /**
   * Gọi một API dưới /api.
   * @returns  request Supertest đã gắn cookie
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put' | 'delete', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Gửi form việc dạng multipart: trường 'task' là JSON, kèm tệp riêng tải lên nếu có.
   * @param upload  tệp [tên, nội dung]; không gửi: null
   * @returns       request Supertest
   */
  const sendTask = (cookie: string, method: 'post' | 'put', path: string, taskInput: object, upload: [string, string] | null) => {
    const sending = call(cookie, method, path).field(TASK_FORM_PARTS.task, JSON.stringify(taskInput));
    return upload ? sending.attach(TASK_FORM_PARTS.file, Buffer.from(upload[1]), upload[0]) : sending;
  };

  /** Trang việc, đúng TaskDetailSchema. */
  const detailOf = async (cookie: string, taskId: number) => TaskDetailSchema.parse((await call(cookie, 'get', taskPath(taskId)).expect(200)).body);

  /** Dòng tệp còn trong database không. */
  const fileExists = async (fileId: string) => !!(await app.get(PrismaService).fileObject.findUnique({ where: { id: fileId } }));

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.get(PrismaService).task.deleteMany({ where: { title: { startsWith: TEST_TITLE } } });
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.get(FilesService).removeUnused();
    await app.close();
  });

  it('thêm việc có tệp riêng tải lên: dòng việc, trang việc, ai xem được việc mở được tệp, người ngoài 404; thẻ Dung lượng tính vào Tệp riêng', async () => {
    const approver = await loginAs(app, 'u3');
    const before = SourceStorageResponseSchema.parse((await call(approver, 'get', teamSourcesStoragePath('t1')).expect(200)).body);

    const created = CreateTaskResponseSchema.parse(
      (await sendTask(approver, 'post', teamTasksPath('t1'), filledTask('u3', { file: { kind: 'upload' } }), ['chi-dao.pdf', 'pdf 1234']).expect(201)).body,
    ).tasks[0]!;
    expect(created.origin).toEqual({ kind: 'file', title: 'chi-dao.pdf', type: 'text' });

    const detail = await detailOf(approver, created.id);
    expect(detail.sources).toEqual([]);
    expect(detail.group).toBeNull();
    expect(detail.file).toMatchObject({ name: 'chi-dao.pdf', size: 8, missing: false, drive: null });
    expect((await call(approver, 'get', fileContentPath(detail.file!.id)).expect(200)).body.toString()).toBe('pdf 1234');
    await call(await loginAs(app, 'u7'), 'get', fileContentPath(detail.file!.id)).expect(404);

    const after = SourceStorageResponseSchema.parse((await call(approver, 'get', teamSourcesStoragePath('t1')).expect(200)).body);
    expect(after.privateFiles).toEqual({ files: before.privateFiles.files + 1, size: before.privateFiles.size + 8 });
  });

  it('một trong ba: tệp riêng cùng nguồn / tổ hợp 422, giữ khi chưa có 422, thiếu / thừa tệp tải lên 422, tệp sai định dạng 422; JSON không tệp vẫn nhận', async () => {
    const approver = await loginAs(app, 'u3');
    const refuse = async (taskInput: object, upload: [string, string] | null, message: string) =>
      expect((await sendTask(approver, 'post', teamTasksPath('t1'), taskInput, upload).expect(422)).body.message).toBe(message);
    await refuse(filledTask('u3', { file: { kind: 'upload' }, sourceIds: ['s1'] }), ['a.pdf', 'pdf'], TASK_MESSAGES.fileChoiceInvalid);
    await refuse(filledTask('u3', { file: { kind: 'upload' }, groupId: 'g1' }), ['a.pdf', 'pdf'], TASK_MESSAGES.fileChoiceInvalid);
    await refuse(filledTask('u3', { file: { kind: 'keep' } }), null, TASK_MESSAGES.fileChoiceInvalid);
    await refuse(filledTask('u3', { file: { kind: 'upload' } }), null, TASK_MESSAGES.fileChoiceInvalid);
    await refuse(filledTask('u3'), ['a.pdf', 'pdf'], TASK_MESSAGES.fileChoiceInvalid);
    await sendTask(approver, 'post', teamTasksPath('t1'), filledTask('u3', { file: { kind: 'upload' } }), ['a.exe', 'exe']).expect(422);

    // Body JSON như cũ (không tệp)
    await call(approver, 'post', teamTasksPath('t1')).send(filledTask('u3')).expect(201);
  });

  it('sửa việc: giữ tệp; thay tệp (tệp cũ bị xóa); chuyển sang nguồn riêng lẻ thì bỏ tệp và đoạn trích trên tệp', async () => {
    const approver = await loginAs(app, 'u3');
    const created = CreateTaskResponseSchema.parse(
      (await sendTask(approver, 'post', teamTasksPath('t1'), filledTask('u3', { file: { kind: 'upload' } }), ['cu.pdf', 'pdf cu']).expect(201)).body,
    ).tasks[0]!;
    const oldFileId = (await detailOf(approver, created.id)).file!.id;

    // Giữ
    const kept = TaskDetailSchema.parse((await sendTask(approver, 'put', taskPath(created.id), editedTask({ file: { kind: 'keep' } }), null).expect(200)).body);
    expect(kept.file?.id).toBe(oldFileId);

    // Thay: tệp cũ không việc nào dùng thì xóa
    const replaced = TaskDetailSchema.parse((await sendTask(approver, 'put', taskPath(created.id), editedTask({ file: { kind: 'upload' } }), ['moi.pdf', 'pdf moi']).expect(200)).body);
    expect(replaced.file).toMatchObject({ name: 'moi.pdf' });
    expect(await fileExists(oldFileId)).toBe(false);

    // Đoạn trích trên tệp riêng rồi chuyển sang nguồn riêng lẻ: bỏ tệp, bỏ đoạn trích
    await call(approver, 'post', taskCitesPath(created.id)).send({ fileId: replaced.file!.id, place: { page: 1 }, text: 'Chỉ đạo' }).expect(201);
    const switched = TaskDetailSchema.parse((await call(approver, 'put', taskPath(created.id)).send(editedTask({ sourceIds: ['s1'] })).expect(200)).body);
    expect(switched.file).toBeNull();
    expect(switched.sources.map((source) => source.id)).toEqual(['s1']);
    expect(switched.origin).toMatchObject({ kind: 'source' });
    expect(await fileExists(replaced.file!.id)).toBe(false);
    expect(await app.get(PrismaService).taskCite.count({ where: { taskId: created.id } })).toBe(0);
  });

  it('đoạn trích: chỉ việc dùng tệp nhận đoạn trích; Trình Preview của tệp chỉ liệt kê việc đó', async () => {
    const approver = await loginAs(app, 'u3');
    const created = CreateTaskResponseSchema.parse(
      (await sendTask(approver, 'post', teamTasksPath('t1'), filledTask('u3', { file: { kind: 'upload' } }), ['trich.pdf', 'pdf']).expect(201)).body,
    ).tasks[0]!;
    const other = CreateTaskResponseSchema.parse((await call(approver, 'post', teamTasksPath('t1')).send(filledTask('u3')).expect(201)).body).tasks[0]!;
    const fileId = (await detailOf(approver, created.id)).file!.id;

    await call(approver, 'post', taskCitesPath(created.id)).send({ fileId, place: { page: 1 }, text: 'Đoạn một' }).expect(201);
    await call(approver, 'post', taskCitesPath(other.id)).send({ fileId, place: { page: 1 }, text: 'Đoạn hai' }).expect(422);

    const preview = FileCitesResponseSchema.parse((await call(approver, 'get', `${fileCitesPath(fileId)}?taskId=${created.id}`).expect(200)).body);
    expect(preview.files.map((file) => file.id)).toEqual([fileId]);
    expect(preview.groups.map((group) => group.task.id)).toEqual([created.id]);
    expect(preview.targets).toEqual({ linked: [{ id: created.id, title: TEST_TITLE }], other: [] });
    await call(await loginAs(app, 'u7'), 'get', fileCitesPath(fileId)).expect(404);

    // Việc đã có tệp riêng không nhận nguồn khác qua đoạn trích (mỗi việc một trong ba)
    await call(approver, 'post', taskCitesPath(created.id)).send({ fileId: 'df1', place: { page: 1 }, text: 'Thử' }).expect(422);
  });

  it('mỗi buổi một việc: các việc dùng chung tệp; xóa việc còn việc khác dùng thì giữ tệp, xóa việc cuối thì xóa tệp', async () => {
    const approver = await loginAs(app, 'u3');
    const sessions = filledTask('u3', {
      file: { kind: 'upload' },
      timeKind: 'span',
      start: '2099-12-07T08:00',
      end: '2099-12-15T11:30',
      due: '',
      repeat: { days: [2, 0] },
      split: 'each',
    });
    const { tasks } = CreateTaskResponseSchema.parse((await sendTask(approver, 'post', teamTasksPath('t1'), sessions, ['buoi.pdf', 'pdf']).expect(201)).body);
    expect(tasks.length).toBeGreaterThan(1);
    const fileIds = new Set(await Promise.all(tasks.map(async (task) => (await detailOf(approver, task.id)).file!.id)));
    expect(fileIds.size).toBe(1);
    const [fileId] = [...fileIds];

    for (const task of tasks.slice(0, -1)) await call(approver, 'delete', taskPath(task.id)).expect(204);
    expect(await fileExists(fileId!)).toBe(true);
    await call(approver, 'delete', taskPath(tasks.at(-1)!.id)).expect(204);
    expect(await fileExists(fileId!)).toBe(false);
  });

  it('tệp từ Google Drive (bản giả): việc cá nhân, nhãn Drive; trang Tôi đếm việc theo nhóm của việc', async () => {
    const user = await createTestUser(app, TEST_EMAIL_PREFIX);
    const connected = await call(user.cookie, 'post', '/drive/connect').send({ email: 'thu.drive.viec@gmail.com' }).expect(200);
    const accountId = connected.body.account.id as string;

    const created = CreateTaskResponseSchema.parse(
      (await call(user.cookie, 'post', '/tasks/personal').send(filledTask(user.userId, { file: { kind: 'drive', drive: { accountId, fileId: 'gd1' } } })).expect(201)).body,
    ).tasks[0]!;
    expect(created.origin).toMatchObject({ kind: 'file', title: 'Kết luận giao ban tuần 48.pdf' });
    expect((await detailOf(user.cookie, created.id)).file).toMatchObject({ drive: { email: 'thu.drive.viec@gmail.com', lostReason: null } });

    const accounts = DriveAccountsResponseSchema.parse((await call(user.cookie, 'get', '/drive/accounts').expect(200)).body).accounts;
    expect(accounts[0]!.teams).toEqual([{ teamId: personalTeamId(user.userId), name: expect.any(String), personal: true, sources: 0, groups: 0, tasks: 1, posts: 0 }]);
  });
});
