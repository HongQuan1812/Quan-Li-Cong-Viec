/* Test đăng nhập Google (tắt ENABLE_DEMO_APIS, APP_ENV vẫn dev): POST /auth/login trả đường dẫn sang Google, Google chuyển về
   (giả lập phản hồi đổi code của Google), lỗi và chưa cấu hình.
   Cần database đã migrate và seed (pnpm --filter api exec prisma db seed). */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AUTH_MESSAGES, SessionSchema } from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { personalTeamId } from '../src/teams/personal-team';
import { createTestApp } from './create-test-app';
import { TEST_GOOGLE_CLIENT_ID, cookiesOf, fakeIdToken, useRealGoogle } from './google-test-helpers';

/** Email chưa có tài khoản: lần đầu đăng nhập sẽ tạo tài khoản mới. */
const NEW_EMAIL = 'google.test.moi@gmail.com';
/** Email chưa có tài khoản, Google không gửi tên. */
const NO_NAME_EMAIL = 'khong.ten.google@gmail.com';
/** Tài khoản mẫu đã có (u1, Admin). */
const EXISTING_EMAIL = 'leminhanh@gmail.com';

/**
 * Bấm "Đăng nhập bằng Google".
 * @param app   ứng dụng
 * @param from  trang cần mở sau khi đăng nhập
 * @returns     response của POST /auth/login (200)
 */
function startLogin(app: INestApplication, from?: string) {
  return request(app.getHttpServer()).post('/api/auth/login').send(from ? { from } : {}).expect(200);
}

/** Đường dẫn sang Google trong response của POST /auth/login. */
function googleUrlOf(response: request.Response): URL {
  expect(response.body.kind).toBe('redirect');
  return new URL(response.body.url as string);
}

