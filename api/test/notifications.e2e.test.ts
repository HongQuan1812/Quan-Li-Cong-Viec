/* Test gửi tin theo sự việc (10c, docs 12 mục Gửi tin): Được giao việc, Có việc chờ bạn duyệt, báo xong, đổi người, người rời nhóm, tin mới,
   lời mời và yêu cầu nhóm (mời, xin vào / rời, duyệt / từ chối, yêu cầu đã xử lí thì bỏ tin đang chờ);
   không báo chính người làm; chỉ gửi người thấy được; tắt loại tin thì không gửi; giờ yên lặng chờ rồi gộp; gom tin 10 phút.
   Chỗ gửi thay bằng bản ghi lại. Nhóm, người dùng của test xóa khi xong (tin chờ gửi, thiết bị xóa theo).
   Mỗi người thử tắt giờ yên lặng, gom tin (trừ test về hai mục này) để kết quả không phụ thuộc giờ chạy test. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  CreateTaskResponseSchema,
  POST_FORM_PARTS,
  TeamSchema,
  acceptTaskPath,
  defaultNotifySettings,
  finishTaskPath,
  membershipPath,
  plainTextToRichText,
  taskPeoplePath,
  teamTasksPath,
  toVietnamTime,
  type CreateTaskRequest,
  type NotifySettings,
  type PushMessage,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { NotificationsService } from '../src/notify/notifications.service';
import { NotifyService } from '../src/notify/notify.service';
import { PushSender } from '../src/notify/push-sender';
import { createTestApp } from './create-test-app';
import { RecordingPushSender } from './recording-push-sender';
import { sendForm } from './send-form';
import { createTestUser, deleteTestUsers } from './test-users';

/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-thong-bao-';

/** Form Thêm việc: giao cho người, hạn chót cuối năm 2099. */
const filledTask = (changes: Partial<CreateTaskRequest> = {}): CreateTaskRequest => ({
  title: 'Việc thử thông báo',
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

/** Một người thử: cookie, id, địa chỉ nhận của thiết bị. */
interface Person {
  cookie: string;
  userId: string;
  endpoint: string;
}

describe('notifications', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let notifications: NotificationsService;
  const sender = new RecordingPushSender();

  const call = (cookie: string, method: 'get' | 'post' | 'put' | 'delete', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Đổi cấu hình thông báo của một người (từ mặc định, tắt giờ yên lặng, gom tin).
   * @param person   người
   * @param changes  sửa cấu hình
   */
  const setSettings = async (person: Person, changes: (settings: NotifySettings) => void = () => {}) => {
    const settings = defaultNotifySettings();
    settings.quiet.on = false;
    settings.batch = false;
    changes(settings);
    await app.get(NotifyService).saveSettings(person.userId, settings);
  };

  /**
   * Người thử có một thiết bị nhận thông báo, cấu hình mặc định nhưng tắt giờ yên lặng, gom tin.
   * @returns  người
   */
  const newPerson = async (): Promise<Person> => {
    const { cookie, userId } = await createTestUser(app, TEST_EMAIL_PREFIX);
    const endpoint = `https://push.test.invalid/thong-bao-${userId}`;
    await prisma.pushSubscription.create({ data: { userId, endpoint, p256dh: 'BKeyOfDevice_-', auth: 'AuthSecret==' } });
    const person = { cookie, userId, endpoint };
    await setSettings(person);
    return person;
  };

  /**
   * Các thông báo một người đã nhận (sau khi các tin đang ghi, gửi xong).
   * @param person  người
   * @returns       thông báo, cũ trước
   */
  const received = async (person: Person): Promise<PushMessage[]> => {
    await notifications.idle();
    return sender.sent.filter((sent) => sent.endpoint === person.endpoint).map((sent) => sent.message);
  };

  /** Quên các thông báo đã gửi (sau khi các tin đang ghi, gửi xong). */
  const clearSent = async () => {
    await notifications.idle();
    sender.sent = [];
  };

  /**
   * Nhóm mới (không duyệt vào / ra): chủ nhóm đủ quyền, hai thành viên (vai trò Thành viên: chỉ Thêm việc).
   * @returns  nhóm, ba người, hàm giao một việc (chủ nhóm theo dõi, hai thành viên thực hiện)
   */
  const teamOfThree = async () => {
    const owner = await newPerson();
    const first = await newPerson();
    const second = await newPerson();
    const team = TeamSchema.parse(
      (
        await call(owner.cookie, 'post', '/teams')
          .send({ name: 'Nhóm thử thông báo', tag: `B${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false })
          .expect(201)
      ).body,
    );
    await call(first.cookie, 'post', `/teams/${team.id}/join`).expect(200);
    await call(second.cookie, 'post', `/teams/${team.id}/join`).expect(200);
    const giveTask = async (changes: Partial<CreateTaskRequest> = {}) =>
      CreateTaskResponseSchema.parse(
        (await call(owner.cookie, 'post', teamTasksPath(team.id)).send(filledTask({ followerId: owner.userId, doerIds: [first.userId, second.userId], ...changes })).expect(201)).body,
      ).tasks[0]!;
    return { team, owner, first, second, giveTask };
  };

  /**
   * Giờ yên lặng bao quanh bây giờ (một giờ trước tới một giờ sau), không tính cuối tuần.
   * @param settings  cấu hình để sửa
   */
  const quietAroundNow = (settings: NotifySettings) => {
    const clock = (offsetHours: number) => toVietnamTime(new Date(Date.now() + offsetHours * 3_600_000)).slice(11, 16);
    settings.quiet = { on: true, from: clock(-1), to: clock(1), weekend: false, overdue: false };
  };

  /** Bây giờ cộng thêm số phút. */
  const minutesLater = (minutes: number) => new Date(Date.now() + minutes * 60_000);

  beforeAll(async () => {
    app = await createTestApp([], (builder) => builder.overrideProvider(PushSender).useValue(sender));
    prisma = app.get(PrismaService);
    notifications = app.get(NotificationsService);
  });

  beforeEach(() => {
    sender.sent = [];
    sender.outcome = 'sent';
  });

  afterAll(async () => {
    await notifications.idle();
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  /**
   * Nhóm công khai duyệt khi vào, khi ra; chỉ chủ nhóm duyệt được.
   * @returns  nhóm, chủ nhóm, hàm lấy id việc chờ của một người ở nhóm
   */
  const reviewedTeam = async () => {
    const owner = await newPerson();
    const team = TeamSchema.parse(
      (
        await call(owner.cookie, 'post', '/teams')
          .send({ name: 'Nhóm thử duyệt', tag: `D${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: true, approveOut: true })
          .expect(201)
      ).body,
    );
    const requestIdOf = async (person: Person) => (await prisma.membershipRequest.findUniqueOrThrow({ where: { teamId_userId: { teamId: team.id, userId: person.userId } } })).id;
    return { team, owner, requestIdOf };
  };

  it('mời vào nhóm: người được mời nhận "Bạn được mời vào nhóm", bấm mở Nhóm của tôi; người mời không nhận', async () => {
    const { team, owner } = await reviewedTeam();
    const invitee = await newPerson();
    const { email } = await prisma.user.findUniqueOrThrow({ where: { id: invitee.userId } });
    await call(owner.cookie, 'post', membershipPath('invites', { teamId: team.id })).send({ email }).expect(201);
    expect(await received(invitee)).toEqual([{ title: 'Bạn được mời vào nhóm', body: 'Nhóm thử duyệt · Người Thử Nghiệm mời', url: '/nhom', tag: `qlcv-team-${team.id}-invited` }]);
    expect(await received(owner)).toEqual([]);
  });

  it('xin vào: người duyệt nhận "Có người xin vào nhóm" (mở thẻ Thành viên); duyệt thì người xin nhận "Bạn đã vào nhóm", từ chối thì "bị từ chối"', async () => {
    const { team, owner, requestIdOf } = await reviewedTeam();
    const approved = await newPerson();
    const rejected = await newPerson();
    await call(approved.cookie, 'post', membershipPath('join', { teamId: team.id })).expect(200);
    await call(rejected.cookie, 'post', membershipPath('join', { teamId: team.id })).expect(200);
    expect(await received(owner)).toMatchObject([
      { title: 'Có người xin vào nhóm', body: 'Nhóm thử duyệt · Người Thử Nghiệm xin vào', url: `/nhom/${team.id}/thanh-vien` },
      { title: 'Có người xin vào nhóm' },
    ]);

    await call(owner.cookie, 'post', membershipPath('approve', { teamId: team.id, requestId: await requestIdOf(approved) })).expect(204);
    await call(owner.cookie, 'delete', membershipPath('request', { teamId: team.id, requestId: await requestIdOf(rejected) })).expect(204);
    expect(await received(approved)).toEqual([{ title: 'Bạn đã vào nhóm', body: 'Nhóm thử duyệt · Người Thử Nghiệm duyệt', url: `/nhom/${team.id}`, tag: `qlcv-team-${team.id}-approved` }]);
    expect(await received(rejected)).toMatchObject([{ title: 'Yêu cầu vào nhóm bị từ chối', body: 'Nhóm thử duyệt · Người Thử Nghiệm từ chối', url: '/nhom' }]);
  });

  it('xin rời: người duyệt nhận "Có người xin rời nhóm"', async () => {
    const { team, owner, requestIdOf } = await reviewedTeam();
    const member = await newPerson();
    await call(member.cookie, 'post', membershipPath('join', { teamId: team.id })).expect(200);
    await call(owner.cookie, 'post', membershipPath('approve', { teamId: team.id, requestId: await requestIdOf(member) })).expect(204);
    await clearSent();

    await call(member.cookie, 'post', membershipPath('leave', { teamId: team.id })).expect(200);
    expect(await received(owner)).toMatchObject([{ title: 'Có người xin rời nhóm', body: 'Nhóm thử duyệt · Người Thử Nghiệm xin rời', url: `/nhom/${team.id}/thanh-vien` }]);
    expect(await received(member)).toEqual([]);
  });

  it('yêu cầu đã xử lí trong giờ yên lặng: tin đang chờ bị bỏ, hết giờ không gửi', async () => {
    const { team, owner } = await reviewedTeam();
    await setSettings(owner, quietAroundNow);
    const asker = await newPerson();
    await call(asker.cookie, 'post', membershipPath('join', { teamId: team.id })).expect(200);
    await notifications.idle();
    expect(await prisma.notification.count({ where: { userId: owner.userId, status: 'pending' } })).toBe(1);

    await call(asker.cookie, 'delete', membershipPath('myRequest', { teamId: team.id })).expect(204);
    await notifications.flush(minutesLater(180));
    expect(await received(owner)).toEqual([]);
    expect(await prisma.notification.count({ where: { userId: owner.userId } })).toBe(0);
  });

  it('giao việc: người thực hiện nhận "Bạn được giao việc mới", bấm mở trang việc; người giao không nhận', async () => {
    const { owner, first, second, giveTask } = await teamOfThree();
    const task = await giveTask();
    const expected = { title: 'Bạn được giao việc mới', body: 'Việc thử thông báo · hạn 31/12 17:00', url: `/viec/${task.id}`, tag: `qlcv-task-${task.id}` };
    expect(await received(first)).toEqual([expected]);
    expect(await received(second)).toEqual([expected]);
    expect(await received(owner)).toEqual([]);
  });

  it('thành viên thêm việc: người duyệt được nhận "Có việc chờ bạn duyệt"; người không duyệt được không nhận', async () => {
    const { team, owner, first, second } = await teamOfThree();
    await call(first.cookie, 'post', teamTasksPath(team.id)).send(filledTask({ title: 'Đề xuất' })).expect(201);
    expect(await received(owner)).toMatchObject([{ title: 'Có việc chờ bạn duyệt', body: 'Đề xuất · Người Thử Nghiệm thêm' }]);
    expect(await received(second)).toEqual([]);
    expect(await received(first)).toEqual([]);
  });

  it('báo xong: người theo dõi nhận; người cuối báo xong thì "chờ bạn xác nhận hoàn thành"', async () => {
    const { owner, first, second, giveTask } = await teamOfThree();
    const task = await giveTask();
    await call(first.cookie, 'post', acceptTaskPath(task.id)).send({ role: 'do' }).expect(200);
    await call(second.cookie, 'post', acceptTaskPath(task.id)).send({ role: 'do' }).expect(200);
    await call(first.cookie, 'post', finishTaskPath(task.id)).expect(200);
    await call(second.cookie, 'post', finishTaskPath(task.id)).expect(200);
    expect((await received(owner)).map((message) => [message.title, message.body])).toEqual([
      ['Người Thử Nghiệm báo xong phần việc', 'Việc thử thông báo'],
      ['Người Thử Nghiệm báo xong phần việc', 'Việc thử thông báo · chờ bạn xác nhận hoàn thành'],
    ]);
  });

  it('đổi người: người bị bỏ nhận "Bạn không còn làm việc này", người mới nhận "Được giao việc", người còn giữ không nhận thêm', async () => {
    const { team, owner, first, second, giveTask } = await teamOfThree();
    const third = await newPerson();
    await call(third.cookie, 'post', `/teams/${team.id}/join`).expect(200);
    const task = await giveTask();
    await clearSent();

    await call(owner.cookie, 'put', taskPeoplePath(task.id)).send({ followerId: owner.userId, doerIds: [first.userId, third.userId] }).expect(200);
    expect(await received(second)).toMatchObject([{ title: 'Bạn không còn làm việc này', body: 'Việc thử thông báo · Người Thử Nghiệm đổi người' }]);
    expect(await received(third)).toMatchObject([{ title: 'Bạn được giao việc mới' }]);
    expect(await received(first)).toEqual([]);
  });

  it('người rời nhóm: người duyệt nhận "Có việc cần giao lại", người còn lại nhận "Việc về Chờ duyệt để giao lại"', async () => {
    const { team, owner, first, second, giveTask } = await teamOfThree();
    await giveTask();
    await clearSent();

    await call(second.cookie, 'post', membershipPath('leave', { teamId: team.id })).expect(200);
    expect(await received(owner)).toMatchObject([{ title: 'Có việc cần giao lại', body: 'Việc thử thông báo · Người Thử Nghiệm rời nhóm' }]);
    expect(await received(first)).toMatchObject([{ title: 'Việc về Chờ duyệt để giao lại' }]);
    expect(await received(second)).toEqual([]);
  });

  it('tin mới: thành viên nhóm nhận (bật loại tin), người đăng không nhận; tin Cá nhân không ai nhận', async () => {
    const { team, owner, first, second } = await teamOfThree();
    await setSettings(second, (settings) => (settings.types.news.push = false));
    const post = (teamId: string | null) => sendForm(call(owner.cookie, 'post', '/posts'), POST_FORM_PARTS.post, { teamId, text: 'Họp lúc 9 giờ', sharedTeamIds: [] }, []).expect(201);

    await post(team.id);
    expect(await received(first)).toMatchObject([{ title: 'Tin mới ở Nhóm thử thông báo', body: 'Người Thử Nghiệm: Họp lúc 9 giờ', url: '/tin-cua-toi' }]);
    // Người tắt Tin mới trong nhóm trên thiết bị thì không nhận
    expect(await received(second)).toEqual([]);
    expect(await received(owner)).toEqual([]);

    await clearSent();
    await post(null);
    expect(await received(first)).toEqual([]);
  });

  it('tắt loại tin trên thiết bị: không ghi, không gửi', async () => {
    const { first, giveTask } = await teamOfThree();
    await setSettings(first, (settings) => (settings.types.assigned.push = false));
    await giveTask();
    expect(await received(first)).toEqual([]);
    expect(await prisma.notification.count({ where: { userId: first.userId } })).toBe(0);
  });

  it('giờ yên lặng: tin chờ, hết giờ thì gộp một thông báo; không còn thấy việc thì bỏ', async () => {
    const { team, first, second, giveTask } = await teamOfThree();
    await setSettings(first, quietAroundNow);
    await setSettings(second, quietAroundNow);
    await giveTask({ title: 'Việc A', doerIds: [first.userId] });
    await giveTask({ title: 'Việc B', doerIds: [first.userId] });
    const third = await giveTask({ title: 'Việc C', doerIds: [second.userId] });
    expect(await received(first)).toEqual([]);
    expect(await prisma.notification.count({ where: { userId: first.userId, status: 'pending' } })).toBe(2);

    // Người thứ hai rời nhóm trong giờ yên lặng: không còn thấy việc, tin bị bỏ
    await call(second.cookie, 'post', membershipPath('leave', { teamId: team.id })).expect(200);
    await notifications.flush(minutesLater(180));
    expect(await received(first)).toEqual([{ title: '2 việc mới được giao cho bạn', body: 'Việc A · Việc B', url: '/viec-cua-toi', tag: 'qlcv-batch' }]);
    expect(await received(second)).toEqual([]);
    expect(await prisma.notification.findMany({ where: { userId: second.userId, taskId: third.id }, select: { status: true } })).toEqual([{ status: 'dropped' }]);
  });

  it('gom tin: tin đầu gửi ngay, tin tới trong 10 phút chờ rồi gửi chung', async () => {
    const { first, giveTask } = await teamOfThree();
    await setSettings(first, (settings) => (settings.batch = true));
    await giveTask({ title: 'Việc 1' });
    await giveTask({ title: 'Việc 2' });
    await giveTask({ title: 'Việc 3' });
    expect((await received(first)).map((message) => message.body)).toEqual(['Việc 1 · hạn 31/12 17:00']);

    await notifications.flush(minutesLater(5));
    expect(await received(first)).toHaveLength(1);
    await notifications.flush(minutesLater(11));
    expect((await received(first))[1]).toMatchObject({ title: '2 việc mới được giao cho bạn', body: 'Việc 2 · Việc 3' });
  });
});
