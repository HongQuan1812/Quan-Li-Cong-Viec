/* Nhắc định kì (docs 12, mục Nhắc định kì): backend tự kiểm mỗi 10 phút như thư nhắc hạn của Cổng, chỉ nhắc từ 07:00 (giờ Việt Nam).
   - Sắp tới hạn chót, Đã quá hạn: việc Đã giao / Đang làm → người thực hiện chưa báo xong, người theo dõi.
   - Hạn đăng kí sắp đóng: việc đang mở đăng kí → thành viên nhóm chưa đăng kí.
   Mỗi việc, mỗi loại nhắc một lần cho mỗi hạn: hạn đã nhắc ghi ở Task.<loại>RemindedFor, nên restart không nhắc trùng;
   đổi hạn thì khác giá trị đã ghi, nhắc lại theo hạn mới. Tin đi qua NotificationsService (kiểm còn thấy việc, giờ yên lặng, gom tin). */
import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { DAY_MS, taskReminderOf, type TaskReminderKind } from '@qlcv/shared';
import { PrismaService } from '../common/prisma.service';
import { fromVietnamTime, toVietnamTime } from '../common/vietnam-time';
import { NotificationsService, type Notice } from './notifications.service';
import { notifyTaskOfRow } from './task-notices';

/** Kiểm nhắc định kì mỗi 10 phút. */
const REMINDER_CHECK_MS = 10 * 60_000;

/** Chỉ xét việc có hạn trong 2 ngày tới (nhắc sớm nhất từ 07:00 ngày trước hạn) hoặc đã qua hạn. */
const REMIND_AHEAD_MS = 2 * DAY_MS;

/** Cột ghi hạn đã nhắc của từng loại nhắc. */
const REMINDED_COLUMN = {
  dueSoon: 'dueSoonRemindedFor',
  overdue: 'overdueRemindedFor',
  signupClose: 'signupCloseRemindedFor',
} as const satisfies Record<TaskReminderKind, string>;

@Injectable()
export class TaskReminders implements OnModuleInit, OnModuleDestroy {
  /** Bộ hẹn giờ kiểm nhắc. */
  private checkTimer: NodeJS.Timeout | null = null;

  /**
   * @param prisma         đọc việc, người nhận; ghi hạn đã nhắc
   * @param notifications  ghi, gửi tin
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Bật backend: kiểm mỗi 10 phút. */
  onModuleInit(): void {
    this.checkTimer = setInterval(() => this.check(), REMINDER_CHECK_MS);
  }

  /** Tắt backend: dừng kiểm. */
  onModuleDestroy(): void {
    if (this.checkTimer) clearInterval(this.checkTimer);
  }

  /**
   * Một lần kiểm: các việc tới lúc nhắc mà chưa nhắc cho hạn hiện tại thì ghi tin cho người nhận, ghi hạn đã nhắc.
   * Chạy trong hàng đợi của NotificationsService (không chạy chồng lên nhau); lỗi chỉ ghi log.
   * @param now  bây giờ (test truyền vào để thử giờ khác)
   */
  check(now: Date = new Date()): void {
    this.notifications.notify('nhắc định kì', () => this.remindersDue(now), now);
  }

  /**
   * Dựng các tin nhắc tới lúc gửi và ghi hạn đã nhắc.
   * @param now  bây giờ
   * @returns    các tin
   */
  private async remindersDue(now: Date): Promise<Notice[]> {
    // Việc có thể cần nhắc: đang làm có hạn chót sắp tới / đã qua, đang mở đăng kí sắp đóng
    const horizon = new Date(now.getTime() + REMIND_AHEAD_MS);
    const tasks = await this.prisma.task.findMany({
      where: {
        OR: [
          { status: { in: ['assigned', 'doing'] }, due: { not: null, lte: horizon } },
          { status: 'signup', closeAt: { gt: now, lte: horizon } },
        ],
      },
      select: {
        id: true,
        teamId: true,
        title: true,
        status: true,
        due: true,
        allDay: true,
        closeAt: true,
        followerId: true,
        dueSoonRemindedFor: true,
        overdueRemindedFor: true,
        signupCloseRemindedFor: true,
        doers: { select: { userId: true, finishedAt: true } },
        registrations: { select: { userId: true } },
      },
      orderBy: { id: 'asc' },
    });

    const nowText = toVietnamTime(now);
    const notices: Notice[] = [];
    for (const task of tasks) {
      // Tới lúc nhắc loại nào, hạn đó nhắc chưa
      const reminder = taskReminderOf(
        { status: task.status, due: task.due ? toVietnamTime(task.due) : null, closeAt: task.closeAt ? toVietnamTime(task.closeAt) : null },
        nowText,
      );
      if (!reminder) continue;
      const remindedFor = task[REMINDED_COLUMN[reminder.kind]];
      if (remindedFor && toVietnamTime(remindedFor) === reminder.at) continue;

      // Người nhận, tin
      const notifyTask = notifyTaskOfRow(task);
      const about = { taskId: task.id };
      if (reminder.kind === 'signupClose') {
        const registered = task.registrations.map((registration) => registration.userId);
        const members = await this.prisma.member.findMany({ where: { teamId: task.teamId, userId: { notIn: registered } }, select: { userId: true } });
        notices.push(...members.map((member): Notice => ({ userId: member.userId, event: { type: 'signupClose', task: notifyTask, closeAt: reminder.at }, about })));
      } else {
        const type = reminder.kind;
        const working = task.doers.filter((doer) => doer.finishedAt === null).map((doer) => doer.userId);
        const people = new Set([...working, ...(task.followerId ? [task.followerId] : [])]);
        notices.push(...[...people].map((userId): Notice => ({ userId, event: { type, task: notifyTask }, about })));
      }

      // Ghi hạn đã nhắc (kể cả khi không có ai nhận)
      await this.prisma.task.update({ where: { id: task.id }, data: { [REMINDED_COLUMN[reminder.kind]]: fromVietnamTime(reminder.at) } });
    }
    return notices;
  }
}
