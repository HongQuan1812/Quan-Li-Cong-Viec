/* Nhắc định kì (docs 12, mục Nhắc định kì): backend tự kiểm mỗi 10 phút như thư nhắc hạn của Cổng.
   - Sắp tới hạn chót: việc Đã giao / Đang làm → người thực hiện chưa báo xong, người theo dõi; mỗi người theo mức Nhắc trước của mình.
   - Đã quá hạn: như trên, một lần khi qua hạn chót.
   - Hạn đăng kí sắp đóng: việc đang mở đăng kí → thành viên nhóm chưa đăng kí; mỗi người theo mức Nhắc trước của mình.
   Đã nhắc tới đâu ghi trên việc (Task.<loại>RemindedFor = hạn đã xét; loại nhắc trước hạn thêm <loại>CheckedAt = lần kiểm gần nhất),
   nên restart không nhắc trùng; đổi hạn thì khác giá trị đã ghi, nhắc lại theo hạn mới.
   Tin đi qua NotificationsService (kiểm còn thấy việc, còn bật loại tin, giờ yên lặng, gom tin). */
import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { REMIND_MAX_MINUTES, remindsNow, taskReminderOf, type NotifyTask } from '@qlcv/shared';
import { PrismaService } from '../common/prisma.service';
import { fromVietnamTime, toVietnamTime } from '../common/vietnam-time';
import { NotificationsService, type Notice } from './notifications.service';
import { NotifyService } from './notify.service';
import { notifyTaskOfRow } from './task-notices';

/** Kiểm nhắc định kì mỗi 10 phút. */
const REMINDER_CHECK_MS = 10 * 60_000;

/** Chỉ đọc việc có hạn chót / hạn đăng kí trong khoảng này tới (Nhắc trước xa nhất) hoặc đã qua hạn. */
const REMIND_AHEAD_MS = REMIND_MAX_MINUTES * 60_000;

/** Người của việc mà nhắc hạn chót đọc. */
interface TaskPeopleRow {
  followerId: string | null;
  doers: { userId: string; finishedAt: Date | null }[];
}

@Injectable()
export class TaskReminders implements OnModuleInit, OnModuleDestroy {
  /** Bộ hẹn giờ kiểm nhắc. */
  private checkTimer: NodeJS.Timeout | null = null;

  /**
   * @param prisma         đọc việc, người nhận; ghi đã nhắc tới đâu
   * @param notifyService  mức nhắc trước của từng người
   * @param notifications  ghi, gửi tin
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifyService: NotifyService,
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
   * Một lần kiểm: ghi tin nhắc tới lúc gửi, ghi đã nhắc tới đâu.
   * Chạy trong hàng đợi của NotificationsService (không chạy chồng lên nhau); lỗi chỉ ghi log.
   * @param now  bây giờ (test truyền vào để thử giờ khác)
   */
  check(now: Date = new Date()): void {
    this.notifications.notify('nhắc định kì', () => this.remindersDue(now), now);
  }

  /**
   * Dựng các tin nhắc tới lúc gửi và ghi đã nhắc tới đâu.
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
        dueSoonCheckedAt: true,
        overdueRemindedFor: true,
        signupCloseRemindedFor: true,
        signupCloseCheckedAt: true,
        doers: { select: { userId: true, finishedAt: true } },
        registrations: { select: { userId: true } },
      },
      orderBy: { id: 'asc' },
    });

    const nowText = toVietnamTime(now);
    const notices: Notice[] = [];
    for (const task of tasks) {
      const reminder = taskReminderOf(
        { status: task.status, due: task.due ? toVietnamTime(task.due) : null, closeAt: task.closeAt ? toVietnamTime(task.closeAt) : null },
        nowText,
      );
      if (!reminder) continue;
      const notifyTask = notifyTaskOfRow(task);
      const at = fromVietnamTime(reminder.at);

      // Đã quá hạn: một lần cho mỗi hạn (kể cả khi không có ai nhận)
      if (reminder.kind === 'overdue') {
        if (task.overdueRemindedFor?.getTime() === at.getTime()) continue;
        notices.push(...this.peopleWorkingOn(task).map((userId) => this.noticeOf(userId, notifyTask, 'overdue')));
        await this.prisma.task.update({ where: { id: task.id }, data: { overdueRemindedFor: at } });
        continue;
      }

      // Sắp tới hạn chót, Hạn đăng kí sắp đóng: từng người theo Nhắc trước của mình; ghi lần kiểm này
      const dueSoon = reminder.kind === 'dueSoon';
      const remindedFor = dueSoon ? task.dueSoonRemindedFor : task.signupCloseRemindedFor;
      const lastCheck = dueSoon ? task.dueSoonCheckedAt : task.signupCloseCheckedAt;
      const checkedAt = remindedFor?.getTime() === at.getTime() && lastCheck ? toVietnamTime(lastCheck) : null;
      const people = dueSoon ? this.peopleWorkingOn(task) : await this.membersNotRegistered(task);
      for (const userId of people) {
        const { remind } = await this.notifyService.findSettings(userId);
        if (!remindsNow(reminder.at, remind, checkedAt, nowText)) continue;
        notices.push(
          dueSoon
            ? this.noticeOf(userId, notifyTask, 'dueSoon')
            : { userId, event: { type: 'signupClose', task: notifyTask, closeAt: reminder.at }, about: { taskId: task.id } },
        );
      }
      await this.prisma.task.update({
        where: { id: task.id },
        data: dueSoon ? { dueSoonRemindedFor: at, dueSoonCheckedAt: now } : { signupCloseRemindedFor: at, signupCloseCheckedAt: now },
      });
    }
    return notices;
  }

  /**
   * Người nhận nhắc hạn chót của việc: người thực hiện chưa báo xong, người theo dõi.
   * @param task  việc
   * @returns     id người, không lặp
   */
  private peopleWorkingOn(task: TaskPeopleRow): string[] {
    const working = task.doers.filter((doer) => doer.finishedAt === null).map((doer) => doer.userId);
    return [...new Set([...working, ...(task.followerId ? [task.followerId] : [])])];
  }

  /**
   * Người nhận nhắc hạn đăng kí: thành viên nhóm chưa đăng kí.
   * @param task  việc đang mở đăng kí
   * @returns     id người
   */
  private async membersNotRegistered(task: { teamId: string; registrations: { userId: string }[] }): Promise<string[]> {
    const registered = task.registrations.map((registration) => registration.userId);
    const members = await this.prisma.member.findMany({ where: { teamId: task.teamId, userId: { notIn: registered } }, select: { userId: true } });
    return members.map((member) => member.userId);
  }

  /**
   * Tin nhắc hạn chót cho một người.
   * @param userId  người nhận
   * @param task    việc
   * @param type    Sắp tới hạn chót / Đã quá hạn
   * @returns       tin
   */
  private noticeOf(userId: string, task: NotifyTask, type: 'dueSoon' | 'overdue'): Notice {
    return { userId, event: { type, task }, about: { taskId: task.id } };
  }
}