describe('đăng nhập Google, đã cấu hình OAuth client', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let restoreEnv: () => void;

  /** Xóa tài khoản test tạo ra (nhóm cá nhân trước, vì nhóm trỏ tới người tạo / chủ nhóm). */
  async function removeCreatedUsers(): Promise<void> {
    const created = await prisma.user.findMany({ where: { email: { in: [NEW_EMAIL, NO_NAME_EMAIL] } } });
    await prisma.team.deleteMany({ where: { id: { in: created.map((user) => personalTeamId(user.id)) } } });
    await prisma.user.deleteMany({ where: { id: { in: created.map((user) => user.id) } } });
  }

  beforeAll(async () => {
    restoreEnv = useRealGoogle();
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await removeCreatedUsers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await removeCreatedUsers();
    await app.close();
    restoreEnv();
  });

  /**
   * Đi hết luồng: bấm đăng nhập (POST /auth/login), rồi giả làm Google chuyển về kèm code và state.
   * @param googleResponse  phản hồi giả của Google khi đổi code
   * @param from            trang cần mở sau khi đăng nhập
   * @returns               response của lần Google chuyển về, và yêu cầu đổi code đã gửi Google
   */
  async function loginThroughGoogle(googleResponse: Response, from = '/viec-cua-toi') {
    const start = await startLogin(app, from);
    const state = googleUrlOf(start).searchParams.get('state');
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(googleResponse);
    const callback = await request(app.getHttpServer())
      .get('/api/auth/google/callback')
      .query({ code: 'ma-tu-google', state })
      .set('Cookie', cookiesOf(start).join('; '))
      .expect(302);
    return { callback, fetchSpy };
  }

  /**
   * Phiên của lần Google chuyển về.
   * @param callback  response của GET /auth/google/callback
   * @returns         body của GET /auth/me
   */
  async function sessionOf(callback: request.Response) {
    const sessionCookie = cookiesOf(callback).find((cookie) => cookie.startsWith('qlcv_session='));
    expect(sessionCookie).toBeTruthy();
    const me = await request(app.getHttpServer()).get('/api/auth/me').set('Cookie', sessionCookie!).expect(200);
    return SessionSchema.parse(me.body);
  }

  it('POST /auth/login: trả đường dẫn sang Google kèm client, redirect URI, PKCE; đặt cookie state httpOnly; bỏ qua tài khoản thử', async () => {
    const response = await request(app.getHttpServer()).post('/api/auth/login').send({ userId: 'u1' }).expect(200);
    const location = googleUrlOf(response);
    expect(location.host).toBe('accounts.google.com');
    expect(location.searchParams.get('client_id')).toBe(TEST_GOOGLE_CLIENT_ID);
    expect(location.searchParams.get('redirect_uri')).toMatch(/\/api\/auth\/google\/callback$/);
    expect(location.searchParams.get('code_challenge_method')).toBe('S256');
    const stateCookie = (response.headers['set-cookie'] as unknown as string[])[0]!;
    expect(stateCookie).toMatch(/^qlcv_google_oauth=/);
    expect(stateCookie).toContain('HttpOnly');
    expect(stateCookie).toContain('Path=/api/auth/google');
  });

  it('email chưa có tài khoản: tạo tài khoản Người dùng, họ tên theo Google, kèm nhóm cá nhân; về trang cần mở', async () => {
    const { callback, fetchSpy } = await loginThroughGoogle(Response.json({ id_token: fakeIdToken(NEW_EMAIL) }));

    // Đã đổi code với Google bằng mã PKCE
    const sentBody = new URLSearchParams(String(fetchSpy.mock.calls[0]![1]!.body));
    expect(sentBody.get('code')).toBe('ma-tu-google');
    expect(sentBody.get('code_verifier')).toBeTruthy();

    // Về đúng trang trong giao diện, có phiên, có nhóm cá nhân
    expect(callback.headers['location']).toMatch(/\/#\/viec-cua-toi$/);
    const session = await sessionOf(callback);
    expect(session).toMatchObject({ user: { email: NEW_EMAIL, name: 'Người Thử Google' }, role: 'user' });
    expect(await prisma.team.findUnique({ where: { id: personalTeamId(session.user.id) } })).not.toBeNull();
  });

  it('Google không gửi tên: họ tên là phần trước @', async () => {
    const { callback } = await loginThroughGoogle(Response.json({ id_token: fakeIdToken(NO_NAME_EMAIL, null) }));
    expect((await sessionOf(callback)).user.name).toBe('khong.ten.google');
  });

  it('email đã có tài khoản: đăng nhập vào đúng tài khoản đó, giữ họ tên, vai trò', async () => {
    const { callback } = await loginThroughGoogle(Response.json({ id_token: fakeIdToken(EXISTING_EMAIL, 'Tên Khác') }));
    expect(await sessionOf(callback)).toMatchObject({ user: { id: 'u1', name: 'Lê Minh Anh' }, role: 'admin' });
  });

  it('Google từ chối đổi code: về trang Đăng nhập kèm loginError=failed, không có phiên', async () => {
    const { callback } = await loginThroughGoogle(Response.json({ error: 'invalid_grant' }, { status: 400 }));
    expect(callback.headers['location']).toMatch(/\/#\/dang-nhap\?loginError=failed$/);
    expect(cookiesOf(callback).some((cookie) => cookie.startsWith('qlcv_session='))).toBe(false);
  });

  it('state không khớp cookie, hoặc không có cookie (trang khác giả mạo / quá 10 phút): failed, không gọi Google', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const start = await startLogin(app);
    const wrongState = await request(app.getHttpServer())
      .get('/api/auth/google/callback')
      .query({ code: 'ma', state: 'state-khac' })
      .set('Cookie', cookiesOf(start).join('; '))
      .expect(302);
    expect(wrongState.headers['location']).toMatch(/loginError=failed$/);
    const noCookie = await request(app.getHttpServer()).get('/api/auth/google/callback').query({ code: 'ma', state: 'x' }).expect(302);
    expect(noCookie.headers['location']).toMatch(/loginError=failed$/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('người dùng bấm Hủy ở Google (không có code): failed', async () => {
    const start = await startLogin(app);
    const state = googleUrlOf(start).searchParams.get('state');
    const response = await request(app.getHttpServer())
      .get('/api/auth/google/callback')
      .query({ error: 'access_denied', state })
      .set('Cookie', cookiesOf(start).join('; '))
      .expect(302);
    expect(response.headers['location']).toMatch(/loginError=failed$/);
  });

  it('?from= trỏ ra trang web khác thì sau khi đăng nhập về trang chính', async () => {
    const { callback } = await loginThroughGoogle(Response.json({ id_token: fakeIdToken(EXISTING_EMAIL) }), '//evil.com');
    expect(callback.headers['location']).toMatch(/\/#\/$/);
  });
});

describe('đăng nhập Google, chưa cấu hình OAuth client', () => {
  let app: INestApplication;
  let restoreEnv: () => void;

  beforeAll(async () => {
    restoreEnv = useRealGoogle('', '');
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
    restoreEnv();
  });

  it('POST /auth/login: 503 kèm câu báo chưa bật đăng nhập Google', async () => {
    const response = await request(app.getHttpServer()).post('/api/auth/login').send({}).expect(503);
    expect(response.body.message).toBe(AUTH_MESSAGES.googleNotConfigured);
  });

  it('Google chuyển về khi chưa cấu hình: về trang Đăng nhập kèm loginError=notConfigured', async () => {
    const response = await request(app.getHttpServer()).get('/api/auth/google/callback').query({ code: 'ma', state: 'x' }).expect(302);
    expect(response.headers['location']).toMatch(/loginError=notConfigured$/);
  });
});
