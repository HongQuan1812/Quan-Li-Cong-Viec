/* Test tệp gốc của nguồn (7b), tệp riêng của tổ hợp (7c), tệp đính kèm của tin (8c) từ Google Drive, trang Tôi và rời nhóm (7d, 8c: đếm theo nhóm, Ngừng chia sẻ, chép tệp lên máy chủ): Picker (bản giả: tệp Drive mẫu; bản thật: token cho Google Picker), thêm / sửa nguồn với tệp Drive,
   đọc tệp qua máy chủ (export Google Docs), Mất tệp / Tệp đã sửa của Drive, cột Tệp gốc, thẻ Dung lượng, Bảo mật (docs 10, điểm 1, 4).
   Cần database đã migrate và seed (sd1: tệp đã sửa trên Drive, sd2: tệp đã xóa khỏi Drive, g4: tệp riêng dg5 trên Drive, p13: tệp pf24, pf25 trên Drive). Tài khoản, nguồn tạo trong test xóa khi xong. */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  DRIVE_MESSAGES,
  DriveAccountsResponseSchema,
  DrivePickerResponseSchema,
  TeamSchema,
  driveTeamSharePath,
  EMPTY_RICH_TEXT_DOC,
  POST_FORM_PARTS,
  PostPageResponseSchema,
  PostSchema,
  SOURCE_FORM_PARTS,
  SOURCE_GROUP_FORM_PARTS,
  SourceGroupDetailSchema,
  SourceDetailSchema,
  SourcePageResponseSchema,
  SourceStorageResponseSchema,
  driveFilePath,
  fileCheckPath,
  SourceFileSchema,
  drivePickerPath,
  fileContentPath,
  listQueryParams,
  postPath,
  sourceGroupPath,
  sourcePath,
  teamSourcesPath,
  teamSourcesStoragePath,
  teamPostsPath,
  type CreateSourceRequest,
  type DriveFileChoice,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { encryptToken } from '../src/google/google-token';
import { personalTeamId } from '../src/teams/personal-team';
import { FilesService } from '../src/files/files.service';
import { createTestApp } from './create-test-app';
import { TEST_GOOGLE_CLIENT_ID, TEST_GOOGLE_CLIENT_SECRET, useRealGoogle } from './google-test-helpers';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Email của các tài khoản test (xóa khi xong). */
const TEST_EMAIL_PREFIX = 'thu-drive-tep-';

/** Các ô của một nguồn thêm vào nhóm cá nhân, tệp từ Drive. */
const sourceInputOf = (drive: DriveFileChoice | null): CreateSourceRequest => ({
  teamId: null,
  sharedTeamIds: [],
  title: 'Nguồn thử Drive',
  issuer: 'Phòng Đào tạo',
  date: '2026-12-05T09:00',
  summary: EMPTY_RICH_TEXT_DOC,
  transcript: '',
  drive,
  tags: [],
});

/**
 * Gửi form thêm / sửa nguồn (multipart, không kèm tệp tải lên trừ khi có upload).
 * @param app     ứng dụng
 * @param cookie  cookie người gửi
 * @param method  post / put
 * @param path    '/sources' hoặc đường dẫn một nguồn
 * @param body    các ô
 * @param upload  tệp tải lên [tên, nội dung]; không gửi: null
 * @returns       request Supertest
 */
function sendSource(app: INestApplication, cookie: string, method: 'post' | 'put', path: string, body: object, upload: [string, string] | null = null) {
  const sending = request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie).field(SOURCE_FORM_PARTS.source, JSON.stringify(body));
  return upload ? sending.attach(SOURCE_FORM_PARTS.file, Buffer.from(upload[1]), upload[0]) : sending;
}

/**
 * Gửi hộp Đăng tin / Sửa tin (multipart, kèm tệp tải lên nếu có).
 * @param app        ứng dụng
 * @param cookie     cookie người gửi
 * @param method     post / put
 * @param path       '/posts' hoặc đường dẫn một tin
 * @param postInput  trường 'post'
 * @param upload     tệp tải lên [tên, nội dung]; không gửi: null
 * @returns          request Supertest
 */
function sendPost(app: INestApplication, cookie: string, method: 'post' | 'put', path: string, postInput: object, upload: [string, string] | null = null) {
  const sending = request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie).field(POST_FORM_PARTS.post, JSON.stringify(postInput));
  return upload ? sending.attach(POST_FORM_PARTS.files, Buffer.from(upload[1]), upload[0]) : sending;
}

/**
 * Một người thử đã kết nối một tài khoản Drive bản giả.
 * @param app  ứng dụng
 * @returns    cookie, id người dùng, id tài khoản
 */
