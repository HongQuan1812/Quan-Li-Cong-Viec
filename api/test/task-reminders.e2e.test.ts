/* Test nhắc định kì (10d, docs 12 mục Nhắc định kì): Sắp tới hạn chót theo mức nhắc trước của từng người, Đã quá hạn, Hạn đăng kí sắp đóng;
   mỗi lúc nhắc một lần (kiểm lại, như restart, không nhắc trùng); đổi hạn thì nhắc lại; người đã báo xong, đã đăng kí không nhận;
   giờ yên lặng giữ tin quá hạn trừ khi chọn vẫn gửi ngay.
   Kiểm với giờ giả năm 2099 (việc thử hạn 31/12/2099). Chỗ gửi thay bằng bản ghi lại; nhóm, người dùng của test xóa khi xong. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { CreateTaskResponseSchema, TeamSchema, defaultNotifySettings, plainTextToRichText, teamTasksPath, type CreateTaskRequest, type NotifySettings, type PushMessage } from '@qlcv/shared';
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
  file: null,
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
   * Đổi cấu hình thông báo của một người.
   * @param person   người
   * @param changes  sửa cấu hình đang có
   */
  const changeSettings = async (person: Person, changes: (settings: NotifySettings) => void) => {
    const service = app.get(NotifyService);
    const settings = await service.findSettings(person.userId);
    changes(settings);
    await service.saveSettings(person.userId, settings);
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

  it('sắp tới hạn theo mức nhắc trước của từng người, mỗi lúc nhắc một lần; quá hạn một lần, người đã báo xong không nhận', async () => {
    const { owner, first, second, addTask } = await teamOfThree();
    await changeSettings(owner, (settings) => (settings.remind = [3 * 1440]));
    await changeSettings(first, (settings) => (settings.remind = [1440]));
    const task = await addTask();

    // Chưa tới lần nhắc nào
    await checkAt('2099-12-28T16:50');
    expect(sender.sent).toEqual([]);

    // 3 ngày trước: chủ nhóm; 1 ngày trước: hai người thực hiện; kiểm lại (như restart) không nhắc trùng
    await checkAt('2099-12-28T17:00');
    await checkAt('2099-12-30T17:00');
    await checkAt('2099-12-30T17:10');
    expect(titlesOf(owner, task.id)).toEqual(['Việc sắp tới hạn chót']);
    expect(titlesOf(first, task.id)).toEqual(['Việc sắp tới hạn chót']);
    expect(titlesOf(second, task.id)).toEqual(['Việc sắp tới hạn chót']);
    expect(sender.sent.find((sent) => sent.endpoint === first.endpoint)?.message.body).toBe('Việc thử nhắc hạn · hạn 31/12 17:00');

    // 1 giờ trước: chỉ người để mặc định (1 ngày trước, 1 giờ trước)
    await checkAt('2099-12-31T16:00');
    expect(titlesOf(second, task.id)).toEqual(['Việc sắp tới hạn chót', 'Việc sắp tới hạn chót']);
    expect(titlesOf(first, task.id)).toEqual(['Việc sắp tới hạn chót']);

    // Quá hạn: một lần; người đã báo xong phần việc không nhận
    await prisma.taskDoer.update({ where: { taskId_userId: { taskId: task.id, userId: first.userId } }, data: { finishedAt: new Date() } });
    await checkAt('2099-12-31T17:10');
    await checkAt('2099-12-31T17:20');
    expect(titlesOf(first, task.id)).toEqual(['Việc sắp tới hạn chót']);
    expect(titlesOf(second, task.id)).toEqual(['Việc sắp tới hạn chót', 'Việc sắp tới hạn chót', 'Việc đã quá hạn']);
    expect(titlesOf(owner, task.id)).toEqual(['Việc sắp tới hạn chót', 'Việc đã quá hạn']);
  });

  it('thêm việc khi đã qua lúc nhắc thì nhắc luôn; đổi hạn thì nhắc lại; việc hoàn thành không nhắc', async () => {
    const { second, addTask } = await teamOfThree();
    const task = await addTask();

    // Thêm lúc 10:00 ngày hạn: đã qua lúc nhắc 1 ngày trước → nhắc luôn; 16:00 nhắc lần 1 giờ trước
    await checkAt('2099-12-31T10:00');
    await checkAt('2099-12-31T16:00');
    expect(titlesOf(second, task.id)).toEqual(['Việc sắp tới hạn chót', 'Việc sắp tới hạn chót']);

    // Dời hạn: nhắc lại theo hạn mới
    await prisma.task.update({ where: { id: task.id }, data: { due: fromVietnamTime('2100-01-05T17:00') } });
    await checkAt('2100-01-04T17:00');
    expect(titlesOf(second, task.id)).toHaveLength(3);

    // Hoàn thành: không nhắc nữa
    await prisma.task.update({ where: { id: task.id }, data: { status: 'done', doneAt: new Date() } });
    await checkAt('2100-01-05T16:00');
    await checkAt('2100-01-06T08:00');
    expect(titlesOf(second, task.id)).toHaveLength(3);
  });

  it('hạn đăng kí sắp đóng: thành viên chưa đăng kí, theo Nhắc trước của từng người', async () => {
    const { owner, first, second, addTask } = await teamOfThree();
    await changeSettings(owner, (settings) => (settings.remind = [120]));
    const task = await addTask({ assignMode: 'signup', followerId: '', doerIds: [], need: 1, closeAt: '2099-12-30T17:00' });
    await prisma.taskRegistration.create({ data: { taskId: task.id, userId: first.userId, at: new Date() } });

    // 1 ngày trước: người để mặc định; 2 giờ trước: chủ nhóm; 1 giờ trước: lần hai của người để mặc định
    await checkAt('2099-12-29T16:50');
    expect(titlesOf(second, task.id)).toEqual([]);
    await checkAt('2099-12-29T17:00');
    await checkAt('2099-12-29T17:10');
    expect(titlesOf(second, task.id)).toEqual(['Sắp đóng đăng kí']);
    expect(titlesOf(owner, task.id)).toEqual([]);
    await checkAt('2099-12-30T15:00');
    await checkAt('2099-12-30T16:00');
    expect(titlesOf(owner, task.id)).toEqual(['Sắp đóng đăng kí']);
    expect(titlesOf(second, task.id)).toEqual(['Sắp đóng đăng kí', 'Sắp đóng đăng kí']);
    expect(titlesOf(first, task.id)).toEqual([]);
    expect(sender.sent.find((sent) => sent.endpoint === second.endpoint)?.message.body).toBe('Việc thử nhắc hạn · đóng 30/12 17:00');

    // Đã đóng đăng kí, chưa chốt người: không nhắc hạn chót của việc đang mở đăng kí
    await checkAt('2099-12-31T18:00');
    expect(titlesOf(second, task.id)).toEqual(['Sắp đóng đăng kí', 'Sắp đóng đăng kí']);
  });

  it('giờ yên lặng giữ tin quá hạn, trừ khi chọn vẫn gửi ngay; tắt loại tin thì không nhận', async () => {
    const { owner, first, second, addTask } = await teamOfThree();
    const quietAllDay = { on: true, from: '00:00', to: '23:59', weekend: true };
    await changeSettings(owner, (settings) => (settings.quiet = { ...quietAllDay, overdue: false }));
    await changeSettings(first, (settings) => (settings.quiet = { ...quietAllDay, overdue: true }));
    await changeSettings(second, (settings) => (settings.types.overdue.push = false));
    const task = await addTask({ due: '2099-12-31T23:30' });

    // Qua hạn lúc đêm: người chọn vẫn gửi ngay nhận ngay, người không chọn chờ hết giờ yên lặng, người tắt loại tin không nhận
    await checkAt('2099-12-31T23:40');
    expect(titlesOf(first, task.id)).toEqual(['Việc đã quá hạn']);
    expect(titlesOf(owner, task.id)).toEqual([]);
    expect(titlesOf(second, task.id)).toEqual([]);
  });
});
