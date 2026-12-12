/* Test nhóm API accounts (Quản lí tài khoản). Cần database đã migrate và seed.
   Test tạo tài khoản riêng để sửa, xong thì xóa, không đụng dữ liệu mẫu. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  ACCOUNT_MESSAGES,
  ACCOUNT_ROLE_LOCK_MESSAGES,
  AccountCccdsResponseSchema,
  AccountSchema,
  AccountsResponseSchema,
  SEED_USERS,
  VALIDATION_MESSAGES,
  listQueryParams,
  type ListQuery,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { deleteTestUsers } from './test-users';

/** Tài khoản mẫu: Admin, Người dùng */
const ADMIN_ID = 'u1';
const USER_ID = 'u3';
/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-tai-khoan-';

describe('accounts', () => {
  let app: INestApplication;
  let adminCookie: string;
  let userCookie: string;

  /**
   * Đăng nhập thử một tài khoản mẫu.
   * @param userId  id tài khoản
   * @returns       cookie để gửi kèm các request sau
   */
  async function loginAs(userId: string): Promise<string> {
    const response = await request(app.getHttpServer()).post('/api/auth/login').send({ userId }).expect(200);
    return (response.headers['set-cookie'] as unknown as string[]).map((cookie) => cookie.split(';')[0]).join('; ');
  }

  /**
   * Gọi danh sách tài khoản bằng cookie Admin.
   * @param changes  phần khác mặc định của lần hỏi trang (trang 1, 100 dòng)
   * @returns        body đã kiểm theo hợp đồng
   */
  async function listAccounts(changes: Partial<ListQuery> = {}) {
    const listQuery: ListQuery = { page: 1, pageSize: 100, search: '', sort: [], filters: { join: 'and', children: [] }, ...changes };
    const response = await request(app.getHttpServer()).get('/api/accounts').query(listQueryParams(listQuery)).set('Cookie', adminCookie).expect(200);
    return AccountsResponseSchema.parse(response.body);
  }

  /**
   * Tạo một tài khoản để thử.
   * @param changes  phần khác mặc định
   * @returns        tài khoản vừa tạo
   */
  async function createTestAccount(changes: Record<string, string> = {}) {
    const body = { name: 'Người Dùng Thử', email: `${TEST_EMAIL_PREFIX}${Date.now()}${Math.random()}@gmail.com`, role: 'user', phone: '', cccd: '', ...changes };
    const response = await request(app.getHttpServer()).post('/api/accounts').set('Cookie', adminCookie).send(body).expect(201);
    return AccountSchema.parse(response.body);
  }

  beforeAll(async () => {
    app = await createTestApp();
    adminCookie = await loginAs(ADMIN_ID);
    userCookie = await loginAs(USER_ID);
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('chưa đăng nhập 401; không phải Admin 403 ở mọi API', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/accounts').expect(401);
    for (const call of [
      request(server).get('/api/accounts').set('Cookie', userCookie),
      request(server).get('/api/accounts/cccds?userIds=u1').set('Cookie', userCookie),
      request(server).post('/api/accounts').set('Cookie', userCookie).send({}),
      request(server).put('/api/accounts/u2').set('Cookie', userCookie).send({}),
    ]) {
      const response = await call.expect(403);
      expect(response.body.message).toBe(ACCOUNT_MESSAGES[403]);
    }
  });

  it('danh sách: đủ tài khoản, mặc định Tham gia mới nhất lên đầu (cùng lúc thì họ tên A → Z), SĐT / CCCD là giá trị chính của hồ sơ, CCCD che', async () => {
    // Tài khoản mẫu tạo cùng lúc: lùi ngày của u3, đẩy ngày của u7 để thấy thứ tự theo Tham gia, đọc xong trả lại
    const { user } = app.get(PrismaService);
    const before = await user.findMany({ where: { id: { in: ['u3', 'u7'] } }, select: { id: true, createdAt: true } });
    await user.update({ where: { id: 'u3' }, data: { createdAt: new Date('2020-01-01T00:00:00Z') } });
    await user.update({ where: { id: 'u7' }, data: { createdAt: new Date('2100-01-01T00:00:00Z') } });
    const { accounts, total } = await listAccounts().finally(() => Promise.all(before.map(({ id, createdAt }) => user.update({ where: { id }, data: { createdAt } }))));
    expect(total).toBeGreaterThanOrEqual(SEED_USERS.length);
    expect(accounts.at(0)?.id).toBe('u7');
    expect(accounts.at(-1)?.id).toBe('u3');
    expect(accounts).toEqual([...accounts].sort((first, second) => second.joinedAt.localeCompare(first.joinedAt) || first.name.localeCompare(second.name, 'vi')));
    expect(accounts.find((account) => account.id === 'u7')).toMatchObject({ phone: '0918641969', maskedCccd: '••••••••0959' });
    expect(accounts.find((account) => account.id === ADMIN_ID)).toMatchObject({ phone: '0911234567', maskedCccd: '••••••••0137' });
  });

  it('tìm được theo CCCD đầy đủ; lọc CCCD "Trống" ra người chưa có CCCD', async () => {
    const bySearch = await listAccounts({ search: '079204010137' });
    expect(bySearch.accounts.map((account) => account.id)).toEqual([ADMIN_ID]);
    const emptyCccd = await listAccounts({
      filters: { join: 'and', children: [{ fieldKey: 'cccd', operator: 'empty', value: '', from: '', to: '' }] },
    });
    expect(emptyCccd.accounts.map((account) => account.id).filter((id) => id.startsWith('u')).sort()).toEqual(['u5', 'u8']);
  });

  it('lọc "không": CCCD không Trống thì bỏ người chưa có CCCD', async () => {
    const all = await listAccounts();
    const notEmptyCccd = await listAccounts({
      filters: { join: 'and', children: [{ fieldKey: 'cccd', operator: 'empty', value: '', from: '', to: '', negate: true }] },
    });
    const ids = notEmptyCccd.accounts.map((account) => account.id);
    expect(ids).not.toContain('u5');
    expect(ids).not.toContain('u8');

    // Chỉ đếm người dùng mẫu (database dev có thể có tài khoản ngoài mẫu, vd Admin đầu tiên chưa có CCCD): mẫu chỉ u5, u8 chưa có CCCD
    const seedIds = new Set<string>(SEED_USERS.map((user) => user.id));
    const seedCount = (accountIds: string[]) => accountIds.filter((id) => seedIds.has(id)).length;
    expect(seedCount(ids)).toBe(seedCount(all.accounts.map((account) => account.id)) - 2);
  });

  it('CCCD đầy đủ theo id; người chưa có CCCD không có mặt; danh sách id sai thì 422', async () => {
    const response = await request(app.getHttpServer()).get('/api/accounts/cccds?userIds=u1,u5').set('Cookie', adminCookie).expect(200);
    expect(AccountCccdsResponseSchema.parse(response.body)).toEqual({ cccds: { u1: '079204010137' } });
    await request(app.getHttpServer()).get('/api/accounts/cccds').set('Cookie', adminCookie).expect(422);
  });

  it('tạo: email đổi về chữ thường, SĐT bỏ khoảng trắng, có hai trường cố định trong hồ sơ, có nhóm cá nhân, chưa bổ sung thông tin', async () => {
    const created = await createTestAccount({ email: `${TEST_EMAIL_PREFIX}HOA@Gmail.com`, phone: '028 3829 1234', cccd: '079204099999' });
    expect(created).toMatchObject({ email: `${TEST_EMAIL_PREFIX}hoa@gmail.com`, phone: '02838291234', maskedCccd: '••••••••9999', role: 'user' });
    const prisma = app.get(PrismaService);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: created.id } })).completed).toBe(false);
    const fields = await prisma.profileField.findMany({ where: { userId: created.id }, orderBy: { position: 'asc' } });
    expect(fields.map((field) => field.fixedKey)).toEqual(['phone', 'cccd']);
    const personalTeam = await prisma.team.findUnique({ where: { id: `p-${created.id}` }, include: { members: true } });
    expect(personalTeam).toMatchObject({ personal: true, ownerId: created.id, members: [{ userId: created.id }] });
  });

  it('tạo: email trùng 409; họ tên một chữ, CCCD, SĐT sai dạng 422 kèm câu báo của ô', async () => {
    const server = app.getHttpServer();
    const duplicate = await request(server).post('/api/accounts').set('Cookie', adminCookie)
      .send({ name: 'Lê Minh Anh', email: 'LeMinhAnh@gmail.com', role: 'user', phone: '', cccd: '' }).expect(409);
    expect(duplicate.body.message).toBe(ACCOUNT_MESSAGES.emailTaken);
    const invalidCases: [Record<string, string>, string][] = [
      [{ name: 'Quân' }, VALIDATION_MESSAGES.fullName],
      [{ cccd: '179204010137' }, VALIDATION_MESSAGES.cccd],
      [{ phone: '12345' }, VALIDATION_MESSAGES.phone],
      [{ email: 'khong-phai-email' }, VALIDATION_MESSAGES.email],
    ];
    for (const [changes, message] of invalidCases) {
      const body = { name: 'Người Thử', email: `${TEST_EMAIL_PREFIX}x@gmail.com`, role: 'user', phone: '', cccd: '', ...changes };
      const response = await request(server).post('/api/accounts').set('Cookie', adminCookie).send(body).expect(422);
      expect(response.body.message).toBe(message);
    }
  });

  it('sửa: họ tên, vai trò; SĐT sửa giá trị chính; xóa trống thì giá trị kế tiếp thành giá trị chính', async () => {
    const created = await createTestAccount({ phone: '0911111111' });
    const prisma = app.get(PrismaService);
    const phoneField = await prisma.profileField.findUniqueOrThrow({ where: { userId_fixedKey: { userId: created.id, fixedKey: 'phone' } } });
    await prisma.profileValue.create({ data: { id: `v-thu-${created.id}`, fieldId: phoneField.id, value: '0922222222', note: 'Công việc', position: 1 } });

    const server = app.getHttpServer();
    const saved = await request(server).put(`/api/accounts/${created.id}`).set('Cookie', adminCookie)
      .send({ name: '  Người   Đã Sửa ', role: 'admin', phone: '0933 333 333', cccd: '079204088888' }).expect(200);
    expect(AccountSchema.parse(saved.body)).toMatchObject({ name: 'Người Đã Sửa', role: 'admin', phone: '0933333333', maskedCccd: '••••••••8888' });

    const cleared = await request(server).put(`/api/accounts/${created.id}`).set('Cookie', adminCookie)
      .send({ name: 'Người Đã Sửa', role: 'user', phone: '', cccd: '' }).expect(200);
    expect(cleared.body).toMatchObject({ role: 'user', phone: '0922222222', maskedCccd: null });
  });

  it('sửa: không đổi được vai trò của chính mình (nên luôn còn ít nhất một Admin); không có tài khoản 404', async () => {
    const server = app.getHttpServer();
    const own = await request(server).put(`/api/accounts/${ADMIN_ID}`).set('Cookie', adminCookie)
      .send({ name: 'Lê Minh Anh', role: 'user', phone: '0911234567', cccd: '079204010137' }).expect(422);
    expect(own.body.message).toBe(ACCOUNT_ROLE_LOCK_MESSAGES.ownRole);

    const missing = await request(server).put('/api/accounts/khong-co').set('Cookie', adminCookie)
      .send({ name: 'Ai Đó', role: 'user', phone: '', cccd: '' }).expect(404);
    expect(missing.body.message).toBe(ACCOUNT_MESSAGES[404]);
  });
});
