/* Test xóa (6h, docs 06 mục Xóa): xóa nguồn (chặn khi còn việc gắn, bỏ khỏi tổ hợp, xóa tệp gốc), xóa tổ hợp (chặn khi còn việc thuộc, xóa tệp riêng),
   xóa nhóm (số liệu hộp Xóa nhóm; nguồn, tổ hợp Chuyển về cá nhân / Xóa cùng nhóm, trừ cái đang được việc ở nhóm khác dùng).
   Cần database đã migrate và seed (s1, g1 của Phòng Đào tạo t1 có việc gắn). Nguồn, tổ hợp, nhóm, tài khoản thêm trong test thì xóa khi xong. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  CreateTaskResponseSchema,
  EMPTY_RICH_TEXT_DOC,
  ENDPOINTS,
  SOURCE_FORM_PARTS,
  SOURCE_GROUP_FORM_PARTS,
  SOURCE_GROUP_MESSAGES,
  SOURCE_MESSAGES,
  SourceDetailSchema,
  SourceGroupDetailSchema,
  TeamDeleteInfoSchema,
  TeamSchema,
  fileContentPath,
  plainTextToRichText,
  sourceGroupPath,
  sourcePath,
  teamDeleteInfoPath,
  teamPath,
  teamTasksPath,
  type CreateTaskRequest,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { personalTeamId } from '../src/teams/personal-team';
import { createTestApp } from './create-test-app';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Tên nguồn, tổ hợp, việc thêm trong test (xóa khi xong). */
const TEST_TITLE = 'Thử xóa 6h';

/** Đầu email của các tài khoản test trong tệp này. */
const TEST_EMAIL_PREFIX = 'test-6h-';

/** Form Thêm việc: giao cho một người, hạn chót xa. */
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

