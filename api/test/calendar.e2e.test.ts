/* Test Google Calendar (10e, docs 12 mục Kênh Google Calendar):
   - bản giả dev-google-calendar: kết nối bằng email, ghi sự kiện theo việc (hạn chót, buổi đã đăng kí, hạn đăng kí), theo cột Google Calendar và Nhắc trước,
     việc xong thì xóa sự kiện, ngắt kết nối;
   - bản thật: đường dẫn sang Google xin calendar.app.created, Google chuyển về thì lưu token mã hóa, tạo lịch Công việc, ghi sự kiện đúng dạng Calendar API;
     lịch bị xóa thì tạo lại; Google thu hồi quyền thì ngừng ghi; ngắt kết nối thì xóa lịch, thu hồi token.
   - link iCal: tạo / đổi mã / tắt, tải không cần đăng nhập ra đúng các sự kiện của lịch Công việc (không cần kết nối Google), mã cũ 404.
   Gọi Google thay bằng fetch giả. Việc thử hạn năm 2099; nhóm, người dùng của test xóa khi xong. */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  CalendarConnectMessageSchema,
  CalendarFeedResponseSchema,
  CalendarStatusResponseSchema,
  CreateTaskResponseSchema,
  NotifySettingsSchema,
  TeamSchema,
  plainTextToRichText,
  teamTasksPath,
  type CalendarConnectMessage,
  type CreateTaskRequest,
} from '@qlcv/shared';
import { CalendarSyncService } from '../src/calendar/calendar-sync.service';
import { PrismaService } from '../src/common/prisma.service';
import { CONNECT_RESULT_ID } from '../src/google/google-connect-page';
import { decryptToken } from '../src/google/google-token';
import { createTestApp } from './create-test-app';
import { cookiesOf, fakeIdToken, TEST_GOOGLE_CLIENT_ID, TEST_GOOGLE_CLIENT_SECRET, useRealGoogle } from './google-test-helpers';
import { createTestUser, deleteTestUsers } from './test-users';

/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-lich-google-';

/** Form Thêm việc: giao cho người, hạn chót 31/12/2099 17:00. */
const filledTask = (changes: Partial<CreateTaskRequest> = {}): CreateTaskRequest => ({
  title: 'Việc thử lịch',
  content: plainTextToRichText('Nội dung thử'),
  workGroup: null,
  assignMode: 'assign',
  followerId: '',
  doerIds: [],
  need: null,
  closeAt: '',
  timeKind: 'due',
  due: '2099-12-31T17:00',
  start: '',
  end: '',
  allDay: false,
  repeat: null,
  split: 'one',
  sourceIds: [],
  groupId: null,
  file: null,
  ...changes,
});

/**
 * Nhóm mới không duyệt vào / ra: chủ nhóm và một thành viên.
 * @param app  ứng dụng
 * @returns    nhóm, chủ nhóm, thành viên, hàm thêm việc (chủ nhóm thêm)
 */
