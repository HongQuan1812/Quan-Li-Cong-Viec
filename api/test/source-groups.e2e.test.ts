/* Test nhóm API source-groups (6g1): Tổ hợp nguồn ở Kho nguồn, Nguồn của tôi (tìm, lọc), trang tổ hợp (Lịch sử), thêm, sửa (nguồn, tệp riêng; multipart), chia sẻ;
   xem được tổ hợp thì xem được nguồn, tệp trong tổ hợp; trang nguồn có mục Tổ hợp, Lịch sử Đưa vào tổ hợp; thẻ Dung lượng nguồn có phần Tổ hợp.
   Cần database đã migrate và seed (tổ hợp mẫu g1–g4 của Phòng Đào tạo t1). Tổ hợp, nhóm, tài khoản thêm trong test thì xóa khi xong. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  EMPTY_RICH_TEXT_DOC,
  FILE_MESSAGES,
  SOURCE_GROUP_FORM_PARTS,
  SOURCE_GROUP_MESSAGES,
  SOURCE_MESSAGES,
  SourceDetailSchema,
  SourceGroupDetailSchema,
  SourceGroupPageResponseSchema,
  SourceStorageResponseSchema,
  TeamSchema,
  fileContentPath,
  listQueryParams,
  sourceGroupPath,
  sourceGroupSharesPath,
  sourcePath,
  teamSourceGroupsPath,
  teamSourcesStoragePath,
  type ListFilter,
  type ListQuery,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { FileStorageService } from '../src/files/file-storage.service';
import { createTestApp } from './create-test-app';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Lần hỏi trang mặc định: trang 1, chưa tìm, sắp xếp, lọc. */
const FIRST_PAGE: ListQuery = { page: 1, pageSize: 50, search: '', sort: [], filters: { join: 'and', children: [] } };

/** Tên tổ hợp thêm trong test (xóa khi xong). */
const TEST_TITLE = 'Tổ hợp thử 6g';

/** Đầu email các tài khoản thử của tệp test này. */
const TEST_EMAIL_PREFIX = 'test-6g-';

