/* Test nhóm API Google Drive (7a): danh sách tài khoản, kết nối bản giả (gõ email), kết nối bản thật (popup Google, giả lập phản hồi của Google),
   ngắt kết nối (thu hồi token), chưa cấu hình Google. Cần database đã migrate và seed.
   Mỗi test dùng tài khoản riêng tạo trong test (xóa khi xong), không đụng dữ liệu mẫu. */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DRIVE_MESSAGES, DriveAccountsResponseSchema, DriveConnectMessageSchema, type DriveConnectMessage } from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { DRIVE_CONNECT_RESULT_ID } from '../src/drive/drive-connect-page';
import { decryptToken } from '../src/drive/drive-token';
import { createTestApp } from './create-test-app';
import { TEST_GOOGLE_CLIENT_ID, TEST_GOOGLE_CLIENT_SECRET, cookiesOf, fakeIdToken, useRealGoogle } from './google-test-helpers';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-drive-';

/**
 * Tài khoản Drive của một người (GET /drive/accounts), theo hợp đồng.
 * @param app     ứng dụng
 * @param cookie  cookie của người đó
 * @returns       DriveAccountsResponse
 */
async function accountsOf(app: INestApplication, cookie: string) {
  const response = await request(app.getHttpServer()).get('/api/drive/accounts').set('Cookie', cookie).expect(200);
  return DriveAccountsResponseSchema.parse(response.body);
}

describe('Google Drive, bản giả dev-google-drive', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('chưa kết nối: danh sách trống, cách kết nối là demo', async () => {
    const { cookie } = await createTestUser(app, TEST_EMAIL_PREFIX);
    expect(await accountsOf(app, cookie)).toEqual({ accounts: [], connectMode: 'demo' });
  });

  it('kết nối bằng email gõ vào (viết thường), thêm được nhiều tài khoản, theo lúc kết nối', async () => {
    const { cookie } = await createTestUser(app, TEST_EMAIL_PREFIX);
    const connect = (email: string) => request(app.getHttpServer()).post('/api/drive/connect').set('Cookie', cookie).send({ email });
    const first = await connect('  Anh.Work@Gmail.com ').expect(200);
    expect(first.body).toEqual({ kind: 'connected', account: { id: expect.any(String), email: 'anh.work@gmail.com' } });
    await connect('anh.nha@gmail.com').expect(200);
    expect((await accountsOf(app, cookie)).accounts.map((account) => account.email)).toEqual(['anh.work@gmail.com', 'anh.nha@gmail.com']);
  });

  it('không gửi email: kết nối email đăng nhập; đã kết nối: 409; email sai dạng: 422', async () => {
    const { cookie, userId } = await createTestUser(app, TEST_EMAIL_PREFIX);
    const connect = (body: object) => request(app.getHttpServer()).post('/api/drive/connect').set('Cookie', cookie).send(body);
    const own = await connect({}).expect(200);
    expect(own.body.account.email).toBe(`${TEST_EMAIL_PREFIX}${userId}@gmail.com`);
    expect((await connect({}).expect(409)).body.message).toBe(DRIVE_MESSAGES.alreadyConnected);
    expect((await connect({ email: 'anh@gmail' }).expect(422)).body.message).toBe(DRIVE_MESSAGES.invalidEmail);
  });

  it('hai người cùng kết nối một Gmail: mỗi người một dòng riêng', async () => {
    const [first, second] = [await createTestUser(app, TEST_EMAIL_PREFIX), await createTestUser(app, TEST_EMAIL_PREFIX)];
    for (const { cookie } of [first, second]) {
      await request(app.getHttpServer()).post('/api/drive/connect').set('Cookie', cookie).send({ email: 'phong.chung@gmail.com' }).expect(200);
    }
    expect(await app.get(PrismaService).driveAccount.count({ where: { userId: { in: [first.userId, second.userId] } } })).toBe(2);
  });

  it('ngắt kết nối: chỉ tài khoản của mình (của người khác: 404)', async () => {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const other = await createTestUser(app, TEST_EMAIL_PREFIX);
    const connected = await request(app.getHttpServer()).post('/api/drive/connect').set('Cookie', owner.cookie).send({ email: 'rieng@gmail.com' }).expect(200);
    const path = `/api/drive/accounts/${connected.body.account.id as string}`;
    expect((await request(app.getHttpServer()).delete(path).set('Cookie', other.cookie).expect(404)).body.message).toBe(DRIVE_MESSAGES.accountNotFound);
    await request(app.getHttpServer()).delete(path).set('Cookie', owner.cookie).expect(204);
    expect((await accountsOf(app, owner.cookie)).accounts).toEqual([]);
  });

  it('dữ liệu mẫu: Lê Minh Anh (u1) đã kết nối leminhanh@gmail.com', async () => {
    expect((await accountsOf(app, await loginAs(app, 'u1'))).accounts.map((account) => account.email)).toEqual(['leminhanh@gmail.com']);
  });

  it('chưa đăng nhập: 401', async () => {
    await request(app.getHttpServer()).get('/api/drive/accounts').expect(401);
  });
});