async function teamOfTwo(app: INestApplication) {
  const call = (cookie: string, path: string) => request(app.getHttpServer()).post(`/api${path}`).set('Cookie', cookie);
  const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
  const member = await createTestUser(app, TEST_EMAIL_PREFIX);
  const team = TeamSchema.parse(
    (await call(owner.cookie, '/teams').send({ name: 'Nhóm thử lịch', tag: `L${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false }).expect(201))
      .body,
  );
  await call(member.cookie, `/teams/${team.id}/join`).expect(200);
  const addTask = async (changes: Partial<CreateTaskRequest> = {}) =>
    CreateTaskResponseSchema.parse((await call(owner.cookie, teamTasksPath(team.id)).send(filledTask(changes)).expect(201)).body).tasks[0]!;
  return { team, owner, member, addTask };
}

describe('Google Calendar, bản giả', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let calendarSync: CalendarSyncService;

  const status = async (cookie: string) => CalendarStatusResponseSchema.parse((await request(app.getHttpServer()).get('/api/calendar').set('Cookie', cookie).expect(200)).body);
  const eventsOf = (userId: string) => prisma.calendarEvent.findMany({ where: { userId }, orderBy: { key: 'asc' } });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    calendarSync = app.get(CalendarSyncService);
  });

  afterAll(async () => {
    await calendarSync.idle();
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('chưa kết nối: account null, cách kết nối demo; ngắt kết nối: 404', async () => {
    const { cookie } = await createTestUser(app, TEST_EMAIL_PREFIX);
    expect(await status(cookie)).toEqual({ connectMode: 'demo', account: null });
    await request(app.getHttpServer()).delete('/api/calendar').set('Cookie', cookie).expect(404);
  });

  it('kết nối: ghi hạn chót (việc mình làm), buổi đã đăng kí, hạn đăng kí (chưa đăng kí); kết nối lần nữa: 409', async () => {
    const { owner, member, addTask } = await teamOfTwo(app);
    const dueTask = await addTask({ followerId: owner.userId, doerIds: [member.userId] });
    const shift = await addTask({ title: 'Buổi trực', assignMode: 'signup', need: 1, closeAt: '2099-12-20T17:00', timeKind: 'span', due: '', start: '2099-12-22T08:00', end: '2099-12-22T11:00' });
    const otherShift = await addTask({ title: 'Buổi khác', assignMode: 'signup', need: 1, closeAt: '2099-12-21T09:00', timeKind: 'span', due: '', start: '2099-12-23T08:00', end: '2099-12-23T11:00' });
    await prisma.taskRegistration.create({ data: { taskId: shift.id, userId: member.userId, at: new Date() } });

    const connected = await request(app.getHttpServer()).post('/api/calendar/connect').set('Cookie', member.cookie).send({ email: 'Lich.Thu@Gmail.com' }).expect(200);
    expect(connected.body).toEqual({ kind: 'connected', account: { email: 'lich.thu@gmail.com' } });
    const events = await eventsOf(member.userId);
    expect(events.map(({ key, summary, start, end, remind }) => ({ key, summary, start, end, remind }))).toEqual([
      { key: `close:${otherShift.id}`, summary: 'Hạn đăng kí: Buổi khác', start: '2099-12-21T09:00', end: '2099-12-21T09:30', remind: [1440, 60] },
      { key: `task:${dueTask.id}`, summary: 'Hạn chót: Việc thử lịch', start: '2099-12-31T17:00', end: '2099-12-31T17:30', remind: [1440, 60] },
      { key: `task:${shift.id}`, summary: 'Buổi trực', start: '2099-12-22T08:00', end: '2099-12-22T11:00', remind: [1440, 60] },
    ]);
    expect(events[1]!.description).toMatch(new RegExp(`^Nhóm Nhóm thử lịch\\n.+/#/viec/${dueTask.id}$`));

    const shown = await status(member.cookie);
    expect(shown.account).toMatchObject({ email: 'lich.thu@gmail.com', events: 3, problem: null, syncedAt: expect.any(String) });
    await request(app.getHttpServer()).post('/api/calendar/connect').set('Cookie', member.cookie).send({}).expect(409);
  });

  it('đổi cấu hình: bỏ cột Google Calendar thì xóa sự kiện, đổi Nhắc trước thì sửa; việc hoàn thành thì xóa; ngắt kết nối thì xóa hết', async () => {
    const { owner, member, addTask } = await teamOfTwo(app);
    const dueTask = await addTask({ followerId: owner.userId, doerIds: [member.userId] });
    await addTask({ title: 'Họp', followerId: owner.userId, doerIds: [member.userId], timeKind: 'span', due: '', start: '2099-12-24T08:00', end: '2099-12-24T09:00' });
    await request(app.getHttpServer()).post('/api/calendar/connect').set('Cookie', member.cookie).send({}).expect(200);
    expect(await eventsOf(member.userId)).toHaveLength(2);

    // Lưu cấu hình thì ghi lại lịch
    const settings = NotifySettingsSchema.parse((await request(app.getHttpServer()).get('/api/notify/me').set('Cookie', member.cookie).expect(200)).body);
    settings.types.timeWindow.calendar = false;
    settings.remind = [30];
    await request(app.getHttpServer()).put('/api/notify/me').set('Cookie', member.cookie).send(settings).expect(200);
    await calendarSync.idle();
    expect((await eventsOf(member.userId)).map(({ key, remind }) => ({ key, remind }))).toEqual([{ key: `task:${dueTask.id}`, remind: [30] }]);

    // Việc hoàn thành: lần ghi sau xóa sự kiện
    await prisma.task.update({ where: { id: dueTask.id }, data: { status: 'done' } });
    await calendarSync.syncUser(member.userId);
    expect(await eventsOf(member.userId)).toEqual([]);

    await request(app.getHttpServer()).delete('/api/calendar').set('Cookie', member.cookie).expect(204);
    expect(await prisma.calendarAccount.count({ where: { userId: member.userId } })).toBe(0);
    expect((await status(member.cookie)).account).toBeNull();
  });
});

describe('Google Calendar, bản thật', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let calendarSync: CalendarSyncService;
  let restoreEnv: () => void;

  /** Các lần gọi Google (trừ đổi code): phương thức, đường dẫn, body. */
  let googleCalls: { method: string; url: string; body: unknown }[] = [];
  /** Lịch lich-1 đã bị xóa trên Google (mọi lệnh tới lịch đó trả 404). */
  let calendarGone = false;
  /** Google từ chối refresh token. */
  let tokenRevoked = false;

  beforeAll(async () => {
    restoreEnv = useRealGoogle(TEST_GOOGLE_CLIENT_ID, TEST_GOOGLE_CLIENT_SECRET, 'dev-google-calendar');
    app = await createTestApp();
    prisma = app.get(PrismaService);
    calendarSync = app.get(CalendarSyncService);
  });

  afterEach(async () => {
    await calendarSync.idle();
    vi.restoreAllMocks();
    googleCalls = [];
    calendarGone = false;
    tokenRevoked = false;
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
    restoreEnv();
  });

  /** Google giả: đổi code, đổi refresh token, Calendar API, thu hồi token. */
  const fakeGoogle = () => {
    let calendars = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = typeof init?.body === 'string' && init.body.startsWith('{') ? JSON.parse(init.body) : init?.body ? String(init.body) : null;
      if (url === 'https://oauth2.googleapis.com/token' && String(init?.body).includes('grant_type=authorization_code')) {
        return Response.json({ id_token: fakeIdToken('Lich.That@Gmail.com', null, 'sub-lich'), refresh_token: 'refresh-lich' });
      }
      googleCalls.push({ method, url, body });
      if (url === 'https://oauth2.googleapis.com/token') return tokenRevoked ? new Response('invalid_grant', { status: 400 }) : Response.json({ access_token: 'access-lich', expires_in: 3600 });
      if (url === 'https://oauth2.googleapis.com/revoke') return new Response('', { status: 200 });
      if (url === 'https://www.googleapis.com/calendar/v3/calendars' && method === 'POST') return Response.json({ id: `lich-${++calendars}` });
      if (calendarGone && url.includes('/calendars/lich-1/')) return new Response('', { status: 404 });
      if (url.endsWith('/events') && method === 'POST') return Response.json({ id: `su-kien-${googleCalls.length}` });
      if (method === 'DELETE') return new Response(null, { status: 204 });
      return Response.json({});
    });
  };

  /**
   * Bấm Kết nối rồi giả làm Google chuyển về.
   * @param cookie  cookie của người bấm
   * @returns       tin trang callback gửi về
   */
  const connect = async (cookie: string): Promise<CalendarConnectMessage> => {
    const started = await request(app.getHttpServer()).post('/api/calendar/connect').set('Cookie', cookie).send({}).expect(200);
    const state = new URL(started.body.url as string).searchParams.get('state')!;
    const response = await request(app.getHttpServer())
      .get('/api/calendar/callback')
      .query({ code: 'ma-tu-google', state })
      .set('Cookie', [cookie, ...cookiesOf(started)].join('; '))
      .expect(200);
    expect(response.headers['content-security-policy']).toContain("default-src 'none'");
    await calendarSync.idle();
    return CalendarConnectMessageSchema.parse(JSON.parse(new RegExp(`id="${CONNECT_RESULT_ID}">(.*?)</script>`).exec(response.text)?.[1] ?? 'null'));
  };

  it('POST /calendar/connect: đường dẫn sang Google xin calendar.app.created, refresh token, PKCE, chuyển về /api/calendar/callback; cookie chỉ gửi cho callback', async () => {
    const { cookie } = await createTestUser(app, TEST_EMAIL_PREFIX);
    const response = await request(app.getHttpServer()).post('/api/calendar/connect').set('Cookie', cookie).send({}).expect(200);
    const url = new URL(response.body.url as string);
    expect(url.searchParams.get('scope')).toBe('openid email https://www.googleapis.com/auth/calendar.app.created');
    expect(url.searchParams.get('redirect_uri')).toMatch(/\/api\/calendar\/callback$/);
    expect(url.searchParams.get('access_type')).toBe('offline');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    const stateCookie = (response.headers['set-cookie'] as unknown as string[]).find((setCookie) => setCookie.startsWith('qlcv_calendar_oauth='));
    expect(stateCookie).toMatch(/HttpOnly/i);
    expect(stateCookie).toMatch(/Path=\/api\/calendar\/callback/);
  });

  it('Google chuyển về: lưu token mã hóa, tạo lịch Công việc, ghi sự kiện theo dạng Calendar API; state sai: failed', async () => {
    const { owner, member, addTask } = await teamOfTwo(app);
    await addTask({ followerId: owner.userId, doerIds: [member.userId], allDay: true, due: '2099-12-31T00:00' });
    fakeGoogle();

    // State sai: không đổi code
    const started = await request(app.getHttpServer()).post('/api/calendar/connect').set('Cookie', member.cookie).send({}).expect(200);
    const wrong = await request(app.getHttpServer()).get('/api/calendar/callback').query({ code: 'ma', state: 'sai' }).set('Cookie', [member.cookie, ...cookiesOf(started)].join('; ')).expect(200);
    expect(wrong.text).toContain('"ok":false');

    expect(await connect(member.cookie)).toEqual({ type: 'qlcv-calendar-connect', ok: true, account: { email: 'lich.that@gmail.com' } });
    const account = await prisma.calendarAccount.findUniqueOrThrow({ where: { userId: member.userId } });
    expect(decryptToken(account.encryptedRefreshToken!, TEST_GOOGLE_CLIENT_SECRET)).toBe('refresh-lich');
    expect(account.calendarId).toBe('lich-1');

    const created = googleCalls.find((call) => call.url === 'https://www.googleapis.com/calendar/v3/calendars');
    expect(created?.body).toEqual({ summary: 'Công việc', timeZone: 'Asia/Ho_Chi_Minh' });
    const inserted = googleCalls.find((call) => call.url.endsWith('/calendars/lich-1/events'));
    expect(inserted?.body).toMatchObject({
      summary: 'Hạn chót: Việc thử lịch',
      start: { date: '2099-12-31' },
      end: { date: '2100-01-01' },
      recurrence: [],
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 1440 }, { method: 'popup', minutes: 60 }] },
    });
  });

  it('lịch Công việc bị xóa trên Google: tạo lại; Google thu hồi quyền: ngừng ghi, báo revoked; ngắt kết nối: xóa lịch, thu hồi token', async () => {
    const { owner, member, addTask } = await teamOfTwo(app);
    await addTask({ followerId: owner.userId, doerIds: [member.userId] });
    fakeGoogle();
    await connect(member.cookie);

    // Lịch đã bị xóa: sửa sự kiện báo 404 → tạo lịch mới, ghi lại từ đầu
    calendarGone = true;
    await prisma.calendarEvent.updateMany({ where: { userId: member.userId }, data: { remind: [5] } });
    await calendarSync.syncUser(member.userId);
    expect((await prisma.calendarAccount.findUniqueOrThrow({ where: { userId: member.userId } })).calendarId).toBe('lich-2');
    expect((await prisma.calendarEvent.findMany({ where: { userId: member.userId } })).map((event) => event.remind)).toEqual([[1440, 60]]);
    expect(googleCalls.some((call) => call.url.endsWith('/calendars/lich-2/events'))).toBe(true);

    // Thu hồi quyền
    calendarSync.forgetToken(member.userId);
    tokenRevoked = true;
    await calendarSync.syncUser(member.userId);
    const revoked = CalendarStatusResponseSchema.parse((await request(app.getHttpServer()).get('/api/calendar').set('Cookie', member.cookie).expect(200)).body);
    expect(revoked.account?.problem).toBe('revoked');

    // Ngắt kết nối: đã mất quyền thì không xóa lịch, vẫn thu hồi token, xóa dòng
    googleCalls = [];
    await request(app.getHttpServer()).delete('/api/calendar').set('Cookie', member.cookie).expect(204);
    expect(googleCalls.map((call) => call.url)).toEqual(['https://oauth2.googleapis.com/revoke']);
    expect(await prisma.calendarAccount.count({ where: { userId: member.userId } })).toBe(0);
    expect(await prisma.calendarEvent.count({ where: { userId: member.userId } })).toBe(0);
  });

  it('ngắt kết nối khi còn quyền: xóa lịch Công việc trên Google rồi thu hồi token', async () => {
    const { owner, member, addTask } = await teamOfTwo(app);
    await addTask({ followerId: owner.userId, doerIds: [member.userId] });
    fakeGoogle();
    await connect(member.cookie);
    googleCalls = [];
    await request(app.getHttpServer()).delete('/api/calendar').set('Cookie', member.cookie).expect(204);
    expect(googleCalls.map((call) => `${call.method} ${call.url}`)).toEqual(['DELETE https://www.googleapis.com/calendar/v3/calendars/lich-1', 'POST https://oauth2.googleapis.com/revoke']);
  });
});

