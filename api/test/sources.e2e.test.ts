/* Test nhóm API sources, files (6a, 6b, 6c, 6d): Kho nguồn, Nguồn của tôi (cột Tệp gốc, thẻ Dung lượng nguồn), trang nguồn, thêm, sửa nguồn (multipart), tệp gốc, Mất tệp, Tệp đã sửa (Đã kiểm tra), chia sẻ nguồn, transcript.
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
  SourceShareTeamsResponseSchema,
  SourceStorageResponseSchema,
  TEAM_PERMISSION_MESSAGES,
  fileCheckPath,
  fileContentPath,
  FileCheckStateSchema,
  SourceFileSchema,
  listQueryParams,
  plainTextToRichText,
  sourcePath,
  sourceSharesPath,
  sourceTranscriptPath,
  teamSourcesPath,
  teamSourcesStoragePath,
  type CreateSourceRequest,
  type ListQuery,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Lần hỏi trang mặc định: trang 1, chưa tìm, sắp xếp, lọc. */
const FIRST_PAGE: ListQuery = { page: 1, pageSize: 50, search: '', sort: [], filters: { join: 'and', children: [] } };

/** Nhóm riêng tư tạo trong test, không ai ở (xóa khi xong). */
const PRIVATE_TEAM_ID = 'test-6c-rieng-tu';

/** Tên nguồn thêm trong test (xóa khi xong). */
const TEST_TITLE = 'Nguồn thử 6a';

