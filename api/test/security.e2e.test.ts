/* Test các điểm Bảo mật của docs 10 (mục Các điểm phải chặn), nhìn từ phía kẻ xấu có tài khoản app hợp lệ.
   Điểm đã có test sâu ở bộ test khác chỉ ghi chỗ test:
   4 Link giả: drive-files.e2e (bản thật, đường dẫn lạ không nhận) · 5 CSRF lúc kết nối Google: drive.e2e, auth-google.e2e (state, PKCE, cookie state) và google-oauth.test (kiểm ID token)
   · 6 Lộ database: drive.e2e (refresh token mã hóa, khóa ngoài database) · 9 Lộ CCCD: accounts.e2e (danh sách che CCCD, chỉ Admin xem số đủ).
   Cần database đã migrate và seed (t1 Phòng Đào tạo riêng tư: nguồn s1, tổ hợp g4 có tệp riêng tf1, việc 5 có tệp báo cáo rf1). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  EMPTY_RICH_TEXT_DOC,
  PublicTeamsResponseSchema,
  SOURCE_FORM_PARTS,
  SourceDetailSchema,
  TEAM_ENDPOINTS,
  TeamSchema,
  driveFilePath,
  fileContentPath,
  sourceGroupPath,
  sourcePath,
  taskPath,
  teamPath,
  type CreateSourceRequest,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { FilesService } from '../src/files/files.service';
import { contentTypeOf } from '../src/files/file-content-type';
import { createTestApp } from './create-test-app';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Email của các tài khoản test (xóa khi xong). */
const TEST_EMAIL_PREFIX = 'thu-bao-mat-';

