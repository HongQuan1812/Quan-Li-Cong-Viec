/* Test thiết bị nhận thông báo đẩy (10b): khóa công khai, đăng kí / thôi nhận, máy đổi người đăng nhập, gửi thử (đúng nội dung, chỉ thiết bị của mình),
   thiết bị hết hạn thì xóa, dịch vụ thông báo lỗi 502, sai dạng 422, chưa đăng nhập 401. Chỗ gửi thay bằng bản ghi lại, không gửi ra mạng.
   Cần database đã migrate và seed. Thiết bị thử xóa khi xong. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ENDPOINTS, NOTIFY_MESSAGES, PushKeyResponseSchema, TEST_PUSH_MESSAGE, type PushMessage } from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import type { PushSubscription as PushDevice } from '../src/generated/prisma/client';
import { PushSender, type PushOutcome } from '../src/notify/push-sender';
import { createTestApp } from './create-test-app';
import { loginAs } from './test-users';

/** Chỗ gửi của test: ghi lại thông báo đã gửi; outcome đặt trước kết quả của lần gửi sau. */
class RecordingPushSender extends PushSender {
  readonly publicKey = 'BTestPublicKey_-';
  sent: { endpoint: string; message: PushMessage }[] = [];
  outcome: PushOutcome | 'error' = 'sent';

  async send(device: PushDevice, message: PushMessage): Promise<PushOutcome> {
    if (this.outcome === 'error') throw new Error('dịch vụ thông báo lỗi');
    this.sent.push({ endpoint: device.endpoint, message });
    return this.outcome;
  }
}

/** Địa chỉ nhận của thiết bị thử (không trùng dữ liệu thật). */
const ENDPOINT = 'https://push.test.invalid/e2e-device-1';
const device = (endpoint = ENDPOINT) => ({ endpoint, keys: { p256dh: 'BKeyOfDevice_-', auth: 'AuthSecret==' } });

describe('push', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sender = new RecordingPushSender();

  const cleanUp = () => prisma.pushSubscription.deleteMany({ where: { endpoint: { startsWith: 'https://push.test.invalid/' } } });

  beforeAll(async () => {
    app = await createTestApp([], (builder) => builder.overrideProvider(PushSender).useValue(sender));
    prisma = app.get(PrismaService);
    await cleanUp();
  });

  beforeEach(() => {
    sender.sent = [];
    sender.outcome = 'sent';
  });

  afterAll(async () => {
    await cleanUp();
    await app.close();
  });

  const api = (path: string) => `/api${path}`;
  const saveDevice = (cookie: string, body: unknown) =>
    request(app.getHttpServer()).put(api(ENDPOINTS.notify.pushDevices)).set('Cookie', cookie).set('User-Agent', 'Chrome test').send(body as object);
  const sendTest = (cookie: string, endpoint = ENDPOINT) => request(app.getHttpServer()).post(api(ENDPOINTS.notify.pushTest)).set('Cookie', cookie).send({ endpoint });

  it('khóa công khai cho trình duyệt đăng kí', async () => {
    const u1 = await loginAs(app, 'u1');
    const response = await request(app.getHttpServer()).get(api(ENDPOINTS.notify.pushKey)).set('Cookie', u1).expect(200);
    expect(PushKeyResponseSchema.parse(response.body)).toEqual({ publicKey: sender.publicKey });
  });

  it('đăng kí thiết bị rồi gửi thử: đúng nội dung, đúng thiết bị, ghi lần cuối dùng', async () => {
    const u1 = await loginAs(app, 'u1');
    await saveDevice(u1, device()).expect(204);
    await saveDevice(u1, device()).expect(204);
    const rows = await prisma.pushSubscription.findMany({ where: { endpoint: ENDPOINT } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: 'u1', p256dh: 'BKeyOfDevice_-', auth: 'AuthSecret==', userAgent: 'Chrome test', lastUsedAt: null });

    await sendTest(u1).expect(204);
    expect(sender.sent).toEqual([{ endpoint: ENDPOINT, message: TEST_PUSH_MESSAGE }]);
    expect((await prisma.pushSubscription.findUniqueOrThrow({ where: { endpoint: ENDPOINT } })).lastUsedAt).not.toBeNull();
  });

  it('máy đổi người đăng nhập: thiết bị chuyển sang người mới, người cũ không gửi thử tới được', async () => {
    const u1 = await loginAs(app, 'u1');
    const u2 = await loginAs(app, 'u2');
    await saveDevice(u1, device()).expect(204);
    await saveDevice(u2, device()).expect(204);
    expect((await prisma.pushSubscription.findUniqueOrThrow({ where: { endpoint: ENDPOINT } })).userId).toBe('u2');

    expect((await sendTest(u1).expect(404)).body.message).toBe(NOTIFY_MESSAGES.deviceNotFound);
    expect(sender.sent).toEqual([]);
  });

  it('thôi nhận: chỉ xóa thiết bị của mình', async () => {
    const u1 = await loginAs(app, 'u1');
    const u2 = await loginAs(app, 'u2');
    await saveDevice(u2, device()).expect(204);
    const remove = (cookie: string) => request(app.getHttpServer()).delete(api(ENDPOINTS.notify.pushDevices)).set('Cookie', cookie).send({ endpoint: ENDPOINT });

    await remove(u1).expect(204);
    expect(await prisma.pushSubscription.count({ where: { endpoint: ENDPOINT } })).toBe(1);
    await remove(u2).expect(204);
    expect(await prisma.pushSubscription.count({ where: { endpoint: ENDPOINT } })).toBe(0);
  });

  it('dịch vụ báo đăng kí hết hạn: xóa thiết bị, 410 · dịch vụ lỗi: 502, giữ thiết bị', async () => {
    const u1 = await loginAs(app, 'u1');
    await saveDevice(u1, device()).expect(204);

    sender.outcome = 'error';
    expect((await sendTest(u1).expect(502)).body.message).toBe(NOTIFY_MESSAGES.pushFailed);
    expect(await prisma.pushSubscription.count({ where: { endpoint: ENDPOINT } })).toBe(1);

    sender.outcome = 'gone';
    expect((await sendTest(u1).expect(410)).body.message).toBe(NOTIFY_MESSAGES.deviceNotFound);
    expect(await prisma.pushSubscription.count({ where: { endpoint: ENDPOINT } })).toBe(0);
  });

  it('đăng kí sai dạng: 422 · chưa đăng nhập: 401', async () => {
    const u1 = await loginAs(app, 'u1');
    expect((await saveDevice(u1, { endpoint: 'http://push.test.invalid/x', keys: device().keys }).expect(422)).body.message).toBe(NOTIFY_MESSAGES.invalidDevice);
    expect((await saveDevice(u1, { endpoint: ENDPOINT }).expect(422)).body.message).toBe(NOTIFY_MESSAGES.invalidDevice);

    await request(app.getHttpServer()).get(api(ENDPOINTS.notify.pushKey)).expect(401);
    await request(app.getHttpServer()).put(api(ENDPOINTS.notify.pushDevices)).send(device()).expect(401);
    await request(app.getHttpServer()).post(api(ENDPOINTS.notify.pushTest)).send({ endpoint: ENDPOINT }).expect(401);
  });
});