describe('Link iCal', () => {
  let app: INestApplication;

  const feedOf = async (cookie: string) => CalendarFeedResponseSchema.parse((await request(app.getHttpServer()).get('/api/calendar/feed').set('Cookie', cookie).expect(200)).body).feed;
  const createFeed = async (cookie: string) => CalendarFeedResponseSchema.parse((await request(app.getHttpServer()).post('/api/calendar/feed').set('Cookie', cookie).expect(200)).body).feed!;
  /** Đường dẫn tải (phần sau địa chỉ app) của link đầy đủ. */
  const pathOf = (url: string) => new URL(url).pathname;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.get(CalendarSyncService).idle();
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('chưa bật: feed null, tắt: 404; chưa đăng nhập không xem / tạo được link', async () => {
    const { cookie } = await createTestUser(app, TEST_EMAIL_PREFIX);
    expect(await feedOf(cookie)).toBeNull();
    await request(app.getHttpServer()).delete('/api/calendar/feed').set('Cookie', cookie).expect(404);
    await request(app.getHttpServer()).get('/api/calendar/feed').expect(401);
    await request(app.getHttpServer()).post('/api/calendar/feed').expect(401);
  });

  it('tải không cần đăng nhập: đúng sự kiện của mình (hạn chót, khung thời gian, Nhắc trước), ghi lần tải; người khác không có việc thì lịch rỗng', async () => {
    const { owner, member, addTask } = await teamOfTwo(app);
    const dueTask = await addTask({ title: 'Nộp báo cáo; tuần, tháng', followerId: owner.userId, doerIds: [member.userId] });
    await addTask({ title: 'Họp', followerId: owner.userId, doerIds: [member.userId], timeKind: 'span', due: '', start: '2099-12-24T08:00', end: '2099-12-24T09:00' });

    const feed = await createFeed(member.cookie);
    expect(feed).toEqual({ url: expect.stringMatching(/^https?:\/\/[^/]+\/api\/calendar\/feed\/[A-Za-z0-9_-]{43}\.ics$/), fetchedAt: null });

    const downloaded = await request(app.getHttpServer()).get(pathOf(feed.url)).expect(200);
    expect(downloaded.headers['content-type']).toMatch(/^text\/calendar/);
    const ics = downloaded.text;
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('X-WR-CALNAME:Công việc');
    expect(ics).toContain('SUMMARY:Hạn chót: Nộp báo cáo\\; tuần\\, tháng');
    expect(ics).toContain('DTSTART;TZID=Asia/Ho_Chi_Minh:20991231T170000');
    expect(ics).toContain('SUMMARY:Họp');
    expect(ics).toContain('DTSTART;TZID=Asia/Ho_Chi_Minh:20991224T080000');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics.match(/TRIGGER:-PT1440M/g)).toHaveLength(2);
    expect(ics).toContain(`UID:task-${dueTask.id}@`);
    expect((await feedOf(member.cookie))?.fetchedAt).toEqual(expect.any(String));

    // Người tạo việc không làm, không theo dõi việc nào khác: chỉ việc mình theo dõi
    const ownerFeed = await createFeed(owner.cookie);
    expect((await request(app.getHttpServer()).get(pathOf(ownerFeed.url)).expect(200)).text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    const stranger = await createTestUser(app, TEST_EMAIL_PREFIX);
    const strangerFeed = await createFeed(stranger.cookie);
    expect((await request(app.getHttpServer()).get(pathOf(strangerFeed.url)).expect(200)).text).not.toContain('BEGIN:VEVENT');
  });

  it('Tạo link mới: mã cũ 404, mã mới tải được; tắt link: 404; mã sai dạng: 404', async () => {
    const { cookie } = await createTestUser(app, TEST_EMAIL_PREFIX);
    const first = await createFeed(cookie);
    const second = await createFeed(cookie);
    expect(second.url).not.toBe(first.url);
    await request(app.getHttpServer()).get(pathOf(first.url)).expect(404);
    await request(app.getHttpServer()).get(pathOf(second.url)).expect(200);

    await request(app.getHttpServer()).delete('/api/calendar/feed').set('Cookie', cookie).expect(204);
    expect(await feedOf(cookie)).toBeNull();
    await request(app.getHttpServer()).get(pathOf(second.url)).expect(404);
    await request(app.getHttpServer()).get('/api/calendar/feed/khong-phai-ma.ics').expect(404);
  });
});