async function userWithDrive(app: INestApplication) {
  const user = await createTestUser(app, TEST_EMAIL_PREFIX);
  const connected = await request(app.getHttpServer()).post('/api/drive/connect').set('Cookie', user.cookie).send({ email: 'thu.drive@gmail.com' }).expect(200);
  return { ...user, accountId: connected.body.account.id as string };
}

describe('Tệp Drive của nguồn, bản giả dev-google-drive', () => {
  let app: INestApplication;
  const call = (cookie: string, path: string) => request(app.getHttpServer()).get(`/api${path}`).set('Cookie', cookie);

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.get(FilesService).removeUnused();
    await app.close();
  });

  it('dữ liệu mẫu: sd1 tệp Drive đã sửa, sd2 tệp đã xóa khỏi Drive (Mất tệp, không có Mở trên Drive)', async () => {
    const viewer = await loginAs(app, 'u4');
    const page = SourcePageResponseSchema.parse(
      (await call(viewer, `${teamSourcesPath('t1')}?${new URLSearchParams(listQueryParams({ page: 1, pageSize: 50, search: '', sort: [], filters: { join: 'and', children: [{ fieldKey: 'store', operator: 'equals', value: 'drive', from: '', to: '' }] } }))}`).expect(200)).body,
    );
    const byId = new Map(page.sources.map((source) => [source.id, source.file]));
    expect([...byId.keys()].sort()).toEqual(['sd1', 'sd2']);
    expect(byId.get('sd1')).toMatchObject({ missing: false, changedAt: '2026-12-04T16:10', drive: { email: 'leminhanh@gmail.com', url: 'https://drive.google.com/file/d/gd6/view', lostReason: null } });
    expect(byId.get('sd2')).toMatchObject({ missing: true, changedAt: null, drive: { email: 'nguyenvankhoa@gmail.com', url: null, lostReason: 'deleted' } });

    // Đọc tệp qua máy chủ; tệp đã xóa: 404 kèm lí do
    const content = await call(viewer, fileContentPath('dg6')).expect(200);
    expect(content.headers['content-type']).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    expect((await call(viewer, fileContentPath('dg8')).expect(404)).body.message).toBe(DRIVE_MESSAGES.lost.deleted);

    // Thẻ Dung lượng: phần Google Drive chỉ tính tệp còn đọc được, không vào loại; tổng gồm cả Drive
    const storage = SourceStorageResponseSchema.parse((await call(viewer, teamSourcesStoragePath('t1')).expect(200)).body);
    expect(storage.drive.files).toBe(2);
    expect(storage.totalSize).toBe(storage.size + storage.drive.size);
  });

  it('Đã kiểm tra tệp Drive đã sửa (sd1): ghi lần sửa mới trên Drive làm mốc, hết cảnh báo; tệp đã xóa khỏi Drive (sd2): 404 kèm lí do', async () => {
    const editor = await loginAs(app, 'u3');
    const prisma = app.get(PrismaService);
    const fileId = SourceDetailSchema.parse((await call(editor, sourcePath('sd1')).expect(200)).body).file.id;
    const lostId = SourceDetailSchema.parse((await call(editor, sourcePath('sd2')).expect(200)).body).file.id;
    const before = await prisma.fileObject.findUniqueOrThrow({ where: { id: fileId } });
    try {
      const checked = SourceFileSchema.parse((await request(app.getHttpServer()).put(`/api${fileCheckPath(fileId)}`).set('Cookie', editor).expect(200)).body);
      expect(checked).toMatchObject({ missing: false, changedAt: null });
      expect(SourceDetailSchema.parse((await call(editor, sourcePath('sd1')).expect(200)).body).file.changedAt).toBeNull();
      expect((await request(app.getHttpServer()).put(`/api${fileCheckPath(lostId)}`).set('Cookie', editor).expect(404)).body.message).toBe(DRIVE_MESSAGES.lost.deleted);
    } finally {
      await prisma.fileObject.update({ where: { id: fileId }, data: { driveModifiedAt: before.driveModifiedAt, changedAt: before.changedAt } });
    }
  });

  it('Picker giả lập: tệp Drive mẫu trừ tệp đã xóa; tài khoản của người khác: 404', async () => {
    const owner = await userWithDrive(app);
    const picker = DrivePickerResponseSchema.parse((await call(owner.cookie, drivePickerPath(owner.accountId)).expect(200)).body);
    expect(picker.kind === 'demo' && picker.files.map((file) => file.id)).toEqual(['gd1', 'gd2', 'gd3', 'gd4', 'gd5', 'gd6', 'gd7']);
    const other = await createTestUser(app, TEST_EMAIL_PREFIX);
    expect((await call(other.cookie, drivePickerPath(owner.accountId)).expect(404)).body.message).toBe(DRIVE_MESSAGES.accountNotFound);
  });

  it('thêm nguồn với tệp Drive: tên, cỡ lấy từ Drive; xem trước tệp vừa chọn; chỉ tài khoản của mình (Bảo mật điểm 1)', async () => {
    const owner = await userWithDrive(app);
    const choice = { accountId: owner.accountId, fileId: 'gd1' };

    // Xem trước ở form: chính mình đọc được, người khác 404
    expect((await call(owner.cookie, driveFilePath(choice)).expect(200)).headers['content-type']).toBe('application/pdf');
    const other = await createTestUser(app, TEST_EMAIL_PREFIX);
    await call(other.cookie, driveFilePath(choice)).expect(404);

    // Người khác mượn tài khoản Drive: 422; tệp đã xóa khỏi Drive: 422; gửi cả tệp tải lên lẫn tệp Drive: 422
    expect((await sendSource(app, other.cookie, 'post', '/sources', sourceInputOf(choice)).expect(422)).body.message).toBe(DRIVE_MESSAGES.fileUnreadable);
    expect((await sendSource(app, owner.cookie, 'post', '/sources', sourceInputOf({ ...choice, fileId: 'gd8' })).expect(422)).body.message).toBe(DRIVE_MESSAGES.fileUnreadable);
    await sendSource(app, owner.cookie, 'post', '/sources', sourceInputOf(choice), ['a.pdf', 'x']).expect(422);

    const created = SourceDetailSchema.parse((await sendSource(app, owner.cookie, 'post', '/sources', sourceInputOf(choice)).expect(201)).body);
    expect(created.file).toMatchObject({ name: 'Kết luận giao ban tuần 48.pdf', missing: false, changedAt: null, drive: { email: 'thu.drive@gmail.com', lostReason: null } });
    expect(created.file.size).toBeGreaterThan(0);
    expect(created.type).toBe('text');
    expect((await call(owner.cookie, fileContentPath(created.file.id)).expect(200)).headers['content-type']).toBe('application/pdf');

    // Sửa không gửi tệp: giữ tệp Drive cũ; chọn tệp Drive khác: thay tệp, loại theo tệp mới
    const kept = SourceDetailSchema.parse((await sendSource(app, owner.cookie, 'put', sourcePath(created.id), { ...sourceInputOf(null), title: 'Nguồn thử Drive đã sửa' }).expect(200)).body);
    expect(kept.file.id).toBe(created.file.id);
    const replaced = SourceDetailSchema.parse((await sendSource(app, owner.cookie, 'put', sourcePath(created.id), sourceInputOf({ ...choice, fileId: 'gd3' })).expect(200)).body);
    expect([replaced.type, replaced.file.name]).toEqual(['audio', 'Ghi âm họp phòng 27-11.m4a']);
    expect(await app.get(PrismaService).fileObject.count({ where: { id: created.file.id } })).toBe(0);
  });

  it('ngắt kết nối: tệp thành Mất tệp (ngắt kết nối); kết nối lại: đọc được', async () => {
    const owner = await userWithDrive(app);
    const created = SourceDetailSchema.parse((await sendSource(app, owner.cookie, 'post', '/sources', sourceInputOf({ accountId: owner.accountId, fileId: 'gd5' })).expect(201)).body);
    await request(app.getHttpServer()).delete(`/api/drive/accounts/${owner.accountId}`).set('Cookie', owner.cookie).expect(204);

    const mine = (cookie: string) => call(cookie, `/sources/mine?${new URLSearchParams(listQueryParams({ page: 1, pageSize: 50, search: '', sort: [], filters: { join: 'and', children: [] } }))}`);
    const lost = SourcePageResponseSchema.parse((await mine(owner.cookie).expect(200)).body).sources.find((source) => source.id === created.id)!;
    expect(lost.file).toMatchObject({ missing: true, drive: { lostReason: 'disconnected' } });
    expect((await call(owner.cookie, fileContentPath(created.file.id)).expect(404)).body.message).toBe(DRIVE_MESSAGES.lost.disconnected);

    await request(app.getHttpServer()).post('/api/drive/connect').set('Cookie', owner.cookie).send({ email: 'thu.drive@gmail.com' }).expect(200);
    const back = SourcePageResponseSchema.parse((await mine(owner.cookie).expect(200)).body).sources.find((source) => source.id === created.id)!;
    expect(back.file).toMatchObject({ missing: false, drive: { lostReason: null } });
  });
  /**
   * Nhóm mới (chủ nhóm là người khác) có một người đã kết nối Drive, được đặt vai trò Trưởng nhóm (sửa được nguồn) để thêm nguồn, tổ hợp.
   * @returns  nhóm, chủ nhóm, người có Drive
   */
  async function teamWithDriveMember() {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const member = await userWithDrive(app);
    const team = TeamSchema.parse(
      (
        await request(app.getHttpServer())
          .post('/api/teams')
          .set('Cookie', owner.cookie)
          .send({ name: 'Nhóm thử Drive', tag: `D${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false })
          .expect(201)
      ).body,
    );
    await request(app.getHttpServer()).post(`/api/teams/${team.id}/join`).set('Cookie', member.cookie).expect(200);
    const prisma = app.get(PrismaService);
    const leaderRole = await prisma.role.findFirstOrThrow({ where: { teamId: team.id, permissions: { has: 'editSources' } } });
    await prisma.member.update({ where: { teamId_userId: { teamId: team.id, userId: member.userId } }, data: { roleId: leaderRole.id } });
    return { team, owner, member };
  }
  const accountsOf = async (cookie: string) => DriveAccountsResponseSchema.parse((await call(cookie, '/drive/accounts').expect(200)).body).accounts;
  const sourceOf = async (cookie: string, sourceId: string) => SourceDetailSchema.parse((await call(cookie, sourcePath(sourceId)).expect(200)).body);

  /**
   * Tệp đính kèm của một tin, đọc ở thẻ Tin tức của nhóm.
   * @param cookie  cookie người xem
   * @param teamId  nhóm
   * @param postId  id tin
   * @returns       các tệp
   */
  const postFilesOf = async (cookie: string, teamId: string, postId: string) =>
    PostPageResponseSchema.parse((await call(cookie, teamPostsPath(teamId)).expect(200)).body).posts.find((post) => post.id === postId)!.files;

  it('trang Tôi: số nguồn, tổ hợp, tin theo nhóm sở hữu; Ngừng chia sẻ: tệp của nhóm đó Mất tệp, không đọc nữa; Chia sẻ lại: đọc lại; rời nhóm thì không chia sẻ lại được; nhóm cá nhân: 422; tài khoản người khác: 404', async () => {
    const { team, owner, member } = await teamWithDriveMember();
    const choice = (fileId: string) => ({ accountId: member.accountId, fileId });
    const inTeam = SourceDetailSchema.parse((await sendSource(app, member.cookie, 'post', '/sources', { ...sourceInputOf(choice('gd1')), teamId: team.id }).expect(201)).body);
    const personal = SourceDetailSchema.parse((await sendSource(app, member.cookie, 'post', '/sources', sourceInputOf(choice('gd2'))).expect(201)).body);
    await request(app.getHttpServer())
      .post('/api/source-groups')
      .set('Cookie', member.cookie)
      .field(SOURCE_GROUP_FORM_PARTS.group, JSON.stringify({ teamId: team.id, sharedTeamIds: [], title: 'Tổ hợp thử Drive', description: EMPTY_RICH_TEXT_DOC, sourceIds: [], driveFiles: [choice('gd5')] }))
      .expect(201);
    const post = PostSchema.parse((await sendPost(app, member.cookie, 'post', '/posts', { teamId: team.id, text: 'Tin thử Drive', driveFiles: [choice('gd4')] }).expect(201)).body);

    // Cá nhân trước, rồi nhóm theo tên
    const [account] = await accountsOf(member.cookie);
    expect(account!.teams).toEqual([
      { teamId: personalTeamId(member.userId), name: expect.any(String), personal: true, sources: 1, groups: 0, tasks: 0, posts: 0 },
      { teamId: team.id, name: 'Nhóm thử Drive', personal: false, sources: 1, groups: 1, tasks: 0, posts: 1 },
    ]);

    // Không phải tài khoản của mình, nhóm cá nhân
    expect((await request(app.getHttpServer()).delete(`/api${driveTeamSharePath(member.accountId, team.id)}`).set('Cookie', owner.cookie).expect(404)).body.message).toBe(
      DRIVE_MESSAGES.accountNotFound,
    );
    const stop = (teamId: string) => request(app.getHttpServer()).delete(`/api${driveTeamSharePath(member.accountId, teamId)}`).set('Cookie', member.cookie);
    expect((await stop(personalTeamId(member.userId)).expect(422)).body.message).toBe(DRIVE_MESSAGES.stopPersonal);

    // Ngừng chia sẻ với nhóm: nguồn, tổ hợp, tin của nhóm Mất tệp; nhóm cá nhân không đổi
    await stop(team.id).expect(204);
    expect((await sourceOf(owner.cookie, inTeam.id)).file).toMatchObject({ missing: true, drive: { lostReason: 'stopped' } });
    expect(await postFilesOf(owner.cookie, team.id, post.id)).toMatchObject([{ missing: true, drive: { lostReason: 'stopped' } }]);
    expect((await call(owner.cookie, fileContentPath(inTeam.file.id)).expect(404)).body.message).toBe(DRIVE_MESSAGES.lost.stopped);
    expect((await sourceOf(member.cookie, personal.id)).file).toMatchObject({ missing: false, drive: { lostReason: null } });
    const [stoppedAccount] = await accountsOf(member.cookie);
    expect(stoppedAccount!.teams.map((use) => use.teamId)).toEqual([personalTeamId(member.userId)]);
    expect(stoppedAccount!.stoppedTeams).toEqual([{ teamId: team.id, name: 'Nhóm thử Drive', personal: false, sources: 1, groups: 1, tasks: 0, posts: 1 }]);

    // Chia sẻ lại: tài khoản người khác 404; đọc lại được, không còn ở danh sách đã ngừng
    const reshare = (cookie: string) => request(app.getHttpServer()).put(`/api${driveTeamSharePath(member.accountId, team.id)}`).set('Cookie', cookie);
    expect((await reshare(owner.cookie).expect(404)).body.message).toBe(DRIVE_MESSAGES.accountNotFound);
    await reshare(member.cookie).expect(204);
    expect((await sourceOf(owner.cookie, inTeam.id)).file).toMatchObject({ missing: false, drive: { lostReason: null } });
    expect((await call(owner.cookie, fileContentPath(inTeam.file.id)).expect(200)).headers['content-type']).toBe('application/pdf');
    expect(await postFilesOf(owner.cookie, team.id, post.id)).toMatchObject([{ missing: false, drive: { lostReason: null } }]);
    const [resharedAccount] = await accountsOf(member.cookie);
    expect(resharedAccount!.teams.map((use) => use.teamId)).toEqual([personalTeamId(member.userId), team.id]);
    expect(resharedAccount!.stoppedTeams).toEqual([]);

    // Ngừng chia sẻ rồi rời nhóm: không còn ở danh sách đã ngừng, Chia sẻ lại 403
    await stop(team.id).expect(204);
    await request(app.getHttpServer()).post(`/api/teams/${team.id}/leave`).set('Cookie', member.cookie).expect(200);
    expect((await accountsOf(member.cookie))[0]!.stoppedTeams).toEqual([]);
    expect((await sourceOf(owner.cookie, inTeam.id)).file).toMatchObject({ missing: true, drive: { lostReason: 'left' } });
    expect((await reshare(member.cookie).expect(403)).body.message).toBe(DRIVE_MESSAGES.reshareNotMember);
  });

  it('rời nhóm: tệp Drive của người rời ở nguồn, tổ hợp, tin của nhóm thành Mất tệp (người thêm không còn ở nhóm), không đọc Drive nữa; nguồn cá nhân không đổi', async () => {
    const { team, owner, member } = await teamWithDriveMember();
    const prisma = app.get(PrismaService);
    const choice = (fileId: string) => ({ accountId: member.accountId, fileId });
    const source = SourceDetailSchema.parse((await sendSource(app, member.cookie, 'post', '/sources', { ...sourceInputOf(choice('gd1')), teamId: team.id }).expect(201)).body);
    const personal = SourceDetailSchema.parse((await sendSource(app, member.cookie, 'post', '/sources', sourceInputOf(choice('gd2'))).expect(201)).body);
    const group = SourceGroupDetailSchema.parse(
      (
        await request(app.getHttpServer())
          .post('/api/source-groups')
          .set('Cookie', member.cookie)
          .field(SOURCE_GROUP_FORM_PARTS.group, JSON.stringify({ teamId: team.id, sharedTeamIds: [], title: 'Tổ hợp thử Drive', description: EMPTY_RICH_TEXT_DOC, sourceIds: [], driveFiles: [choice('gd5')] }))
          .expect(201)
      ).body,
    );
    const post = PostSchema.parse((await sendPost(app, member.cookie, 'post', '/posts', { teamId: team.id, text: 'Tin thử Drive', driveFiles: [choice('gd4')] }).expect(201)).body);

    await request(app.getHttpServer()).post(`/api/teams/${team.id}/leave`).set('Cookie', member.cookie).expect(200);

    // Tệp của nhóm: Mất tệp, lí do người thêm không còn ở nhóm; vẫn là tệp Drive, không có tệp trên máy chủ
    const lost = { missing: true, drive: { email: 'thu.drive@gmail.com', lostReason: 'left' } };
    const sourceFile = (await sourceOf(owner.cookie, source.id)).file;
    expect(sourceFile).toMatchObject(lost);
    expect(await prisma.fileObject.findUniqueOrThrow({ where: { id: sourceFile.id } })).toMatchObject({ driveStopped: true, storagePath: null });
    expect((await call(owner.cookie, fileContentPath(sourceFile.id)).expect(404)).body.message).toBe(DRIVE_MESSAGES.lost.left);
    expect(SourceGroupDetailSchema.parse((await call(owner.cookie, sourceGroupPath(group.id)).expect(200)).body).files[0]).toMatchObject(lost);
    expect((await postFilesOf(owner.cookie, team.id, post.id))[0]).toMatchObject(lost);

    // Báo thành viên còn lại: N tệp Drive thành Mất tệp (Thay đổi trong nhóm)
    await expect
      .poll(() => prisma.notification.findMany({ where: { userId: owner.userId, teamId: team.id, type: 'teamChange' }, select: { body: true } }), { timeout: 3000 })
      .toEqual([{ body: expect.stringContaining('3 tệp Drive thành Mất tệp') }]);

    // Nguồn cá nhân không đổi
    expect((await sourceOf(member.cookie, personal.id)).file).toMatchObject({ missing: false, drive: { email: 'thu.drive@gmail.com', lostReason: null } });
  });

  it('tổ hợp: tệp riêng mẫu dg5 trên Drive; thêm / sửa tổ hợp với tệp riêng từ Drive (tải lên trước, Drive sau), chỉ tài khoản của mình', async () => {
    const g4 = SourceGroupDetailSchema.parse((await call(await loginAs(app, 'u4'), sourceGroupPath('g4')).expect(200)).body);
    expect(g4.files.map((file) => [file.id, file.missing, file.drive?.email ?? null])).toEqual([
      ['tf1', true, null],
      ['dg5', false, 'leminhanh@gmail.com'],
    ]);

    const owner = await userWithDrive(app);
    const other = await createTestUser(app, TEST_EMAIL_PREFIX);
    const sendGroup = (cookie: string, method: 'post' | 'put', path: string, groupInput: object, upload: [string, string] | null = null) => {
      const sending = request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie).field(SOURCE_GROUP_FORM_PARTS.group, JSON.stringify(groupInput));
      return upload ? sending.attach(SOURCE_GROUP_FORM_PARTS.files, Buffer.from(upload[1]), upload[0]) : sending;
    };
    const groupInput = { teamId: null, sharedTeamIds: [], title: 'Tổ hợp thử Drive', description: EMPTY_RICH_TEXT_DOC, sourceIds: [] };
    const choice = (fileId: string) => ({ accountId: owner.accountId, fileId });

    // Người khác mượn tài khoản Drive, tệp đã xóa khỏi Drive: 422
    expect((await sendGroup(other.cookie, 'post', '/source-groups', { ...groupInput, driveFiles: [choice('gd1')] }).expect(422)).body.message).toBe(DRIVE_MESSAGES.fileUnreadable);
    expect((await sendGroup(owner.cookie, 'post', '/source-groups', { ...groupInput, driveFiles: [choice('gd8')] }).expect(422)).body.message).toBe(DRIVE_MESSAGES.fileUnreadable);

    const created = SourceGroupDetailSchema.parse(
      (await sendGroup(owner.cookie, 'post', '/source-groups', { ...groupInput, driveFiles: [choice('gd5'), choice('gd2')] }, ['ghi-chu.pdf', 'pdf']).expect(201)).body,
    );
    expect(created.files.map((file) => [file.name, file.drive?.email ?? null])).toEqual([
      ['ghi-chu.pdf', null],
      ['Ảnh tin nhắn Trưởng phòng.jpg', 'thu.drive@gmail.com'],
      ['Phân công tuần 48.xlsx', 'thu.drive@gmail.com'],
    ]);
    const driveFile = created.files[1]!;
    expect((await call(owner.cookie, fileContentPath(driveFile.id)).expect(200)).headers['content-type']).toBe('image/jpeg');

    // Sửa: bỏ tệp Drive thì chỉ xóa dòng tệp; thêm tệp Drive mới vào cuối
    const edited = SourceGroupDetailSchema.parse(
      (
        await sendGroup(owner.cookie, 'put', sourceGroupPath(created.id), {
          ...groupInput,
          keepFileIds: [created.files[0]!.id, created.files[2]!.id],
          driveFiles: [choice('gd4')],
        }).expect(200)
      ).body,
    );
    expect(edited.files.map((file) => file.name)).toEqual(['ghi-chu.pdf', 'Phân công tuần 48.xlsx', 'Kết luận công tác học vụ.docx']);
    expect(await app.get(PrismaService).fileObject.count({ where: { id: driveFile.id } })).toBe(0);
  });

  it('tin: tệp mẫu pf24, pf25 trên Drive (pf25 Tệp đã sửa); đăng / sửa tin với tệp Drive (tải lên trước, Drive sau), chỉ tài khoản của mình', async () => {
    const anhCookie = await loginAs(app, 'u1');
    const p13 = await postFilesOf(anhCookie, 't1', 'p13');
    expect(p13.map((file) => [file.id, file.drive?.email ?? null, file.changedAt !== null])).toEqual([
      ['pf24', 'leminhanh@gmail.com', false],
      ['pf25', 'leminhanh@gmail.com', true],
    ]);

    const owner = await userWithDrive(app);
    const other = await createTestUser(app, TEST_EMAIL_PREFIX);
    const postInput = { teamId: null, text: 'Tin thử Drive' };
    const choice = (fileId: string) => ({ accountId: owner.accountId, fileId });

    // Người khác mượn tài khoản Drive, tệp đã xóa khỏi Drive: 422
    expect((await sendPost(app, other.cookie, 'post', '/posts', { ...postInput, driveFiles: [choice('gd1')] }).expect(422)).body.message).toBe(DRIVE_MESSAGES.fileUnreadable);
    expect((await sendPost(app, owner.cookie, 'post', '/posts', { ...postInput, driveFiles: [choice('gd8')] }).expect(422)).body.message).toBe(DRIVE_MESSAGES.fileUnreadable);

    // Chỉ có tệp Drive, không nội dung: đăng được
    const created = PostSchema.parse((await sendPost(app, owner.cookie, 'post', '/posts', { teamId: null, text: '', driveFiles: [choice('gd5'), choice('gd2')] }, ['ghi-chu.pdf', 'pdf']).expect(201)).body);
    expect(created.files.map((file) => [file.name, file.drive?.email ?? null])).toEqual([
      ['ghi-chu.pdf', null],
      ['Ảnh tin nhắn Trưởng phòng.jpg', 'thu.drive@gmail.com'],
      ['Phân công tuần 48.xlsx', 'thu.drive@gmail.com'],
    ]);
    const driveFile = created.files[1]!;
    expect((await call(owner.cookie, fileContentPath(driveFile.id)).expect(200)).headers['content-type']).toBe('image/jpeg');
    expect((await accountsOf(owner.cookie))[0]!.teams).toEqual([{ teamId: personalTeamId(owner.userId), name: expect.any(String), personal: true, sources: 0, groups: 0, tasks: 0, posts: 1 }]);

    // Sửa: bỏ tệp Drive thì chỉ xóa dòng tệp; thêm tệp Drive mới vào cuối
    const edited = PostSchema.parse(
      (
        await sendPost(app, owner.cookie, 'put', postPath(created.id), {
          text: 'Tin thử Drive',
          keepFileIds: [created.files[0]!.id, created.files[2]!.id],
          driveFiles: [choice('gd4')],
        }).expect(200)
      ).body,
    );
    expect(edited.files.map((file) => file.name)).toEqual(['ghi-chu.pdf', 'Phân công tuần 48.xlsx', 'Kết luận công tác học vụ.docx']);
    expect(await app.get(PrismaService).fileObject.count({ where: { id: driveFile.id } })).toBe(0);
  });
});

describe('Tệp Drive của nguồn, bản thật (giả lập phản hồi của Google)', () => {
  let app: INestApplication;
  let restoreEnv: () => void;
  const originalPickerKey = process.env['GOOGLE_PICKER_API_KEY'];

  beforeAll(async () => {
    restoreEnv = useRealGoogle(TEST_GOOGLE_CLIENT_ID, TEST_GOOGLE_CLIENT_SECRET, 'dev-google-drive');
    process.env['GOOGLE_PICKER_API_KEY'] = 'khoa-picker-thu';
    app = await createTestApp();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.get(FilesService).removeUnused();
    await app.close();
    restoreEnv();
    if (originalPickerKey === undefined) delete process.env['GOOGLE_PICKER_API_KEY'];
    else process.env['GOOGLE_PICKER_API_KEY'] = originalPickerKey;
  });

  /**
   * Một người thử đã kết nối tài khoản Google thật (refresh token mã hóa).
   * @returns  cookie, id tài khoản
   */
  async function userWithGoogle() {
    const user = await createTestUser(app, TEST_EMAIL_PREFIX);
    const account = await app.get(PrismaService).driveAccount.create({
      data: {
        id: `da-thu-${user.userId}`,
        userId: user.userId,
        googleSub: 'sub-thu',
        email: 'that@gmail.com',
        encryptedRefreshToken: encryptToken('refresh-thu', TEST_GOOGLE_CLIENT_SECRET),
      },
    });
    return { ...user, accountId: account.id };
  }

  /**
   * Giả lập Google: cấp token, thông tin tệp, nội dung (export).
   * @param file  thông tin tệp Drive trả về
   * @returns     spy của fetch
   */
  function mockGoogle(file: object) {
    return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith('https://oauth2.googleapis.com/token')) return Response.json({ access_token: 'access-thu', expires_in: 3600 });
      if (url.includes('/export?')) return new Response('%PDF-1.4 thu', { status: 200 });
      if (url.includes('?alt=media')) return new Response('noi-dung', { status: 200 });
      return Response.json(file);
    });
  }

  it('Picker: access token ngắn hạn, API key, appId là phần đầu client id', async () => {
    const owner = await userWithGoogle();
    mockGoogle({});
    const picker = await request(app.getHttpServer()).get(`/api${drivePickerPath(owner.accountId)}`).set('Cookie', owner.cookie).expect(200);
    expect(picker.body).toEqual({ kind: 'google', accessToken: 'access-thu', apiKey: 'khoa-picker-thu', appId: 'test' });
  });

  it('Google Docs: tên thêm .pdf, đọc bằng export; đường dẫn lạ không nhận (Bảo mật điểm 4); Google thu hồi quyền: Mất tệp', async () => {
    const owner = await userWithGoogle();
    const fetchSpy = mockGoogle({ id: 'doc1', name: 'Kế hoạch', mimeType: 'application/vnd.google-apps.document', modifiedTime: '2026-12-05T02:00:00Z', webViewLink: 'https://evil.example.com/x' });
    const created = SourceDetailSchema.parse(
      (await sendSource(app, owner.cookie, 'post', '/sources', sourceInputOf({ accountId: owner.accountId, fileId: 'doc1' })).expect(201)).body,
    );
    expect(created.file).toMatchObject({ name: 'Kế hoạch.pdf', size: 0, drive: { email: 'that@gmail.com', url: null } });

    const content = await request(app.getHttpServer()).get(`/api${fileContentPath(created.file.id)}`).set('Cookie', owner.cookie).expect(200);
    expect(content.headers['content-type']).toBe('application/pdf');
    expect(fetchSpy.mock.calls.some(([input]) => String(input).includes('/files/doc1/export?mimeType=application%2Fpdf'))).toBe(true);

    // Sửa trên Drive sau khi chọn: Tệp đã sửa
    vi.restoreAllMocks();
    mockGoogle({ id: 'doc1', name: 'Kế hoạch', mimeType: 'application/vnd.google-apps.document', modifiedTime: '2026-12-06T03:00:00Z', webViewLink: 'https://docs.google.com/document/d/doc1/edit' });
    const edited = SourceDetailSchema.parse((await request(app.getHttpServer()).get(`/api${sourcePath(created.id)}`).set('Cookie', owner.cookie).expect(200)).body);
    expect(edited.file).toMatchObject({ changedAt: '2026-12-06T10:00', drive: { url: 'https://docs.google.com/document/d/doc1/edit' } });

  });

  it('Google từ chối refresh token: tệp thành Mất tệp (thu hồi quyền), Picker báo 409', async () => {
    const owner = await userWithGoogle();
    const prisma = app.get(PrismaService);
    const sourceId = `thu-thu-hoi-${owner.userId}`;
    await prisma.source.create({
      data: {
        id: sourceId,
        team: { connect: { id: personalTeamId(owner.userId) } },
        title: 'Nguồn thử thu hồi',
        type: 'text',
        issuer: 'Phòng Đào tạo',
        date: new Date(),
        summary: { type: 'doc' },
        createdBy: { connect: { id: owner.userId } },
        file: {
          create: { id: `tep-${sourceId}`, name: 'a.pdf', sizeBytes: 1, driveFileId: 'x1', driveUserId: owner.userId, driveGoogleSub: 'sub-thu', driveEmail: 'that@gmail.com', driveMimeType: 'application/pdf', driveModifiedAt: new Date() },
        },
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"error":"invalid_grant"}', { status: 400 }));
    const read = await request(app.getHttpServer()).get(`/api${fileContentPath(`tep-${sourceId}`)}`).set('Cookie', owner.cookie).expect(404);
    expect(read.body.message).toBe(DRIVE_MESSAGES.lost.revoked);
    const detail = SourceDetailSchema.parse((await request(app.getHttpServer()).get(`/api${sourcePath(sourceId)}`).set('Cookie', owner.cookie).expect(200)).body);
    expect(detail.file).toMatchObject({ missing: true, drive: { lostReason: 'revoked' } });
    expect((await request(app.getHttpServer()).get(`/api${drivePickerPath(owner.accountId)}`).set('Cookie', owner.cookie).expect(409)).body.message).toBe(
      DRIVE_MESSAGES.accountRevoked('that@gmail.com'),
    );
  });
});
