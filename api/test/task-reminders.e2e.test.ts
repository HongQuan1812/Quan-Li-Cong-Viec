/* Test nhắc định kì (10d, docs 12 mục Nhắc định kì): Sắp tới hạn chót, Đã quá hạn, Hạn đăng kí sắp đóng;
   chỉ từ 07:00; mỗi hạn nhắc một lần (kiểm lại, như restart, không nhắc trùng); đổi hạn thì nhắc lại; người đã báo xong, đã đăng kí không nhận.
   Kiểm với giờ giả năm 2099 (việc thử hạn 31/12/2099). Chỗ gửi thay bằng bản ghi lại; nhóm, người dùng của test xóa khi xong. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { CreateTaskResponseSchema, TeamSchema, defaultNotifySettings, plainTextToRichText, teamTasksPath, type CreateTaskRequest, type PushMessage } from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { fromVietnamTime } from '../src/common/vietnam-time';
import { NotificationsService } from '../src/notify/notifications.service';
import { NotifyService } from '../src/notify/notify.service';
import { PushSender } from '../src/notify/push-sender';
import { TaskReminders } from '../src/notify/task-reminders';
import { createTestApp } from './create-test-app';
import { RecordingPushSender } from './recording-push-sender';
import { createTestUser, deleteTestUsers } from './test-users';

/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-nhac-dinh-ki-';

/** Hạn chót của việc thử. */
const DUE = '2099-12-31T17:00';

/** Form Thêm việc: giao cho người, hạn chót DUE. */
const filledTask = (changes: Partial<CreateTaskRequest> = {}): CreateTaskRequest => ({
  title: 'Việc thử nhắc hạn',
  content: plainTextToRichText('Nội dung thử'),
  workGroup: null,
  assignMode: 'assign',
  followerId: '',
  doerIds: [],
  need: null,
  closeAt: '',
  timeKind: 'due',
  due: DUE,
  start: '',
  end: '',
  allDay: false,
  repeat: null,
  split: 'one',
  sourceIds: [],
  groupId: null,
  ...changes,
});

/** Một người thử: cookie, id, địa chỉ nhận của thiết bị. */
interface Person {
  cookie: string;
  userId: string;
  endpoint: string;
}