describe('source-delete', () => {
  let app: INestApplication;

  /**
   * Gọi một API dưới /api.
   * @returns  request Supertest đã gắn cookie
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put' | 'delete', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Thêm nguồn (một tệp gốc PDF).
   * @param teamId  nhóm sở hữu
   * @returns       nguồn vừa thêm
   */
  const addSource = async (cookie: string, teamId: string, title: string) =>
    SourceDetailSchema.parse(
      (
        await call(cookie, 'post', '/sources')
          .field(SOURCE_FORM_PARTS.source, JSON.stringify({ teamId, title: `${TEST_TITLE} ${title}`, issuer: 'Phòng thử', date: '2026-12-01T08:00', summary: EMPTY_RICH_TEXT_DOC }))
          .attach(SOURCE_FORM_PARTS.file, Buffer.from('pdf'), `${title}.pdf`)
          .expect(201)
      ).body,
    );

  /**
   * Thêm tổ hợp kèm một tệp riêng.
   * @param teamId     nhóm sở hữu
   * @param sourceIds  nguồn trong tổ hợp
   * @returns          tổ hợp vừa thêm
   */
  const addGroup = async (cookie: string, teamId: string, title: string, sourceIds: string[]) =>
    SourceGroupDetailSchema.parse(
      (
        await call(cookie, 'post', '/source-groups')
          .field(SOURCE_GROUP_FORM_PARTS.group, JSON.stringify({ teamId, title: `${TEST_TITLE} ${title}`, description: EMPTY_RICH_TEXT_DOC, sourceIds }))
          .attach(SOURCE_GROUP_FORM_PARTS.files, Buffer.from('png'), `${title}.png`)
          .expect(201)
      ).body,
    );

  /** Thêm việc, trả id việc đầu tiên vừa thêm. */
  const addTask = async (cookie: string, path: string, taskInput: CreateTaskRequest) =>
    CreateTaskResponseSchema.parse((await call(cookie, 'post', path).send(taskInput).expect(201)).body).tasks[0]!.id;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    const prisma = app.get(PrismaService);
    const groups = await prisma.sourceGroup.findMany({ where: { title: { startsWith: TEST_TITLE } }, select: { id: true, files: { select: { fileId: true } } } });
    const sources = await prisma.source.findMany({ where: { title: { startsWith: TEST_TITLE } }, select: { id: true, fileId: true } });
    await prisma.task.deleteMany({ where: { title: { startsWith: TEST_TITLE } } });
    await prisma.sourceGroup.deleteMany({ where: { id: { in: groups.map((group) => group.id) } } });
    await prisma.source.deleteMany({ where: { id: { in: sources.map((source) => source.id) } } });
    await prisma.fileObject.deleteMany({ where: { id: { in: [...sources.map((source) => source.fileId), ...groups.flatMap((group) => group.files.map((file) => file.fileId))] } } });
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('xóa nguồn: còn việc gắn thì 409; không có Thêm, sửa nguồn 403; xóa thì bỏ khỏi tổ hợp, xóa tệp gốc', async () => {
    const editor = await loginAs(app, 'u3');
    const viewer = await loginAs(app, 'u4');

    // s1 có việc gắn: nút khóa (inUse), xóa thì 409
    expect(SourceDetailSchema.parse((await call(editor, 'get', sourcePath('s1')).expect(200)).body).inUse).toBe(true);
    expect((await call(editor, 'delete', sourcePath('s1')).expect(409)).body.message).toBe(SOURCE_MESSAGES.inUse);

    const source = await addSource(editor, 't1', 'nguồn');
    expect(source.inUse).toBe(false);
    const group = await addGroup(editor, 't1', 'tổ hợp chứa nguồn', [source.id, 's2']);
    expect((await call(viewer, 'delete', sourcePath(source.id)).expect(403)).body.message).toBe(SOURCE_MESSAGES[403]);

    await call(editor, 'delete', sourcePath(source.id)).expect(204);
    await call(editor, 'get', sourcePath(source.id)).expect(404);
    await call(editor, 'get', fileContentPath(source.file.id)).expect(404);
    expect(await app.get(PrismaService).fileObject.count({ where: { id: source.file.id } })).toBe(0);
    const after = SourceGroupDetailSchema.parse((await call(editor, 'get', sourceGroupPath(group.id)).expect(200)).body);
    expect(after.sources.map((item) => item.id)).toEqual(['s2']);
  });

  it('xóa tổ hợp: còn việc thuộc thì 409; xóa thì xóa tệp riêng, nguồn vẫn còn', async () => {
    const editor = await loginAs(app, 'u3');
    expect(SourceGroupDetailSchema.parse((await call(editor, 'get', sourceGroupPath('g1')).expect(200)).body).inUse).toBe(true);
    expect((await call(editor, 'delete', sourceGroupPath('g1')).expect(409)).body.message).toBe(SOURCE_GROUP_MESSAGES.inUse);

    const group = await addGroup(editor, 't1', 'tổ hợp', ['s2']);
    expect(group.inUse).toBe(false);
    expect((await call(await loginAs(app, 'u4'), 'delete', sourceGroupPath(group.id)).expect(403)).body.message).toBe(SOURCE_GROUP_MESSAGES[403]);
    await call(editor, 'delete', sourceGroupPath(group.id)).expect(204);
    await call(editor, 'get', sourceGroupPath(group.id)).expect(404);
    expect(await app.get(PrismaService).fileObject.count({ where: { id: group.files[0]!.id } })).toBe(0);
    await call(editor, 'get', sourcePath('s2')).expect(200);
  });

  it('xóa nhóm: số liệu hộp Xóa nhóm; Xóa cùng nhóm giữ nguồn, tổ hợp đang được việc ở nhóm khác dùng (về cá nhân); Chuyển về cá nhân', async () => {
    const prisma = app.get(PrismaService);
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const newTeam = async (name: string) =>
      TeamSchema.parse(
        (await call(owner.cookie, 'post', '/teams').send({ name, tag: `X${Math.random().toString(36).slice(2, 8)}`, visibility: 'private', approveIn: false, approveOut: false }).expect(201)).body,
      ).id;

    // Nhóm có: nguồn A (chỉ việc của nhóm gắn), nguồn B, tổ hợp C (không việc), tổ hợp D (việc cá nhân của chủ nhóm thuộc D, gắn B)
    const teamId = await newTeam('Nhóm thử xóa');
    const sourceA = await addSource(owner.cookie, teamId, 'A');
    const sourceB = await addSource(owner.cookie, teamId, 'B');
    const groupC = await addGroup(owner.cookie, teamId, 'C', [sourceA.id]);
    const groupD = await addGroup(owner.cookie, teamId, 'D', [sourceB.id]);
    await addTask(owner.cookie, teamTasksPath(teamId), filledTask(owner.userId, { sourceIds: [sourceA.id] }));
    await addTask(owner.cookie, ENDPOINTS.tasks.personalTasks, filledTask(owner.userId, { sourceIds: [sourceB.id], groupId: groupD.id }));

    // Hộp Xóa nhóm: chỉ chủ nhóm
    const info = TeamDeleteInfoSchema.parse((await call(owner.cookie, 'get', teamDeleteInfoPath(teamId)).expect(200)).body);
    expect(info).toEqual({ taskCount: 1, openTaskCount: 1, sourceCount: 2, groupCount: 2, keptCount: 2 });
    await call(await loginAs(app, 'u3'), 'get', teamDeleteInfoPath(teamId)).expect(404);
    await call(owner.cookie, 'delete', `${teamPath(teamId)}?sources=khac`).expect(422);

    // Xóa cùng nhóm: A, C xóa hẳn (cả tệp); B, D về nhóm cá nhân của người tạo
    await call(owner.cookie, 'delete', `${teamPath(teamId)}?sources=delete`).expect(204);
    expect(await prisma.source.count({ where: { id: sourceA.id } })).toBe(0);
    expect(await prisma.sourceGroup.count({ where: { id: groupC.id } })).toBe(0);
    expect(await prisma.fileObject.count({ where: { id: { in: [sourceA.file.id, groupC.files[0]!.id] } } })).toBe(0);
    expect((await prisma.source.findUniqueOrThrow({ where: { id: sourceB.id } })).teamId).toBe(personalTeamId(owner.userId));
    expect((await prisma.sourceGroup.findUniqueOrThrow({ where: { id: groupD.id } })).teamId).toBe(personalTeamId(owner.userId));
    expect(await prisma.task.count({ where: { teamId } })).toBe(0);

    // Chuyển về cá nhân (mặc định): nguồn không việc nào dùng vẫn giữ, bỏ khỏi danh sách chia sẻ nhóm đã xóa
    const keepTeamId = await newTeam('Nhóm thử giữ');
    const otherTeamId = await newTeam('Nhóm được chia sẻ');
    const sourceE = await addSource(owner.cookie, keepTeamId, 'E');
    await call(owner.cookie, 'put', `${sourcePath(sourceE.id)}/shares`).send({ teamIds: [otherTeamId] }).expect(200);
    await call(owner.cookie, 'delete', teamPath(otherTeamId)).expect(204);
    expect(await prisma.sourceShare.count({ where: { sourceId: sourceE.id } })).toBe(0);
    await call(owner.cookie, 'delete', teamPath(keepTeamId)).expect(204);
    expect((await prisma.source.findUniqueOrThrow({ where: { id: sourceE.id } })).teamId).toBe(personalTeamId(owner.userId));
  });
});
