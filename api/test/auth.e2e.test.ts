/* Test nhóm API auth và guard quyền. Cần database đã migrate và seed (pnpm --filter api exec prisma db seed). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Controller, Get, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  ApiErrorBodySchema,
  AUTH_MESSAGES,
  DEFAULT_DEMO_USER_ID,
  DemoUsersResponseSchema,
  LoginResponseSchema,
  SEED_USERS,
  SessionSchema,
} from '@qlcv/shared';
import { RequireAdmin, RequireLogin } from '../src/auth/require-permission.decorator';
import { PrismaService } from '../src/common/prisma.service';
import { AppConfig } from '../src/config/app-config';
import { createTestApp } from './create-test-app';

const FORBIDDEN_TEST_MESSAGE = 'Bạn không có quyền xem trang thử.';
/** Tài khoản mẫu: Admin, Người dùng */
const ADMIN_ID = 'u1';
const USER_ID = 'u3';

/** Route chỉ có trong test, để thử guard. */
@Controller('test-guard')
class GuardProbeController {
  @Get('login-only')
  @RequireLogin()
  loginOnly(): { ok: true } {
    return { ok: true };
  }

  @Get('admin-only')
  @RequireAdmin(FORBIDDEN_TEST_MESSAGE)
  adminOnly(): { ok: true } {
    return { ok: true };
  }
}