describe('task reminders', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let notifications: NotificationsService;
  let reminders: TaskReminders;
  const sender = new RecordingPushSender();

  const call = (cookie: string, method: 'get' | 'post', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Người thử có một thiết bị nhận thông báo, cấu hình mặc định nhưng tắt giờ yên lặng, gom tin.
   * @returns  người
   */
  const newPerson = async (): Promise<Person> => {
    const { cookie, userId } = await createTestUser(app, TEST_EMAIL_PREFIX);
    const endpoint = `https://push.test.invalid/nhac-${userId}`;
    await prisma.pushSubscription.create({ data: { userId, endpoint, p256dh: 'BKeyOfDevice_-', auth: 'AuthSecret==' } });
    const settings = defaultNotifySettings();
    settings.quiet.on = false;
    settings.batch = false;
    await app.get(NotifyService).saveSettings(userId, settings);
    return { cookie, userId, endpoint };
  };

  /**
   * Kiểm nhắc một lần lúc giờ giả, chờ ghi, gửi xong.
   * @param vietnamTime  giờ Việt Nam 'YYYY-MM-DDTHH:mm'
   */
  const checkAt = async (vietnamTime: string) => {
    reminders.check(fromVietnamTime(vietnamTime));
    await notifications.idle();
  };

  /**
   * Tiêu đề các thông báo một người đã nhận về một việc.
   * @param person  người
   * @param taskId  việc
   * @returns       tiêu đề, cũ trước
   */
  const titlesOf = (person: Person, taskId: number): string[] =>
    sender.sent.filter((sent) => sent.endpoint === person.endpoint && sent.message.url === `/viec/${taskId}`).map((sent) => (sent.message as PushMessage).title);

  /**
   * Nhóm mới (không duyệt vào / ra): chủ nhóm theo dõi, hai thành viên thực hiện.
   * @returns  nhóm, ba người, hàm thêm việc (bỏ qua tin Được giao việc)
   */
  const teamOfThree = async () => {
    const owner = await newPerson();
    const first = await newPerson();
    const second = await newPerson();
    const team = TeamSchema.parse(
      (
        await call(owner.cookie, 'post', '/teams')
          .send({ name: 'Nhóm thử nhắc hạn', tag: `N${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false })
          .expect(201)
      ).body,
    );
    await call(first.cookie, 'post', `/teams/${team.id}/join`).expect(200);
    await call(second.cookie, 'post', `/teams/${team.id}/join`).expect(200);
    // Thêm việc rồi quên tin Được giao việc, chỉ xét tin nhắc
    const addTask = async (changes: Partial<CreateTaskRequest> = {}) => {
      const task = CreateTaskResponseSchema.parse(
        (await call(owner.cookie, 'post', teamTasksPath(team.id)).send(filledTask({ followerId: owner.userId, doerIds: [first.userId, second.userId], ...changes })).expect(201)).body,
      ).tasks[0]!;
      await notifications.idle();
      sender.sent = [];
      return task;
    };
    return { team, owner, first, second, addTask };
  };

  beforeAll(async () => {
    app = await createTestApp([], (builder) => builder.overrideProvider(PushSender).useValue(sender));
    prisma = app.get(PrismaService);
    notifications = app.get(NotificationsService);
    reminders = app.get(TaskReminders);
  });

  beforeEach(async () => {
    await notifications.idle();
    sender.sent = [];
  });

  afterAll(async () => {
    await notifications.idle();
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('sắp tới hạn từ 07:00 ngày trước hạn, quá hạn khi qua hạn: người thực hiện, người theo dõi; mỗi hạn một lần', async () => {
    const { owner, first, second, addTask } = await teamOfThree();
    const task = await addTask();

    // Chưa tới lúc nhắc
    await checkAt('2099-12-30T06:50');
    expect(titlesOf(first, task.id)).toEqual([]);

    // 07:00 ngày trước hạn: Sắp tới hạn chót cho cả ba; kiểm lại (như restart) không nhắc trùng
    await checkAt('2099-12-30T07:00');
    await checkAt('2099-12-30T07:10');
    for (const person of [owner, first, second]) expect(titlesOf(person, task.id)).toEqual(['Việc sắp tới hạn chót']);
    expect(sender.sent.find((sent) => sent.endpoint === first.endpoint)?.message.body).toBe('Việc thử nhắc hạn · hạn 31/12 17:00');

    // Người đã báo xong phần việc không nhận tin quá hạn
    await prisma.taskDoer.update({ where: { taskId_userId: { taskId: task.id, userId: first.userId } }, data: { finishedAt: new Date() } });
    await checkAt('2099-12-31T17:10');
    await checkAt('2099-12-31T17:20');
    expect(titlesOf(first, task.id)).toEqual(['Việc sắp tới hạn chót']);
    expect(titlesOf(second, task.id)).toEqual(['Việc sắp tới hạn chót', 'Việc đã quá hạn']);
    expect(titlesOf(owner, task.id)).toEqual(['Việc sắp tới hạn chót', 'Việc đã quá hạn']);
  });

  it('qua hạn lúc đêm thì 07:00 mới nhắc; đổi hạn thì nhắc lại theo hạn mới; việc hoàn thành không nhắc', async () => {
    const { second, addTask } = await teamOfThree();
    const task = await addTask({ due: '2099-12-31T23:30' });

    await checkAt('2100-01-01T03:00');
    expect(titlesOf(second, task.id)).toEqual([]);
    await checkAt('2100-01-01T07:00');
    expect(titlesOf(second, task.id)).toEqual(['Việc đã quá hạn']);

    // Dời hạn: tới gần hạn mới thì nhắc lại
    await prisma.task.update({ where: { id: task.id }, data: { due: fromVietnamTime('2100-01-05T17:00') } });
    await checkAt('2100-01-04T08:00');
    expect(titlesOf(second, task.id)).toEqual(['Việc đã quá hạn', 'Việc sắp tới hạn chót']);

    // Hoàn thành: không nhắc nữa
    await prisma.task.update({ where: { id: task.id }, data: { status: 'done', doneAt: new Date() } });
    await checkAt('2100-01-06T08:00');
    expect(titlesOf(second, task.id)).toEqual(['Việc đã quá hạn', 'Việc sắp tới hạn chót']);
  });

  it('hạn đăng kí sắp đóng: thành viên chưa đăng kí, từ 07:00 ngày trước hạn đăng kí, một lần', async () => {
    const { owner, first, second, addTask } = await teamOfThree();
    const task = await addTask({ assignMode: 'signup', followerId: '', doerIds: [], need: 1, closeAt: '2099-12-30T17:00' });
    await prisma.taskRegistration.create({ data: { taskId: task.id, userId: first.userId, at: new Date() } });

    await checkAt('2099-12-29T06:00');
    expect(titlesOf(second, task.id)).toEqual([]);
    await checkAt('2099-12-29T07:00');
    await checkAt('2099-12-30T09:00');
    expect(titlesOf(second, task.id)).toEqual(['Sắp đóng đăng kí']);
    expect(titlesOf(owner, task.id)).toEqual(['Sắp đóng đăng kí']);
    expect(titlesOf(first, task.id)).toEqual([]);
    expect(sender.sent.find((sent) => sent.endpoint === second.endpoint)?.message.body).toBe('Việc thử nhắc hạn · đóng 30/12 17:00');

    // Đã đóng đăng kí, chưa chốt người: không nhắc hạn chót của việc đang mở đăng kí
    await checkAt('2099-12-31T18:00');
    expect(titlesOf(second, task.id)).toEqual(['Sắp đóng đăng kí']);
  });

  it('tắt loại tin thì không nhận; tin quá hạn vẫn gửi trong giờ yên lặng, sắp tới hạn thì chờ', async () => {
    const { first, second, addTask } = await teamOfThree();
    const task = await addTask();
    const quietAllDay = defaultNotifySettings();
    quietAllDay.batch = false;
    quietAllDay.quiet = { on: true, from: '00:00', to: '23:59', weekend: true };
    await app.get(NotifyService).saveSettings(first.userId, quietAllDay);
    const dueSoonOff = defaultNotifySettings();
    dueSoonOff.quiet.on = false;
    dueSoonOff.batch = false;
    dueSoonOff.types.dueSoon.push = false;
    await app.get(NotifyService).saveSettings(second.userId, dueSoonOff);

    await checkAt('2099-12-30T08:00');
    expect(titlesOf(first, task.id)).toEqual([]);
    expect(titlesOf(second, task.id)).toEqual([]);

    // Quá hạn: người đang yên lặng vẫn nhận ngay (tin sắp tới hạn vẫn chờ hết giờ yên lặng)
    await checkAt('2099-12-31T18:00');
    expect(sender.sent.filter((sent) => sent.endpoint === first.endpoint).map((sent) => sent.message.title)).toEqual(['Việc đã quá hạn']);
    expect(titlesOf(second, task.id)).toEqual(['Việc đã quá hạn']);
  });
});