describe('sources', () => {
  let app: INestApplication;

  /**
   * Gọi một đường dẫn (sau /api) đã gắn cookie.
   * @returns  request Supertest
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put' | 'delete', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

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
    await prisma.team.deleteMany({ where: { id: PRIVATE_TEAM_ID } });
    await prisma.sourceShare.deleteMany({ where: { sourceId: 's1' } });
    await deleteTestUsers(app, 'thu-kiem-tra-tep-');
    await app.close();
  });

  it('Kho nguồn: nguồn của nhóm, ngày ban hành mới trước; tìm trong tóm tắt, theo đuôi tệp; lọc theo loại; không có quyền nguồn thì 403', async () => {
    const viewer = await loginAs(app, 'u4');
    const page = await sourcesPage(viewer, teamSourcesPath('t1'));
    expect(page.total).toBe(16);
    expect(page.sources[0]!.id).toBe('sd1');
    expect(page.sources.every((source) => source.team.id === 't1' && !source.canEdit)).toBe(true);
    // Mất tệp (s10); Tệp đã sửa (s11) đã ghi từ trước
    expect(page.sources.find((source) => source.id === 's10')!.file.missing).toBe(true);
    expect(page.sources.find((source) => source.id === 's11')!.file.changedAt).not.toBeNull();

    expect((await sourcesPage(viewer, teamSourcesPath('t1'), { search: 'phong may thi' })).sources.map((source) => source.id)).toEqual(['s10']);
    expect((await sourcesPage(viewer, teamSourcesPath('t1'), { search: 'xlsx' })).sources.map((source) => source.id)).toEqual(['s11']);
    const audio = await sourcesPage(viewer, teamSourcesPath('t1'), { filters: { join: 'and', children: [{ fieldKey: 'type', operator: 'equals', value: 'audio', from: '', to: '' }] } });
    expect(audio.sources.map((source) => source.id).sort()).toEqual(['s12', 's13', 's2', 's5', 's7']);
    const video = await sourcesPage(viewer, teamSourcesPath('t1'), { filters: { join: 'and', children: [{ fieldKey: 'type', operator: 'equals', value: 'video', from: '', to: '' }] } });
    expect(video.sources.map((source) => [source.id, source.type])).toEqual([['s14', 'video']]);

    // Cột Tệp gốc: Mất tệp, Tệp đã sửa; Tải lên gồm cả nguồn mất tệp; ô tìm không tìm chữ "Tải lên"
    const byStore = async (value: string) =>
      (await sourcesPage(viewer, teamSourcesPath('t1'), { filters: { join: 'and', children: [{ fieldKey: 'store', operator: 'equals', value, from: '', to: '' }] } })).sources.map(
        (source) => source.id,
      );
    expect((await byStore('lost')).sort()).toEqual(['s10', 'sd2']);
    expect((await byStore('edited')).sort()).toEqual(['s11', 'sd1']);
    expect(await byStore('upload')).toHaveLength(14);
    expect((await byStore('drive')).sort()).toEqual(['sd1', 'sd2']);
    expect((await sourcesPage(viewer, teamSourcesPath('t1'), { search: 'tải lên' })).total).toBe(0);
    expect((await sourcesPage(viewer, teamSourcesPath('t1'), { sort: [{ id: 'store', desc: false }] })).total).toBe(16);

    // Thẻ Dung lượng nguồn: tệp mất không tính dung lượng, chỉ đếm; tính cả tệp riêng của tổ hợp (g4: tf1 đã mất)
    const storage = SourceStorageResponseSchema.parse((await call(viewer, 'get', teamSourcesStoragePath('t1')).expect(200)).body);
    expect(storage).toMatchObject({ sourceCount: 16, groupCount: 4, fileCount: 18, lostCount: 3 });
    expect(storage.types.audio.sources).toBe(5);
    expect(storage.types.video.sources).toBe(1);
    expect(storage.size).toBe(storage.types.text.size + storage.types.audio.size + storage.types.video.size + storage.types.image.size + storage.privateFiles.size);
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
    const sourceInput: CreateSourceRequest = { teamId: 't1', sharedTeamIds: [], title: TEST_TITLE, issuer: 'Khoa Luật Hình sự', date: '2026-12-05T09:00', summary: plainTextToRichText('Tóm tắt thử'), transcript: '', drive: null, tags: [] };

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
    // chỉ các chủ thể đã nhập ở nguồn mình xem được, mỗi chủ thể một lần (không có danh sách có sẵn)
    expect(new Set(issuers).size).toBe(issuers.length);
    expect(issuers).toContain('Phòng Đào tạo và các khoa');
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

  it('chia sẻ nguồn: Kho nguồn, Nguồn của tôi gồm nguồn được chia sẻ; nhóm được chia sẻ chỉ xem; giữ nhóm riêng tư mình không thấy', async () => {
    // s4 của Phòng Đào tạo chia sẻ cho Cộng tác viên: ở Kho nguồn t2, lọc Thuộc
    const coordinator = await loginAs(app, 'u1');
    const shared = await sourcesPage(coordinator, teamSourcesPath('t2'), { filters: { join: 'and', children: [{ fieldKey: 'owner', operator: 'equals', value: 'shared', from: '', to: '' }] } });
    expect(shared.sources.map((source) => source.id)).toEqual(['s4']);
    expect(shared.sources[0]).toMatchObject({ team: { id: 't1' }, shared: [{ id: 't2', name: 'Cộng tác viên' }], viaShare: false, canShare: true });
    const own = await sourcesPage(coordinator, teamSourcesPath('t2'), { filters: { join: 'and', children: [{ fieldKey: 'owner', operator: 'equals', value: 'own', from: '', to: '' }] } });
    expect(own.sources.some((source) => source.id === 's4')).toBe(false);
    expect(SourceStorageResponseSchema.parse((await call(coordinator, 'get', teamSourcesStoragePath('t2')).expect(200)).body).sourceCount).toBe(own.total + 1);

    // Nguồn của tôi: không lặp nguồn; lọc Nhóm khớp cả nhóm được chia sẻ
    const mine = await sourcesPage(coordinator, '/sources/mine');
    expect(mine.sources.filter((source) => source.id === 's4')).toHaveLength(1);
    const ofTeam = await sourcesPage(coordinator, '/sources/mine', { filters: { join: 'and', children: [{ fieldKey: 'team', operator: 'equals', value: 't2', from: '', to: '' }] } });
    expect(ofTeam.sources.map((source) => source.id)).toContain('s4');

    // Nhóm chia sẻ được: chỉ nhóm mình đang ở (u5 chỉ ở t1); không có nhóm công khai mình chưa vào (t2, t3, t4), nhóm riêng tư, nhóm cá nhân
    const owner = await loginAs(app, 'u5');
    const prisma = app.get(PrismaService);
    await prisma.team.create({ data: { id: PRIVATE_TEAM_ID, name: 'Nhóm riêng 6c', createdById: 'u2', ownerId: 'u2' } });
    const shareTeams = SourceShareTeamsResponseSchema.parse((await call(owner, 'get', '/sources/share-teams').expect(200)).body).teams.map((team) => team.id);
    expect(shareTeams).toEqual(['t1']);

    // Nguồn cá nhân chia sẻ cho Phòng Đào tạo, t3 (công khai, chưa vào), nhóm riêng tư: bỏ nhóm không chia sẻ được
    const created = SourceDetailSchema.parse(
      (
        await sendSource(
          owner,
          'post',
          '/sources',
          { teamId: null, sharedTeamIds: ['t1', 't3', PRIVATE_TEAM_ID], title: `${TEST_TITLE} chia sẻ`, issuer: 'Tôi', date: '2026-12-05T09:00', summary: EMPTY_RICH_TEXT_DOC },
          ['chia-se.pdf', 'x'],
        ).expect(201)
      ).body,
    );
    expect(created.shared.map((team) => team.id)).toEqual(['t1']);

    // Người ở nhóm được chia sẻ (u4: Xem nguồn ở t1): thấy, mở tệp được; không sửa, không chia sẻ được
    const viewer = await loginAs(app, 'u4');
    const seen = SourceDetailSchema.parse((await call(viewer, 'get', sourcePath(created.id)).expect(200)).body);
    expect(seen).toMatchObject({ team: { personal: true, name: SOURCE_MESSAGES.personalTeamOf('Võ Quốc Huy') }, viaShare: true, canEdit: false, canShare: false });
    await call(viewer, 'get', fileContentPath(seen.file.id)).expect(200);
    expect((await call(viewer, 'put', sourceSharesPath(created.id)).send({ teamIds: [] }).expect(403)).body.message).toBe(SOURCE_MESSAGES.shareForbidden);
    await sendSource(viewer, 'put', sourcePath(created.id), { title: 'x', issuer: 'x', date: '2026-12-05T09:00', summary: EMPTY_RICH_TEXT_DOC }, null).expect(403);
    const inTeam = await sourcesPage(viewer, teamSourcesPath('t1'), { search: `${TEST_TITLE} chia sẻ` });
    expect(inTeam.sources.map((source) => source.id)).toEqual([created.id]);
    // Không ở nhóm nào được chia sẻ: 404
    await call(await loginAs(app, 'u7'), 'get', sourcePath(created.id)).expect(404);

    // Lưu chia sẻ (u3 ở t1, t2): bỏ tích là thôi chia sẻ; nhóm chưa vào (t4) không thêm được; nhóm riêng tư mình không ở đã được chia sẻ thì giữ, không trả tên
    await prisma.sourceShare.create({ data: { sourceId: 's1', teamId: PRIVATE_TEAM_ID } });
    const editor = await loginAs(app, 'u3');
    const saved = SourceDetailSchema.parse((await call(editor, 'put', sourceSharesPath('s1')).send({ teamIds: ['t4', 't2', 't1'] }).expect(200)).body);
    expect(saved.shared.map((team) => team.id)).toEqual(['t2']);
    expect((await prisma.sourceShare.findMany({ where: { sourceId: 's1' } })).map((share) => share.teamId).sort()).toEqual([PRIVATE_TEAM_ID, 't2'].sort());
    expect((await call(viewer, 'put', sourceSharesPath('s1')).send({ teamIds: [] }).expect(403)).body.message).toBe(SOURCE_MESSAGES.shareForbidden);
  });

  it('transcript: thêm kèm transcript (chỉ ghi âm, video); sửa, xóa ở trình xem cần Thêm, sửa nguồn; tệp loại khác 422', async () => {
    const editor = await loginAs(app, 'u3');
    const viewer = await loginAs(app, 'u4');

    // Nguồn mẫu: s2 có transcript, s12 chưa có
    expect(SourceDetailSchema.parse((await call(viewer, 'get', sourcePath('s2')).expect(200)).body).transcript).toMatch(/^\[00:00:00\] /);
    expect(SourceDetailSchema.parse((await call(viewer, 'get', sourcePath('s12')).expect(200)).body).transcript).toBeNull();

    // Thêm: ghi âm, video giữ transcript (bỏ khoảng trắng hai đầu), tệp khác bỏ transcript
    const sourceInput: CreateSourceRequest = { teamId: 't1', sharedTeamIds: [], title: TEST_TITLE, issuer: 'Phòng Đào tạo', date: '2026-12-05T09:00', summary: EMPTY_RICH_TEXT_DOC, transcript: ' [00:00:01] Chào. ', drive: null, tags: [] };
    const audio = SourceDetailSchema.parse((await sendSource(editor, 'post', '/sources', sourceInput, ['hop.m4a', 'x']).expect(201)).body);
    const text = SourceDetailSchema.parse((await sendSource(editor, 'post', '/sources', sourceInput, ['a.pdf', 'x']).expect(201)).body);
    const video = SourceDetailSchema.parse((await sendSource(editor, 'post', '/sources', sourceInput, ['hop.mp4', 'x']).expect(201)).body);
    expect([audio.transcript, video.transcript, text.transcript]).toEqual(['[00:00:01] Chào.', '[00:00:01] Chào.', null]);

    // Trình xem: Chuyên viên 403, trống 422, tệp loại khác 422; sửa rồi xóa
    const path = sourceTranscriptPath(audio.id);
    expect((await call(viewer, 'put', path).send({ transcript: '[00:00:02] Mới.' }).expect(403)).body.message).toBe(SOURCE_MESSAGES[403]);
    expect((await call(editor, 'put', path).send({ transcript: '  ' }).expect(422)).body.message).toBe(SOURCE_MESSAGES.transcriptEmpty);
    expect((await call(editor, 'put', sourceTranscriptPath(text.id)).send({ transcript: '[00:00:02] Mới.' }).expect(422)).body.message).toBe(SOURCE_MESSAGES.transcriptNotAllowed);
    expect(SourceDetailSchema.parse((await call(editor, 'put', path).send({ transcript: '[00:00:02] Mới.' }).expect(200)).body).transcript).toBe('[00:00:02] Mới.');
    expect(SourceDetailSchema.parse((await call(editor, 'delete', path).expect(200)).body).transcript).toBeNull();
  });

  it('Đã kiểm tra tệp đã sửa: người sửa được nguồn bỏ cảnh báo (lưu mã băm mới); chỉ xem 403; không xem được 404; mất tệp 404', async () => {
    const editor = await loginAs(app, 'u3');
    const viewer = await loginAs(app, 'u4');
    const outsider = (await createTestUser(app, 'thu-kiem-tra-tep-')).cookie;
    const prisma = app.get(PrismaService);
    const fileId = SourceDetailSchema.parse((await call(viewer, 'get', sourcePath('s11')).expect(200)).body).file.id;
    const before = await prisma.fileObject.findUniqueOrThrow({ where: { id: fileId } });
    try {
      // Bấm được không: người sửa được nguồn có, Chuyên viên không; người ngoài 404
      expect(FileCheckStateSchema.parse((await call(editor, 'get', fileCheckPath(fileId)).expect(200)).body).canCheck).toBe(true);
      expect(FileCheckStateSchema.parse((await call(viewer, 'get', fileCheckPath(fileId)).expect(200)).body).canCheck).toBe(false);
      expect((await call(viewer, 'put', fileCheckPath(fileId)).expect(403)).body.message).toBe(FILE_MESSAGES.checkForbidden);
      expect((await call(outsider, 'put', fileCheckPath(fileId)).expect(404)).body.message).toBe(FILE_MESSAGES.notFound);

      // Bỏ cảnh báo; đọc lại tệp không báo Tệp đã sửa nữa
      expect(SourceFileSchema.parse((await call(editor, 'put', fileCheckPath(fileId)).expect(200)).body).changedAt).toBeNull();
      await call(viewer, 'get', fileContentPath(fileId)).expect(200);
      expect(SourceDetailSchema.parse((await call(viewer, 'get', sourcePath('s11')).expect(200)).body).file.changedAt).toBeNull();

      // Mất tệp (s10): 404
      const lostId = SourceDetailSchema.parse((await call(editor, 'get', sourcePath('s10')).expect(200)).body).file.id;
      expect((await call(editor, 'put', fileCheckPath(lostId)).expect(404)).body.message).toBe(FILE_MESSAGES.missing);
    } finally {
      await prisma.fileObject.update({ where: { id: fileId }, data: { sha256: before.sha256, changedAt: before.changedAt } });
    }
  });
});