describe('Bảo mật (docs 10)', () => {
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

  it('điểm 1 mượn token: tài khoản Drive người khác không dùng được; tên, đường dẫn tệp gửi kèm bị bỏ, lấy từ Drive', async () => {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const connected = await request(app.getHttpServer()).post('/api/drive/connect').set('Cookie', owner.cookie).send({ email: 'thu.bao.mat@gmail.com' }).expect(200);
    const choice = { accountId: connected.body.account.id as string, fileId: 'gd1' };
    const attacker = await createTestUser(app, TEST_EMAIL_PREFIX);

    // Kẻ xấu biết id tài khoản Drive, id tệp: không xem trước, không thêm nguồn được
    await call(attacker.cookie, driveFilePath(choice)).expect(404);
    const sourceInput = (drive: object): Omit<CreateSourceRequest, 'drive'> & { drive: object } => ({
      teamId: null, sharedTeamIds: [], title: 'Nguồn thử bảo mật', issuer: 'Phòng Đào tạo', date: '2026-12-05T09:00', summary: EMPTY_RICH_TEXT_DOC, transcript: '', drive, tags: [],
    });
    const send = (cookie: string, drive: object) =>
      request(app.getHttpServer()).post('/api/sources').set('Cookie', cookie).field(SOURCE_FORM_PARTS.source, JSON.stringify(sourceInput(drive)));
    await send(attacker.cookie, choice).expect(422);

    // Chính chủ gửi kèm tên, cỡ, đường dẫn tự đặt: máy chủ bỏ qua, lấy từ Drive
    const spoofed = { ...choice, name: 'gia-mao.html', size: 1, webViewLink: 'https://evil.example/drive', modifiedTime: '2020-01-01T00:00:00Z' };
    const created = SourceDetailSchema.parse((await send(owner.cookie, spoofed).expect(201)).body);
    expect(created.file.name).toBe('Kết luận giao ban tuần 48.pdf');
    expect(created.file.size).toBeGreaterThan(1);
    expect(created.file.drive?.url ?? '').not.toContain('evil.example');
  });

  it('điểm 2 đọc tệp nhóm khác: người ngoài nhóm riêng tư đoán đúng mã vẫn nhận 404 y như mã không có', async () => {
    const outsider = (await createTestUser(app, TEST_EMAIL_PREFIX)).cookie;
    const infoFile = await app.get(PrismaService).fileObject.findFirstOrThrow({ where: { OR: [{ memberInfo: { isNot: null } }, { profileValue: { isNot: null } }] } });
    const missing = (await call(outsider, fileContentPath('khong-co')).expect(404)).body;

    // Tệp gốc của nguồn, tệp riêng của tổ hợp, tệp báo cáo tiến độ, tệp thông tin thành viên
    for (const fileId of ['df1', 'tf1', 'rf1', infoFile.id]) expect((await call(outsider, fileContentPath(fileId)).expect(404)).body).toEqual(missing);

    // Nguồn, tổ hợp, việc chứa các tệp đó
    expect((await call(outsider, sourcePath('s1')).expect(404)).body).toEqual((await call(outsider, sourcePath('khong-co')).expect(404)).body);
    expect((await call(outsider, sourceGroupPath('g4')).expect(404)).body).toEqual((await call(outsider, sourceGroupPath('khong-co')).expect(404)).body);
    expect((await call(outsider, taskPath(5)).expect(404)).body).toEqual((await call(outsider, taskPath(999999)).expect(404)).body);
  });

  it('điểm 3 tệp chứa mã độc: luôn trả dạng tải về, CSP sandbox, nosniff; HTML, SVG không trả kiểu chạy được', async () => {
    const member = await loginAs(app, 'u2');
    const content = await call(member, fileContentPath('df1')).expect(200);
    expect(content.headers['content-disposition']).toMatch(/^attachment; filename\*=UTF-8''/);
    expect(content.headers['x-content-type-options']).toBe('nosniff');
    expect(content.headers['content-security-policy']).toBe("default-src 'none'; sandbox");
    for (const fileName of ['trang.html', 'trang.htm', 'anh.svg', 'ma.js']) expect(contentTypeOf(fileName)).toBe('application/octet-stream');
  });

  it('điểm 7 lấy phiên đăng nhập: cookie phiên httpOnly, SameSite, mã phiên dài ngẫu nhiên', async () => {
    const login = await request(app.getHttpServer()).post('/api/auth/login').send({ userId: 'u1' }).expect(200);
    const sessionCookie = (login.headers['set-cookie'] as unknown as string[])[0]!;
    expect(sessionCookie).toMatch(/HttpOnly/);
    expect(sessionCookie).toMatch(/SameSite=Lax/);
    expect(sessionCookie).toMatch(/=[0-9a-f]{64};/);
  });

  it('điểm 8 dò nhóm riêng tư: tìm nhóm không ra nhóm riêng tư, mở thì 404 như không có, mã nhóm ngẫu nhiên', async () => {
    const outsider = await createTestUser(app, TEST_EMAIL_PREFIX);

    // Tìm theo tên nhóm riêng tư t1 (Phòng Đào tạo): không ra
    const found = PublicTeamsResponseSchema.parse((await call(outsider.cookie, TEAM_ENDPOINTS.search).query({ page: 1, pageSize: 50, search: 'Đào tạo' }).expect(200)).body);
    expect(found.teams.map((team) => team.id)).not.toContain('t1');

    // Mở thẳng t1: 404 y như mã không có
    expect((await call(outsider.cookie, teamPath('t1')).expect(404)).body).toEqual((await call(outsider.cookie, teamPath('t-khong-co')).expect(404)).body);

    // Nhóm mới: mã ngẫu nhiên (UUID), không đánh số tăng dần
    const teamInput = { name: 'Nhóm thử bảo mật', tag: 'BaoMat', visibility: 'private', approveIn: false, approveOut: false };
    const created = TeamSchema.parse((await request(app.getHttpServer()).post('/api/teams').set('Cookie', outsider.cookie).send(teamInput).expect(201)).body);
    expect(created.id).toMatch(/^t-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });
});
