/* Test nhóm API sources, files (6a, 6b): Kho nguồn, Nguồn của tôi (cột Tệp gốc, thẻ Dung lượng nguồn), trang nguồn, thêm, sửa nguồn (multipart), tệp gốc, Mất tệp, Tệp đã sửa.
   Cần database đã migrate và seed (nguồn mẫu của Phòng Đào tạo t1, Cộng tác viên t2). Nguồn thêm trong test thì xóa khi xong. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  EMPTY_RICH_TEXT_DOC,
  FILE_MESSAGES,
  SOURCE_FORM_PARTS,
  SOURCE_MESSAGES,
  SourceDetailSchema,
  SourceIssuersResponseSchema,
  SourcePageResponseSchema,
  SourceStorageResponseSchema,
  TEAM_PERMISSION_MESSAGES,
  fileContentPath,
  listQueryParams,
  plainTextToRichText,
  sourcePath,
  teamSourcesPath,
  teamSourcesStoragePath,
  type CreateSourceRequest,
  type ListQuery,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { loginAs } from './test-users';

/** Lần hỏi trang mặc định: trang 1, chưa tìm, sắp xếp, lọc. */
const FIRST_PAGE: ListQuery = { page: 1, pageSize: 50, search: '', sort: [], filters: { join: 'and', children: [] } };

/** Tên nguồn thêm trong test (xóa khi xong). */
const TEST_TITLE = 'Nguồn thử 6a';

