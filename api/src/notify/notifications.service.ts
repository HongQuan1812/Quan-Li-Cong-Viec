/* Tin gửi theo sự việc (docs 12, mục Gửi tin): ghi tin chờ gửi (bảng Notification), gửi lên thiết bị theo cấu hình của từng người nhận.
   - Ghi: người nhận đã tắt loại tin trên thiết bị thì không ghi.
   - Gửi: kiểm lại người nhận còn thấy việc / tin và còn bật loại tin (không thì bỏ); giờ yên lặng thì chờ (tin quá hạn vẫn gửi);
     gom tin: đã gửi thì các tin tới trong 10 phút sau chờ, hết 10 phút gửi chung một thông báo. Nhiều tin cùng sẵn sàng (vd vừa hết giờ yên lặng) luôn gộp một thông báo.
   - Ghi xong thì gửi ngay; tin đang chờ thì lần kiểm mỗi phút gửi khi tới lúc. Mọi lần ghi, gửi chạy lần lượt trong một hàng đợi (không gửi trùng),
     chạy sau khi thao tác của người dùng đã xong: lỗi chỉ ghi log, không làm hỏng thao tác. */
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { batchNotifyMessage, batchWaitUntil, canPushNow, notifyContent, type NotifyEvent, type NotifyType } from '@qlcv/shared';
import { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import type { Notification, Prisma } from '../generated/prisma/client';
import { visibleTaskOf } from '../tasks/task-rows';
import { NotifyService } from './notify.service';
import { PushService } from './push.service';

/** Kiểm tin đang chờ mỗi phút. */
const PENDING_CHECK_MS = 60_000;

/** Tin đã gửi / đã bỏ giữ 30 ngày rồi xóa. */
const KEEP_DONE_MS = 30 * 24 * 60 * 60_000;

/** Vai trò duyệt được thành viên: quyền Duyệt thành viên hoặc Quản lí nhóm (như canApproveMembers của shared). */
export const MEMBER_APPROVER_ROLE_WHERE = { permissions: { hasSome: ['approveMembers', 'manage'] } } satisfies Prisma.RoleWhereInput;

/** Một tin cần ghi: gửi cho ai, sự việc gì, gắn với gì để lúc gửi kiểm người nhận còn thấy. */
export interface Notice {
  userId: string;
  event: NotifyEvent;
  /** gắn với: việc (còn thấy việc) · tin tức (còn thấy tin) · nhóm (còn ở nhóm) · lời mời / yêu cầu nhóm (còn chờ, người nhận còn quyền duyệt) · không gắn gì: luôn gửi */
  about?: { taskId: number } | { postId: string } | { teamId: string } | { requestId: string };
}

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  /** Bộ hẹn giờ kiểm tin đang chờ. */
  private checkTimer: NodeJS.Timeout | null = null;
  /** Hàng đợi: việc ghi / gửi sau chạy khi việc trước xong. */
  private queue: Promise<unknown> = Promise.resolve();

  /**
   * @param prisma         ghi, đọc tin chờ gửi; kiểm người nhận còn thấy việc / tin
   * @param notifyService  cấu hình thông báo của người nhận
   * @param pushService    gửi lên các thiết bị của người nhận
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifyService: NotifyService,
    private readonly pushService: PushService,
  ) {}

  /** Bật backend: kiểm tin đang chờ mỗi phút. */
  onModuleInit(): void {
    this.checkTimer = setInterval(() => void this.flush(), PENDING_CHECK_MS);
  }

  /** Tắt backend: dừng kiểm. */
  onModuleDestroy(): void {
    if (this.checkTimer) clearInterval(this.checkTimer);
  }

  /**
   * Đưa một việc vào hàng đợi; lỗi ghi log.
   * @param label  tên việc, cho log
   * @param work   việc cần làm
   * @returns      kết quả, lỗi thì undefined
   */
  private enqueue<T>(label: string, work: () => Promise<T>): Promise<T | undefined> {
    const run = this.queue.then(work).catch((error: unknown) => {
      this.logger.error(`${label} lỗi: ${(error as Error).message}`);
      return undefined;
    });
    this.queue = run;
    return run;
  }

  /**
   * Báo các sự việc: dựng người nhận, ghi tin rồi gửi ngay (theo giờ yên lặng, gom tin). Chạy sau, không chờ; lỗi chỉ ghi log.
   * @param label     tên sự việc, cho log
   * @param noticesOf dựng các tin (đọc database để biết người nhận)
   * @param now       bây giờ (test nhắc định kì truyền giờ khác)
   */
  notify(label: string, noticesOf: () => Promise<Notice[]>, now?: Date): void {
    void this.enqueue(`Báo tin ${label}`, async () => {
      const userIds = await this.record(await noticesOf());
      if (userIds.length) await this.deliver(now ?? new Date(), userIds);
    });
  }

  /**
   * Gửi các tin đang chờ tới lúc gửi (lần kiểm mỗi phút; test gọi với giờ khác), dọn tin cũ.
   * @param now  bây giờ
   * @returns    số thông báo đã gửi
   */
  flush(now: Date = new Date()): Promise<number | undefined> {
    return this.enqueue('Gửi tin đang chờ', async () => {
      await this.prisma.notification.deleteMany({ where: { status: { not: 'pending' }, doneAt: { lt: new Date(now.getTime() - KEEP_DONE_MS) } } });
      return this.deliver(now);
    });
  }

  /** @returns  khi mọi việc đang trong hàng đợi đã xong (test chờ tin được ghi, gửi) */
  async idle(): Promise<void> {
    await this.queue;
  }

  /**
   * Ghi tin chờ gửi; người nhận đã tắt loại tin trên thiết bị thì không ghi.
   * @param notices  các tin
   * @returns        người có tin vừa ghi
   */
  private async record(notices: readonly Notice[]): Promise<string[]> {
    const rows = [];
    for (const notice of notices) {
      const settings = await this.notifyService.findSettings(notice.userId);
      if (!settings.types[notice.event.type].push) continue;
      const { title, body, url, tag, subject } = notifyContent(notice.event);
      rows.push({ userId: notice.userId, type: notice.event.type, ...notice.about, title, body, url, tag, subject });
    }
    if (rows.length) await this.prisma.notification.createMany({ data: rows });
    return [...new Set(rows.map((row) => row.userId))];
  }

  /**
   * Gửi các tin đang chờ tới lúc gửi, mỗi người một thông báo (một tin, hoặc gộp nhiều tin).
   * @param now      bây giờ
   * @param userIds  chỉ xét những người này; bỏ trống: mọi người có tin đang chờ
   * @returns        số thông báo đã gửi
   */
  private async deliver(now: Date, userIds?: readonly string[]): Promise<number> {
    const pending = await this.prisma.notification.findMany({
      where: { status: 'pending', ...(userIds ? { userId: { in: [...userIds] } } : {}) },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const byUser = new Map<string, Notification[]>();
    pending.forEach((row) => byUser.set(row.userId, [...(byUser.get(row.userId) ?? []), row]));

    let pushed = 0;
    for (const [userId, rows] of byUser) {
      // Bỏ tin người nhận không còn thấy, hoặc đã tắt loại tin
      const settings = await this.notifyService.findSettings(userId);
      const kept: Notification[] = [];
      const dropped: number[] = [];
      for (const row of rows) {
        if (settings.types[row.type as NotifyType].push && (await this.canStillSee(row))) kept.push(row);
        else dropped.push(row.id);
      }
      if (dropped.length) await this.prisma.notification.updateMany({ where: { id: { in: dropped } }, data: { status: 'dropped', doneAt: now } });

      // Giờ yên lặng: chỉ tin vẫn gửi được; gom tin: chưa hết 10 phút sau lần gửi gần nhất thì chờ
      const ready = kept.filter((row) => canPushNow(row.type as NotifyType, settings.quiet, toVietnamTime(now)));
      if (!ready.length) continue;
      const lastSent = await this.prisma.notification.findFirst({ where: { userId, status: 'sent' }, orderBy: { doneAt: 'desc' }, select: { doneAt: true } });
      const waitUntil = batchWaitUntil(settings.batch, lastSent?.doneAt ?? null);
      if (waitUntil && waitUntil > now) continue;

      // Gửi một thông báo cho các tin sẵn sàng
      const message = batchNotifyMessage(ready.map((row) => ({ type: row.type as NotifyType, content: row })));
      await this.pushService.sendToUser(userId, message);
      await this.prisma.notification.updateMany({ where: { id: { in: ready.map((row) => row.id) } }, data: { status: 'sent', doneAt: now } });
      pushed += 1;
    }
    return pushed;
  }

  /**
   * Người nhận còn thấy thứ tin nói tới không (dữ liệu không được xem thì coi như không có); lời mời, yêu cầu nhóm: còn chờ, còn là việc của người nhận.
   * @param row  tin
   * @returns    true nếu còn thấy
   */
  private async canStillSee(row: Notification): Promise<boolean> {
    if (row.taskId !== null) return (await visibleTaskOf(this.prisma, row.taskId, row.userId)) !== null;
    if (row.postId !== null) {
      const inTeam = { members: { some: { userId: row.userId } } };
      return (await this.prisma.post.count({ where: { id: row.postId, OR: [{ team: inTeam }, { shares: { some: { team: inTeam } } }] } })) > 0;
    }
    if (row.teamId !== null) return (await this.prisma.member.count({ where: { teamId: row.teamId, userId: row.userId } })) > 0;
    if (row.requestId !== null) {
      // Lời mời: người được mời, còn là lời mời (chưa nhận) · xin vào, xin rời: người nhận còn duyệt được thành viên của nhóm
      const request = await this.prisma.membershipRequest.findUnique({ where: { id: row.requestId } });
      if (!request) return false;
      if (request.userId === row.userId) return request.kind === 'invite';
      return (await this.prisma.member.count({ where: { teamId: request.teamId, userId: row.userId, role: MEMBER_APPROVER_ROLE_WHERE } })) > 0;
    }
    return true;
  }
}