describe('auth', () => {
  let app: INestApplication;

  /**
   * Đăng nhập thử một tài khoản mẫu.
   * @param userId  id tài khoản
   * @returns       cookie để gửi kèm các request sau
   */
  async function loginAs(userId: string): Promise<string> {
    const response = await request(app.getHttpServer()).post('/api/auth/login').send({ userId }).expect(200);
    return (response.headers['set-cookie'] as unknown as string[]).map((cookie) => cookie.split(';')[0]).join('; ');
  }

  beforeAll(async () => {
    app = await createTestApp([GuardProbeController]);
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /auth/me chưa đăng nhập: 401', async () => {
    const response = await request(app.getHttpServer()).get('/api/auth/me').expect(401);
    expect(ApiErrorBodySchema.parse(response.body).message).toBe(AUTH_MESSAGES[401]);
  });

  it('đăng nhập thử trả Session đúng hợp đồng và cookie httpOnly', async () => {
    const response = await request(app.getHttpServer()).post('/api/auth/login').send({ userId: USER_ID }).expect(200);
    expect(LoginResponseSchema.parse(response.body)).toMatchObject({ kind: 'session' });
    expect(SessionSchema.parse(response.body.session)).toMatchObject({ user: { id: USER_ID }, role: 'user' });
    const cookie = (response.headers['set-cookie'] as unknown as string[])[0]!;
    expect(cookie).toMatch(/^qlcv_session=[0-9a-f]{64};/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
  });

  it('không gửi tài khoản thì đăng nhập vào tài khoản mẫu mặc định (Admin)', async () => {
    const response = await request(app.getHttpServer()).post('/api/auth/login').send({}).expect(200);
    expect(SessionSchema.parse(response.body.session)).toMatchObject({ user: { id: DEFAULT_DEMO_USER_ID }, role: 'admin' });
  });

  it('có cookie thì GET /auth/me trả đúng người, vai trò', async () => {
    const cookie = await loginAs(ADMIN_ID);
    const response = await request(app.getHttpServer()).get('/api/auth/me').set('Cookie', cookie).expect(200);
    expect(SessionSchema.parse(response.body)).toEqual({
      user: { id: ADMIN_ID, email: 'leminhanh@gmail.com', name: 'Lê Minh Anh' },
      role: 'admin',
      profileCompleted: true,
    });
  });

  it('cookie sai: 401', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').set('Cookie', 'qlcv_session=khong-co').expect(401);
  });

  it('đăng xuất: 204, cookie cũ hết dùng được', async () => {
    const cookie = await loginAs(ADMIN_ID);
    await request(app.getHttpServer()).post('/api/auth/logout').set('Cookie', cookie).expect(204);
    await request(app.getHttpServer()).get('/api/auth/me').set('Cookie', cookie).expect(401);
  });

  it('đăng nhập lại (đổi người dùng) thì phiên cũ hết dùng được', async () => {
    const oldCookie = await loginAs(USER_ID);
    const response = await request(app.getHttpServer()).post('/api/auth/login').set('Cookie', oldCookie).send({ userId: ADMIN_ID }).expect(200);
    expect(response.body.session.user.id).toBe(ADMIN_ID);
    await request(app.getHttpServer()).get('/api/auth/me').set('Cookie', oldCookie).expect(401);
  });

  it('đăng nhập xóa các phiên đã hết hạn', async () => {
    const prisma = app.get(PrismaService);
    await prisma.authSession.create({
      data: { tokenHash: 'phien-het-han-de-thu', userId: USER_ID, expiresAt: new Date(Date.now() - 1000) },
    });
    await loginAs(ADMIN_ID);
    expect(await prisma.authSession.findUnique({ where: { tokenHash: 'phien-het-han-de-thu' } })).toBeNull();
  });

  it('đăng xuất khi chưa đăng nhập vẫn 204', async () => {
    await request(app.getHttpServer()).post('/api/auth/logout').expect(204);
  });

  it('đăng nhập thử tài khoản không có: 404, không tạo phiên', async () => {
    const response = await request(app.getHttpServer()).post('/api/auth/login').send({ userId: 'khong-co' }).expect(404);
    expect(response.body.message).toBe(AUTH_MESSAGES.noDemoAccount);
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  it('body sai: 422', async () => {
    const response = await request(app.getHttpServer()).post('/api/auth/login').send({ userId: 42 }).expect(422);
    expect(response.body.message).toBe(AUTH_MESSAGES[422]);
  });

  it('GET /auth/demo-users: mọi tài khoản, xếp theo họ tên', async () => {
    const response = await request(app.getHttpServer()).get('/api/auth/demo-users').expect(200);
    const { users } = DemoUsersResponseSchema.parse(response.body);
    // Mọi tài khoản trong database: người dùng mẫu và tài khoản ngoài mẫu (vd Admin đầu tiên của seed dev)
    expect(users).toHaveLength(await app.get(PrismaService).user.count());
    expect(users.map((user) => user.id)).toEqual(expect.arrayContaining(SEED_USERS.map((user) => user.id)));
    const names = users.map((user) => user.name);
    expect(names).toEqual([...names].sort((first, second) => first.localeCompare(second, 'vi')));
  });

  it('bản thật (dev-login trong ALWAYS_REAL_APIS): chưa cấu hình Google thì đăng nhập 503, danh sách tài khoản thử trống', async () => {
    const appConfig = app.get(AppConfig);
    const originalAlwaysReal = appConfig.alwaysRealApis;
    (appConfig as { alwaysRealApis: ReadonlySet<string> }).alwaysRealApis = new Set(['dev-login']);
    try {
      const login = await request(app.getHttpServer()).post('/api/auth/login').send({ userId: USER_ID }).expect(503);
      expect(login.body.message).toBe(AUTH_MESSAGES.googleNotConfigured);
      const demoUsers = await request(app.getHttpServer()).get('/api/auth/demo-users').expect(200);
      expect(demoUsers.body).toEqual({ users: [] });
    } finally {
      (appConfig as { alwaysRealApis: ReadonlySet<string> }).alwaysRealApis = originalAlwaysReal;
    }
  });

  it('guard: chưa đăng nhập 401; đăng nhập rồi không phải Admin 403; Admin 200', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/test-guard/login-only').expect(401);
    await request(server).get('/api/test-guard/admin-only').expect(401);

    const userCookie = await loginAs(USER_ID);
    await request(server).get('/api/test-guard/login-only').set('Cookie', userCookie).expect(200);
    const forbidden = await request(server).get('/api/test-guard/admin-only').set('Cookie', userCookie).expect(403);
    expect(forbidden.body.message).toBe(FORBIDDEN_TEST_MESSAGE);

    const adminCookie = await loginAs(ADMIN_ID);
    await request(server).get('/api/test-guard/admin-only').set('Cookie', adminCookie).expect(200);
  });
});