describe('sources', () => {
  let app: INestApplication;

  /**
   * Gọi một đường dẫn (sau /api) đã gắn cookie.
   * @returns  request Supertest
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Một trang nguồn đã kiểm schema.
   * @param path  đường dẫn danh sách
   * @returns     trang nguồn
   */
  const sourcesPage = async (cookie: string, path: string, listQuery: Partial<ListQuery> = {}) =>
    SourcePageResponseSchema.parse((await call(cookie, 'get', `${path}?${new URLSearchParams(listQueryParams({ ...FIRST_PAGE, ...listQuery }))}`).expect(200)).body);

  /**
   * Gửi form thêm / sửa nguồn (multipart).
   * @param file  tệp gốc [tên, nội dung]; không gửi: null
   * @returns     request Supertest
   */
  const sendSource = (cookie: string, method: 'post' | 'put', path: string, sourceInput: object, file: [string, string] | null) => {
    const sending = call(cookie, method, path).field(SOURCE_FORM_PARTS.source, JSON.stringify(sourceInput));
    return file ? sending.attach(SOURCE_FORM_PARTS.file, Buffer.from(file[1]), file[0]) : sending;
  };

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    const prisma = app.get(PrismaService);
    const added = await prisma.source.findMany({ where: { title: { startsWith: TEST_TITLE } }, select: { id: true, fileId: true } });
    await prisma.source.deleteMany({ where: { id: { in: added.map((source) => source.id) } } });
    await prisma.fileObject.deleteMany({ where: { id: { in: added.map((source) => source.fileId) } } });
    await app.close();
  });

  it('Kho nguồn: nguồn của nhóm, ngày ban hành mới trước; tìm trong tóm tắt, theo đuôi tệp; lọc theo loại; không có quyền nguồn thì 403', async () => {
    const viewer = await loginAs(app, 'u4');
    const page = await sourcesPage(viewer, teamSourcesPath('t1'));
    expect(page.total).toBe(13);
    expect(page.sources[0]!.id).toBe('s13');
    expect(page.sources.every((source) => source.team.id === 't1' && !source.canEdit)).toBe(true);
    // Mất tệp (s10); Tệp đã sửa (s11) đã ghi từ trước
    expect(page.sources.find((source) => source.id === 's10')!.file.missing).toBe(true);
    expect(page.sources.find((source) => source.id === 's11')!.file.changedAt).not.toBeNull();

    expect((await sourcesPage(viewer, teamSourcesPath('t1'), { search: 'phong may thi' })).sources.map((source) => source.id)).toEqual(['s10']);
    expect((await sourcesPage(viewer, teamSourcesPath('t1'), { search: 'xlsx' })).sources.map((source) => source.id)).toEqual(['s11']);
    const audio = await sourcesPage(viewer, teamSourcesPath('t1'), { filters: { join: 'and', children: [{ fieldKey: 'type', operator: 'equals', value: 'audio', from: '', to: '' }] } });
    expect(audio.sources.map((source) => source.id).sort()).toEqual(['s12', 's13', 's2', 's5', 's7']);

    // Cột Tệp gốc: Mất tệp, Tệp đã sửa; Tải lên gồm cả nguồn mất tệp; ô tìm không tìm chữ "Tải lên"
    const byStore = async (value: string) =>
      (await sourcesPage(viewer, teamSourcesPath('t1'), { filters: { join: 'and', children: [{ fieldKey: 'store', operator: 'equals', value, from: '', to: '' }] } })).sources.map(
        (source) => source.id,
      );
    expect(await byStore('lost')).toEqual(['s10']);
    expect(await byStore('edited')).toEqual(['s11']);
    expect(await byStore('upload')).toHaveLength(13);
    expect((await sourcesPage(viewer, teamSourcesPath('t1'), { search: 'tải lên' })).total).toBe(0);
    expect((await sourcesPage(viewer, teamSourcesPath('t1'), { sort: [{ id: 'store', desc: false }] })).total).toBe(13);

    // Thẻ Dung lượng nguồn: tệp mất không tính dung lượng, chỉ đếm
    const storage = SourceStorageResponseSchema.parse((await call(viewer, 'get', teamSourcesStoragePath('t1')).expect(200)).body);
    expect(storage).toMatchObject({ sourceCount: 13, fileCount: 13, lostCount: 1 });
    expect(storage.types.audio.sources).toBe(5);
    expect(storage.size).toBe(storage.types.text.size + storage.types.audio.size + storage.types.image.size);
    await call(await loginAs(app, 'u7'), 'get', teamSourcesStoragePath('t2')).expect(403);

    // Cộng tác viên (u7): không có quyền nguồn ở t2; người ngoài nhóm: 404
    expect((await call(await loginAs(app, 'u7'), 'get', teamSourcesPath('t2')).expect(403)).body.message).toBe(TEAM_PERMISSION_MESSAGES.sources);
    await call(viewer, 'get', teamSourcesPath('t2')).expect(404);
  });

  it('Nguồn của tôi: mọi nhóm mình vào được Kho nguồn; trang nguồn, tệp gốc theo quyền', async () => {
    const coordinator = await loginAs(app, 'u1');
    const mine = await sourcesPage(coordinator, '/sources/mine');
    expect(mine.sources.map((source) => source.team.id).sort()).toContain('t2');
    expect(mine.filterOptions.team?.map((option) => option.label)).toEqual(expect.arrayContaining(['Phòng Đào tạo', 'Cộng tác viên']));
    expect(SourceStorageResponseSchema.parse((await call(coordinator, 'get', '/sources/mine/storage').expect(200)).body).sourceCount).toBe(mine.total);

    // Người chỉ có quyền ở nhóm khác: không thấy nguồn của t2
    const member = await loginAs(app, 'u4');
    expect((await sourcesPage(member, '/sources/mine')).sources.some((source) => source.team.id === 't2')).toBe(false);
    expect((await call(member, 'get', sourcePath('s20')).expect(404)).body.message).toBe(SOURCE_MESSAGES[404]);

    const detail = SourceDetailSchema.parse((await call(member, 'get', sourcePath('s1')).expect(200)).body);
    expect(detail).toMatchObject({ title: 'Kết luận họp giao ban phòng tuần 48', type: 'text', file: { id: 'df1', missing: false, changedAt: null } });
    const content = await call(member, 'get', fileContentPath('df1')).buffer(true).expect(200);
    expect(content.headers['content-type']).toBe('application/pdf');
    expect((await call(member, 'get', fileContentPath('df7')).expect(404)).body.message).toBe(FILE_MESSAGES.missing);
    expect((await call(member, 'get', fileContentPath('df14')).expect(404)).body.message).toBe(FILE_MESSAGES.notFound);
  });

  it('thêm, sửa nguồn: kiểm ô, quyền Thêm, sửa nguồn; loại theo tệp; thay tệp; chủ thể gợi ý', async () => {
    const editor = await loginAs(app, 'u3');
    const sourceInput: CreateSourceRequest = { teamId: 't1', title: TEST_TITLE, issuer: 'Khoa Luật Hình sự', date: '2026-12-05T09:00', summary: plainTextToRichText('Tóm tắt thử') };

    // Thiếu tệp, tệp sai định dạng: 422; Chuyên viên (chỉ Xem nguồn): 403; nhóm không có quyền nguồn: 404
    expect((await sendSource(editor, 'post', '/sources', sourceInput, null).expect(422)).body.message).toBe(SOURCE_MESSAGES.fileRequired);
    expect((await sendSource(editor, 'post', '/sources', sourceInput, ['ghi-chu.txt', 'x']).expect(422)).body.message).toBe(SOURCE_MESSAGES.fileType('ghi-chu.txt'));
    expect((await sendSource(editor, 'post', '/sources', { ...sourceInput, title: ' ' }, ['a.pdf', 'x']).expect(422)).body.message).toBe(SOURCE_MESSAGES.titleRequired);
    expect((await sendSource(await loginAs(app, 'u4'), 'post', '/sources', sourceInput, ['a.pdf', 'x']).expect(403)).body.message).toBe(SOURCE_MESSAGES[403]);
    await sendSource(editor, 'post', '/sources', { ...sourceInput, teamId: 't2' }, ['a.pdf', 'x']).expect(404);

    // Thêm: tên tệp có dấu giữ nguyên, loại theo tệp
    const created = SourceDetailSchema.parse((await sendSource(editor, 'post', '/sources', sourceInput, ['Biên bản họp.m4a', 'am thanh']).expect(201)).body);
    expect(created).toMatchObject({ team: { id: 't1' }, type: 'audio', issuer: 'Khoa Luật Hình sự', file: { name: 'Biên bản họp.m4a', size: 8, missing: false }, canEdit: true });
    const issuers = SourceIssuersResponseSchema.parse((await call(editor, 'get', '/sources/issuers').expect(200)).body).issuers;
    expect(issuers.slice(0, 3)).toEqual(['Ban giám hiệu', 'Trưởng phòng Đào tạo', 'Phòng Đào tạo']);
    expect(issuers).toContain('Khoa Luật Hình sự');

    // Sửa không gửi tệp: giữ tệp; gửi tệp: thay tệp, loại tính lại, tệp cũ không còn
    const edit = { title: `${TEST_TITLE} (sửa)`, issuer: 'Phòng Đào tạo', date: '2026-12-06T10:00', summary: EMPTY_RICH_TEXT_DOC };
    const kept = SourceDetailSchema.parse((await sendSource(editor, 'put', sourcePath(created.id), edit, null).expect(200)).body);
    expect(kept).toMatchObject({ title: edit.title, date: edit.date, file: { id: created.file.id } });
    const replaced = SourceDetailSchema.parse((await sendSource(editor, 'put', sourcePath(created.id), edit, ['bang.xlsx', 'bang tinh']).expect(200)).body);
    expect(replaced.type).toBe('text');
    expect(replaced.file.id).not.toBe(created.file.id);
    await call(editor, 'get', fileContentPath(created.file.id)).expect(404);
    expect((await call(editor, 'get', fileContentPath(replaced.file.id)).expect(200)).headers['content-length']).toBe('9');

    // Chuyên viên không sửa được
    await sendSource(await loginAs(app, 'u4'), 'put', sourcePath(created.id), edit, null).expect(403);
  });

  it('nguồn cá nhân: Thuộc nhóm null là nhóm cá nhân, chỉ mình thấy', async () => {
    const owner = await loginAs(app, 'u5');
    const created = SourceDetailSchema.parse(
      (
        await sendSource(owner, 'post', '/sources', { teamId: null, title: `${TEST_TITLE} cá nhân`, issuer: 'Tôi', date: '2026-12-05T09:00', summary: EMPTY_RICH_TEXT_DOC }, [
          'anh.png',
          'png',
        ]).expect(201)
      ).body,
    );
    expect(created.team).toMatchObject({ personal: true, name: SOURCE_MESSAGES.personalTeam });
    expect((await sourcesPage(owner, '/sources/mine', { search: `${TEST_TITLE} cá nhân` })).sources.map((source) => source.id)).toEqual([created.id]);
    await call(await loginAs(app, 'u4'), 'get', sourcePath(created.id)).expect(404);
  });
});