describe('Google Drive, bản thật', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let restoreEnv: () => void;

  beforeAll(async () => {
    // Vẫn đăng nhập thử, chỉ Drive dùng bản thật
    restoreEnv = useRealGoogle(TEST_GOOGLE_CLIENT_ID, TEST_GOOGLE_CLIENT_SECRET, 'dev-google-drive');
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
    restoreEnv();
  });

  /**
   * Bấm Thêm tài khoản: POST /drive/connect.
   * @param cookie  cookie của người bấm
   * @returns       đường dẫn sang Google, cookie (phiên + state) gửi kèm lần Google chuyển về
   */
  async function startConnect(cookie: string) {
    const response = await request(app.getHttpServer()).post('/api/drive/connect').set('Cookie', cookie).send({ email: 'bo.qua@gmail.com' }).expect(200);
    expect(response.body.kind).toBe('redirect');
    return { url: new URL(response.body.url as string), cookies: [cookie, ...cookiesOf(response)].join('; ') };
  }

  /**
   * Giả làm Google chuyển về trang callback.
   * @param cookies  cookie gửi kèm
   * @param query    code, state, error
   * @returns        tin trang gửi cho cửa sổ của app
   */
  async function callback(cookies: string, query: Record<string, string>): Promise<DriveConnectMessage> {
    const response = await request(app.getHttpServer()).get('/api/drive/callback').query(query).set('Cookie', cookies).expect(200);
    expect(response.headers['content-security-policy']).toContain("default-src 'none'");
    const json = new RegExp(`id="${DRIVE_CONNECT_RESULT_ID}">(.*?)</script>`).exec(response.text)?.[1];
    return DriveConnectMessageSchema.parse(JSON.parse(json ?? 'null'));
  }

  it('POST /drive/connect: đường dẫn sang Google xin drive.file, refresh token, PKCE, chuyển về /api/drive/callback; cookie state httpOnly', async () => {
    const { cookie } = await createTestUser(app, TEST_EMAIL_PREFIX);
    const response = await request(app.getHttpServer()).post('/api/drive/connect').set('Cookie', cookie).send({}).expect(200);
    const url = new URL(response.body.url as string);
    expect(url.host).toBe('accounts.google.com');
    expect(url.searchParams.get('scope')).toContain('https://www.googleapis.com/auth/drive.file');
    expect(url.searchParams.get('redirect_uri')).toMatch(/\/api\/drive\/callback$/);
    expect(url.searchParams.get('access_type')).toBe('offline');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    const stateCookie = (response.headers['set-cookie'] as unknown as string[]).find((setCookie) => setCookie.startsWith('qlcv_drive_oauth='));
    expect(stateCookie).toMatch(/HttpOnly/i);
    expect(stateCookie).toMatch(/Path=\/api\/drive\/callback/);
  });

  it('Google chuyển về: lưu tài khoản theo sub, refresh token mã hóa; kết nối lại cùng tài khoản thì thay token, không thêm dòng', async () => {
    const { cookie, userId } = await createTestUser(app, TEST_EMAIL_PREFIX);
    const connectOnce = async (refreshToken: string) => {
      const started = await startConnect(cookie);
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ id_token: fakeIdToken('Anh.Drive@Gmail.com', null, 'sub-anh'), refresh_token: refreshToken }));
      return callback(started.cookies, { code: 'ma-tu-google', state: started.url.searchParams.get('state')! });
    };

    expect(await connectOnce('refresh-1')).toEqual({ type: 'qlcv-drive-connect', ok: true, account: { id: expect.any(String), email: 'anh.drive@gmail.com' } });
    await connectOnce('refresh-2');
    const rows = await prisma.driveAccount.findMany({ where: { userId } });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.googleSub).toBe('sub-anh');
    expect(rows[0]!.encryptedRefreshToken).not.toContain('refresh-2');
    expect(decryptToken(rows[0]!.encryptedRefreshToken!, TEST_GOOGLE_CLIENT_SECRET)).toBe('refresh-2');
  });

  it('bấm Hủy ở Google: denied; state sai, không có cookie, người khác: failed; Google không trả refresh token: failed', async () => {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const other = await createTestUser(app, TEST_EMAIL_PREFIX);
    const started = await startConnect(owner.cookie);
    const state = started.url.searchParams.get('state')!;
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    expect(await callback(started.cookies, { error: 'access_denied', state })).toMatchObject({ ok: false, error: 'denied' });
    expect(await callback(started.cookies, { code: 'ma', state: 'state-khac' })).toMatchObject({ ok: false, error: 'failed' });
    expect(await callback(owner.cookie, { code: 'ma', state })).toMatchObject({ ok: false, error: 'failed' });
    // Cookie state của người này mà phiên của người khác
    const stateCookie = started.cookies.split('; ').find((cookiePart) => cookiePart.startsWith('qlcv_drive_oauth='))!;
    expect(await callback(`${other.cookie}; ${stateCookie}`, { code: 'ma', state })).toMatchObject({ ok: false, error: 'failed' });
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockResolvedValueOnce(Response.json({ id_token: fakeIdToken('khong.refresh@gmail.com') }));
    expect(await callback(started.cookies, { code: 'ma', state })).toMatchObject({ ok: false, error: 'failed' });
    expect(await prisma.driveAccount.count({ where: { userId: owner.userId } })).toBe(0);
  });

  it('ngắt kết nối: thu hồi refresh token ở Google rồi xóa; Google lỗi vẫn xóa', async () => {
    const { cookie, userId } = await createTestUser(app, TEST_EMAIL_PREFIX);
    const started = await startConnect(cookie);
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ id_token: fakeIdToken('thu.hoi@gmail.com'), refresh_token: 'refresh-thu-hoi' }));
    const connected = await callback(started.cookies, { code: 'ma', state: started.url.searchParams.get('state')! });
    if (!connected.ok) throw new Error('chưa kết nối được');

    const revokeSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('loi', { status: 400 }));
    await request(app.getHttpServer()).delete(`/api/drive/accounts/${connected.account.id}`).set('Cookie', cookie).expect(204);
    const [revokeUrl, revokeInit] = revokeSpy.mock.calls.at(-1)!;
    expect(String(revokeUrl)).toBe('https://oauth2.googleapis.com/revoke');
    expect(String(revokeInit?.body)).toBe('token=refresh-thu-hoi');
    expect(await prisma.driveAccount.count({ where: { userId } })).toBe(0);
  });

  it('GET /drive/accounts: cách kết nối là google', async () => {
    const { cookie } = await createTestUser(app, TEST_EMAIL_PREFIX);
    expect((await accountsOf(app, cookie)).connectMode).toBe('google');
  });
});

describe('Google Drive, bản thật chưa cấu hình Google', () => {
  let app: INestApplication;
  let restoreEnv: () => void;

  beforeAll(async () => {
    restoreEnv = useRealGoogle('', '', 'dev-google-drive');
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
    restoreEnv();
  });

  it('cách kết nối là unavailable; POST /drive/connect: 503', async () => {
    const { cookie } = await createTestUser(app, TEST_EMAIL_PREFIX);
    expect((await accountsOf(app, cookie)).connectMode).toBe('unavailable');
    const response = await request(app.getHttpServer()).post('/api/drive/connect').set('Cookie', cookie).send({}).expect(503);
    expect(response.body.message).toBe(DRIVE_MESSAGES.notConfigured);
  });
});
