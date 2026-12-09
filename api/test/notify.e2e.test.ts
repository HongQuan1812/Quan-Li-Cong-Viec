/* Test cấu hình thông báo (10a): chưa lưu thì mặc định, lưu cả cấu hình, mỗi người chỉ thấy của mình, cấu hình sai 422, chưa đăng nhập 401.
   Cần database đã migrate và seed. Cấu hình của u1 xóa khi xong. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ENDPOINTS, NOTIFY_MESSAGES, NotifySettingsSchema, defaultNotifySettings } from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { loginAs } from './test-users';

describe('notify', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
    await app.get(PrismaService).notifySetting.deleteMany({ where: { userId: { in: ['u1', 'u2'] } } });
  });

  afterAll(async () => {
    await app.get(PrismaService).notifySetting.deleteMany({ where: { userId: { in: ['u1', 'u2'] } } });
    await app.close();
  });

  /** Gọi API cấu hình của người có cookie. */
  const settingsOf = (cookie: string) => request(app.getHttpServer()).get(`/api${ENDPOINTS.notify.settings}`).set('Cookie', cookie);
  const save = (cookie: string, body: unknown) => request(app.getHttpServer()).put(`/api${ENDPOINTS.notify.settings}`).set('Cookie', cookie).send(body as object);

  it('chưa lưu thì mặc định; lưu rồi đọc lại đúng, người khác vẫn mặc định', async () => {
    const u1 = await loginAs(app, 'u1');
    expect(NotifySettingsSchema.parse((await settingsOf(u1).expect(200)).body)).toEqual(defaultNotifySettings());

    const changed = defaultNotifySettings();
    changed.remind = [90, 3 * 1440];
    changed.types.news.push = false;
    changed.types.dueSoon.calendar = false;
    changed.quiet = { on: false, from: '22:00', to: '06:00', weekend: false, overdue: false };
    changed.batch = true;
    // Các lần nhắc lưu sớm trước
    const saved = { ...changed, remind: [3 * 1440, 90] };
    expect((await save(u1, changed).expect(200)).body).toEqual(saved);
    expect((await settingsOf(u1).expect(200)).body).toEqual(saved);

    const u2 = await loginAs(app, 'u2');
    expect((await settingsOf(u2).expect(200)).body).toEqual(defaultNotifySettings());
  });

  it('cấu hình sai: 422', async () => {
    const u2 = await loginAs(app, 'u2');
    const untimed = defaultNotifySettings();
    untimed.types.assigned.calendar = true;
    expect((await save(u2, untimed).expect(422)).body.message).toBe(NOTIFY_MESSAGES.invalid);

    const same = defaultNotifySettings();
    same.quiet.to = same.quiet.from;
    expect((await save(u2, same).expect(422)).body.message).toBe(NOTIFY_MESSAGES.sameQuietTimes);

    expect((await save(u2, { ...defaultNotifySettings(), remind: [2] }).expect(422)).body.message).toBe(NOTIFY_MESSAGES.invalid);
    expect(await app.get(PrismaService).notifySetting.count({ where: { userId: 'u2' } })).toBe(0);
  });

  it('chưa đăng nhập: 401', async () => {
    await request(app.getHttpServer()).get(`/api${ENDPOINTS.notify.settings}`).expect(401);
  });
});