describe('source-groups', () => {
  let app: INestApplication;

  /**
   * Gọi một đường dẫn (sau /api) đã gắn cookie.
   * @returns  request Supertest
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Một trang tổ hợp đã kiểm schema.
   * @param path  đường dẫn danh sách
   * @returns     trang tổ hợp
   */
  const groupsPage = async (cookie: string, path: string, listQuery: Partial<ListQuery> = {}) =>
    SourceGroupPageResponseSchema.parse((await call(cookie, 'get', `${path}?${new URLSearchParams(listQueryParams({ ...FIRST_PAGE, ...listQuery }))}`).expect(200)).body);

  /**
   * Bộ lọc một điều kiện "=".
   * @returns  nhóm lọc
   */
  const equals = (fieldKey: string, value: string): ListQuery['filters'] => ({
    join: 'and',
    children: [{ fieldKey, operator: 'equals', value, from: '', to: '' } satisfies ListFilter],
  });

  /**
   * Gửi form thêm / sửa tổ hợp (multipart).
   * @param files  tệp riêng mới [tên, nội dung]
   * @returns      request Supertest
   */
  const sendGroup = (cookie: string, method: 'post' | 'put', path: string, groupInput: object, files: [string, string][] = []) =>
    files.reduce(
      (sending, [name, content]) => sending.attach(SOURCE_GROUP_FORM_PARTS.files, Buffer.from(content), name),
      call(cookie, method, path).field(SOURCE_GROUP_FORM_PARTS.group, JSON.stringify(groupInput)),
    );

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    const prisma = app.get(PrismaService);
    const groups = await prisma.sourceGroup.findMany({ where: { title: { startsWith: TEST_TITLE } }, include: { files: { include: { file: true } } } });
    const storage = app.get(FileStorageService);
    await Promise.all(groups.flatMap((group) => group.files.map(({ file }) => storage.remove(file.storagePath ?? ''))));
    await prisma.fileObject.deleteMany({ where: { id: { in: groups.flatMap((group) => group.files.map(({ fileId }) => fileId)) } } });
    await prisma.sourceGroup.deleteMany({ where: { id: { in: groups.map((group) => group.id) } } });
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('Kho nguồn: tổ hợp của nhóm, mới tạo trước; tìm theo tên nguồn; lọc Tệp riêng, Trích việc; thẻ Dung lượng có phần Tổ hợp', async () => {
    const viewer = await loginAs(app, 'u4');
    const page = await groupsPage(viewer, teamSourceGroupsPath('t1'));
    expect(page.groups.map((group) => group.id)).toEqual(['g4', 'g3', 'g1', 'g2']);
    expect(page.groups.every((group) => group.team.id === 't1' && !group.canEdit && !group.viaShare)).toBe(true);
    const g3 = page.groups.find((group) => group.id === 'g3')!;
    expect(g3.sources.map((source) => source.id)).toEqual(['s5', 's1', 's11']);
    expect(page.groups.find((group) => group.id === 'g4')!.files).toEqual([expect.objectContaining({ id: 'tf1', missing: true }), expect.objectContaining({ id: 'dg5', missing: false })]);

    expect((await groupsPage(viewer, teamSourceGroupsPath('t1'), { search: 'phân công tuần 48' })).groups.map((group) => group.id)).toEqual(['g3', 'g1']);
    expect((await groupsPage(viewer, teamSourceGroupsPath('t1'), { filters: equals('files', 'lost') })).groups.map((group) => group.id)).toEqual(['g4']);
    expect((await groupsPage(viewer, teamSourceGroupsPath('t1'), { filters: equals('files', 'none') })).total).toBe(3);
    // Trích việc chỉ tính việc mình xem được: u4 không thấy việc 10 (thuộc g4), người theo dõi u2 thấy
    expect((await groupsPage(viewer, teamSourceGroupsPath('t1'), { filters: equals('extract', 'done') })).groups.map((group) => group.id)).toEqual(['g1']);
    expect((await groupsPage(await loginAs(app, 'u2'), teamSourceGroupsPath('t1'), { filters: equals('extract', 'done') })).groups.map((group) => group.id)).toEqual(['g4', 'g1']);

    const storage = SourceStorageResponseSchema.parse((await call(viewer, 'get', teamSourcesStoragePath('t1')).expect(200)).body);
    expect(storage).toMatchObject({ groupCount: 4, privateFiles: { files: 1, size: 0 } });

    // Không có quyền nguồn ở t2: 403; không ở nhóm: 404
    await call(await loginAs(app, 'u7'), 'get', teamSourceGroupsPath('t2')).expect(403);
    await call(viewer, 'get', teamSourceGroupsPath('t2')).expect(404);
  });

  it('trang tổ hợp: Lịch sử (tạo, thêm nguồn, gắn vào việc); tệp riêng mất; trang nguồn có mục Tổ hợp, Đưa vào tổ hợp', async () => {
    const viewer = await loginAs(app, 'u4');
    const g1 = SourceGroupDetailSchema.parse((await call(viewer, 'get', sourceGroupPath('g1')).expect(200)).body);
    expect(g1).toMatchObject({ title: 'Giao ban phòng tuần 48', taskCount: 2, extract: 'done', taskTeamId: 't1' });
    expect(g1.history.map((event) => event.kind)).toEqual(['create', 'addSource', 'addSource', 'link', 'link']);
    expect(g1.history[1]!.source).toEqual({ id: 's1', title: 'Kết luận họp giao ban phòng tuần 48' });

    expect((await call(viewer, 'get', fileContentPath('tf1')).expect(404)).body.message).toBe(FILE_MESSAGES.missing);
    expect((await call(await loginAs(app, 'u7'), 'get', sourceGroupPath('g1')).expect(404)).body.message).toBe(SOURCE_GROUP_MESSAGES[404]);
    await call(await loginAs(app, 'u7'), 'get', fileContentPath('tf1')).expect(404);

    const s1 = SourceDetailSchema.parse((await call(viewer, 'get', sourcePath('s1')).expect(200)).body);
    expect(s1.groups).toEqual([
      { id: 'g3', title: 'Giao ban phòng tháng 11', sourceCount: 3 },
      { id: 'g1', title: 'Giao ban phòng tuần 48', sourceCount: 2 },
    ]);
    expect(s1.history.filter((event) => event.kind === 'group').map((event) => event.group!.id)).toEqual(['g1', 'g3']);
  });

  it('thêm, sửa tổ hợp: kiểm ô, quyền Thêm, sửa nguồn, nguồn dùng được; tệp riêng thêm, bỏ', async () => {
    const editor = await loginAs(app, 'u3');
    const groupInput = { teamId: 't1', title: `${TEST_TITLE} sửa`, description: EMPTY_RICH_TEXT_DOC, sourceIds: ['s2', 's3'] };
    expect((await sendGroup(editor, 'post', '/source-groups', { ...groupInput, title: ' ' }).expect(422)).body.message).toBe(SOURCE_GROUP_MESSAGES.titleRequired);
    expect((await sendGroup(editor, 'post', '/source-groups', { ...groupInput, sourceIds: ['s20'] }).expect(422)).body.message).toBe(SOURCE_GROUP_MESSAGES.sourceNotAllowed);
    expect((await sendGroup(editor, 'post', '/source-groups', groupInput, [['a.txt', 'x']]).expect(422)).body.message).toBe(SOURCE_MESSAGES.fileType('a.txt'));
    expect((await sendGroup(await loginAs(app, 'u4'), 'post', '/source-groups', groupInput).expect(403)).body.message).toBe(SOURCE_GROUP_MESSAGES[403]);

    const created = SourceGroupDetailSchema.parse(
      (
        await sendGroup(editor, 'post', '/source-groups', groupInput, [
          ['ảnh tin nhắn.png', 'png'],
          ['ghi chú.pdf', 'pdf'],
        ]).expect(201)
      ).body,
    );
    expect(created.sources.map((source) => source.id)).toEqual(['s2', 's3']);
    expect(created.files.map((file) => file.name)).toEqual(['ảnh tin nhắn.png', 'ghi chú.pdf']);
    expect(created.history.map((event) => [event.kind, event.fileCount])).toEqual([
      ['create', 0],
      ['addSource', 0],
      ['addSource', 0],
      ['addFiles', 2],
    ]);
    expect(created.canEdit).toBe(true);
    await call(editor, 'get', fileContentPath(created.files[0]!.id)).expect(200);

    // Sửa: bỏ s2, thêm s1; bỏ tệp đầu (xóa tệp), thêm một tệp
    const [removed, kept] = created.files;
    const edited = SourceGroupDetailSchema.parse(
      (
        await sendGroup(editor, 'put', sourceGroupPath(created.id), { title: `${TEST_TITLE} đã sửa`, description: EMPTY_RICH_TEXT_DOC, sourceIds: ['s3', 's1'], keepFileIds: [kept!.id] }, [
          ['bảng.xlsx', 'xlsx'],
        ]).expect(200)
      ).body,
    );
    expect(edited.sources.map((source) => source.id)).toEqual(['s3', 's1']);
    expect(edited.files.map((file) => file.name)).toEqual(['ghi chú.pdf', 'bảng.xlsx']);
    expect(edited.history.filter((event) => event.kind === 'addFiles')).toHaveLength(2);
    await call(editor, 'get', fileContentPath(removed!.id)).expect(404);
    expect((await call(editor, 'put', sourceGroupPath(created.id)).field(SOURCE_GROUP_FORM_PARTS.group, '{').expect(422)).body.message).toBe(SOURCE_GROUP_MESSAGES[422]);
    expect(
      (await sendGroup(editor, 'put', sourceGroupPath(created.id), { title: 'x', description: EMPTY_RICH_TEXT_DOC, sourceIds: [], keepFileIds: ['tf1'] }).expect(422)).body.message,
    ).toBe(SOURCE_GROUP_MESSAGES.fileNotInGroup);
    await sendGroup(await loginAs(app, 'u4'), 'put', sourceGroupPath(created.id), { title: 'x', description: EMPTY_RICH_TEXT_DOC }).expect(403);
  });

  it('chia sẻ tổ hợp: nhóm được chia sẻ thấy ở Kho nguồn, chỉ xem; xem được nguồn, tệp trong tổ hợp; tổ hợp cá nhân chỉ mình thấy', async () => {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const team = TeamSchema.parse(
      (
        await call(owner.cookie, 'post', '/teams')
          .send({ name: 'Nhóm thử tổ hợp', tag: `G${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false })
          .expect(201)
      ).body,
    );
    const editor = await loginAs(app, 'u3');
    const created = SourceGroupDetailSchema.parse(
      (await sendGroup(editor, 'post', '/source-groups', { teamId: 't1', title: `${TEST_TITLE} chia sẻ`, description: EMPTY_RICH_TEXT_DOC, sourceIds: ['s1'] }, [['tệp.pdf', 'pdf']]).expect(201))
        .body,
    );
    await call(owner.cookie, 'get', sourceGroupPath(created.id)).expect(404);
    await call(owner.cookie, 'get', sourcePath('s1')).expect(404);

    // u4 không có Chia sẻ nguồn ở t1
    await call(await loginAs(app, 'u4'), 'put', sourceGroupSharesPath(created.id)).send({ teamIds: [team.id] }).expect(403);

    // Chỉ chia sẻ được cho nhóm mình đang ở: u1 chưa vào nhóm thử (dù công khai) thì bỏ qua; vào rồi thì chia sẻ được
    const sharer = await loginAs(app, 'u1');
    const notMember = SourceGroupDetailSchema.parse((await call(sharer, 'put', sourceGroupSharesPath(created.id)).send({ teamIds: [team.id] }).expect(200)).body);
    expect(notMember.shared).toEqual([]);
    const prisma = app.get(PrismaService);
    const teamRole = await prisma.role.findFirstOrThrow({ where: { teamId: team.id } });
    await prisma.member.create({ data: { teamId: team.id, userId: 'u1', roleId: teamRole.id } });
    const shared = SourceGroupDetailSchema.parse((await call(sharer, 'put', sourceGroupSharesPath(created.id)).send({ teamIds: [team.id] }).expect(200)).body);
    expect(shared.shared.map((one) => one.id)).toEqual([team.id]);

    const inTeam = await groupsPage(owner.cookie, teamSourceGroupsPath(team.id), { filters: equals('owner', 'shared') });
    expect(inTeam.groups.map((group) => group.id)).toEqual([created.id]);
    const seen = SourceGroupDetailSchema.parse((await call(owner.cookie, 'get', sourceGroupPath(created.id)).expect(200)).body);
    expect(seen).toMatchObject({ viaShare: true, canEdit: false, canShare: false, taskTeamId: team.id });
    expect(SourceDetailSchema.parse((await call(owner.cookie, 'get', sourcePath('s1')).expect(200)).body)).toMatchObject({ viaShare: true, canEdit: false });
    await call(owner.cookie, 'get', fileContentPath('df1')).expect(200);
    await call(owner.cookie, 'get', fileContentPath(created.files[0]!.id)).expect(200);
    await sendGroup(owner.cookie, 'put', sourceGroupPath(created.id), { title: 'x', description: EMPTY_RICH_TEXT_DOC }).expect(403);

    // Tổ hợp cá nhân: Thuộc nhóm null, chỉ mình thấy
    const personal = SourceGroupDetailSchema.parse(
      (await sendGroup(owner.cookie, 'post', '/source-groups', { teamId: null, title: `${TEST_TITLE} cá nhân`, description: EMPTY_RICH_TEXT_DOC }).expect(201)).body,
    );
    expect(personal.team).toMatchObject({ personal: true, name: SOURCE_MESSAGES.personalTeam });
    expect((await groupsPage(owner.cookie, '/source-groups/mine', { search: `${TEST_TITLE} cá nhân` })).groups.map((group) => group.id)).toEqual([personal.id]);
    await call(editor, 'get', sourceGroupPath(personal.id)).expect(404);
  });
});
