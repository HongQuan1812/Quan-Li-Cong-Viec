/* Giữ lịch Công việc của mỗi người đã kết nối Google Calendar đúng với việc (docs 12, mục Kênh Google Calendar):
   tính các sự kiện cần có (calendarEventsOf của shared), so với các sự kiện đã ghi (bảng CalendarEvent): thiếu thì thêm, khác thì sửa, thừa thì xóa.
   Chạy mỗi 2 phút cho mọi người đã kết nối, và ngay khi kết nối, đổi cấu hình thông báo. Mọi lần ghi chạy lần lượt (không chồng lên nhau),
   ngắt kết nối cũng đi qua hàng đợi này. Google thu hồi quyền: ghi problem = 'revoked', ngừng ghi tới khi kết nối lại.
   Người dùng xóa lịch Công việc trong Google Calendar: tạo lại lịch, ghi lại từ đầu. */
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { calendarEventsOf, taskPagePath, TaskRepeatSchema, type CalendarTaskInput } from '@qlcv/shared';
import { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import { AppConfig } from '../config/app-config';
import type { CalendarAccount, CalendarEvent } from '../generated/prisma/client';
import { refreshAccessToken } from '../google/google-token';
import { NotifyService } from '../notify/notify.service';
import { CalendarApiError, DEMO_CALENDAR_WRITER, GoogleCalendarWriter, type CalendarEventContent, type CalendarWriter } from './calendar-writer';

/** Ghi lịch cho mọi người đã kết nối mỗi 2 phút. */
const SYNC_EVERY_MS = 2 * 60_000;

/** Phần nội dung đã ghi của một sự kiện, để so có phải sửa không. */
type EventFields = Pick<CalendarEvent, 'summary' | 'start' | 'end' | 'allDay' | 'recurrence' | 'remind' | 'description'>;

/**
 * Nội dung đã ghi có khác nội dung cần có không.
 * @param stored  dòng đã ghi
 * @param wanted  nội dung cần có
 * @returns       true: phải sửa
 */
function differs(stored: EventFields, wanted: EventFields): boolean {
  const same = (first: readonly unknown[], second: readonly unknown[]) => first.length === second.length && first.every((value, index) => value === second[index]);
  return (
    stored.summary !== wanted.summary ||
    stored.start !== wanted.start ||
    stored.end !== wanted.end ||
    stored.allDay !== wanted.allDay ||
    stored.description !== wanted.description ||
    !same(stored.recurrence, wanted.recurrence) ||
    !same(stored.remind, wanted.remind)
  );
}

@Injectable()
export class CalendarSyncService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CalendarSyncService.name);
  /** Hàng đợi: mỗi lần ghi chạy sau lần trước. */
  private queue: Promise<unknown> = Promise.resolve();
  /** Bộ hẹn giờ ghi định kì. */
  private timer: NodeJS.Timeout | null = null;
  /** Access token còn hạn theo người (giữ trong bộ nhớ, không ghi database). */
  private readonly accessTokens = new Map<string, { token: string; expiresAt: number }>();

  /**
   * @param prisma         đọc việc, tài khoản; ghi sự kiện đã ghi
   * @param appConfig      OAuth client, API giả / thật, địa chỉ app (đường dẫn trong sự kiện)
   * @param notifyService  cấu hình thông báo của từng người
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly appConfig: AppConfig,
    private readonly notifyService: NotifyService,
  ) {}

  /** Bật backend: ghi mỗi 2 phút. */
  onModuleInit(): void {
    this.timer = setInterval(() => void this.syncAll(), SYNC_EVERY_MS);
  }

  /** Tắt backend: dừng ghi định kì. */
  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /**
   * Chạy một việc trong hàng đợi; lỗi chỉ ghi log.
   * @param label  tên để ghi log
   * @param work   việc cần chạy
   * @returns      Promise xong khi việc chạy xong
   */
  run(label: string, work: () => Promise<void>): Promise<void> {
    const next = this.queue.then(work).catch((error: unknown) => this.logger.error(`Lỗi khi ${label}: ${String(error)}`));
    this.queue = next;
    return next;
  }

  /**
   * Chờ mọi lần ghi đang xếp hàng chạy xong (test, ngắt kết nối).
   * @returns  Promise xong khi hàng đợi rỗng
   */
  async idle(): Promise<void> {
    await this.queue;
  }

  /**
   * Ghi lịch cho mọi người đã kết nối.
   * @param now  bây giờ (test truyền vào)
   * @returns    Promise xong khi ghi xong
   */
  syncAll(now: Date = new Date()): Promise<void> {
    return this.run('ghi lịch Google Calendar', async () => {
      const accounts = await this.prisma.calendarAccount.findMany({ where: { problem: null } });
      for (const account of accounts) await this.syncAccount(account, now);
    });
  }

  /**
   * Ghi lịch cho một người (vừa kết nối, vừa đổi cấu hình thông báo); chưa kết nối thì thôi.
   * @param userId  người dùng
   * @param now     bây giờ
   * @returns       Promise xong khi ghi xong
   */
  syncUser(userId: string, now: Date = new Date()): Promise<void> {
    return this.run('ghi lịch Google Calendar', async () => {
      const account = await this.prisma.calendarAccount.findUnique({ where: { userId } });
      if (account && !account.problem) await this.syncAccount(account, now);
    });
  }

  /* JUST FOR DEMO: START · tài khoản kết nối bằng bản giả dev-google-calendar (không có refresh token) ghi vào lịch giả. Bản thật: luôn ghi Google */
  /**
   * Tài khoản ghi vào lịch giả không.
   * @param account  tài khoản
   * @returns        true khi không có refresh token và đang bật dev-google-calendar
   */
  isDemo(account: Pick<CalendarAccount, 'encryptedRefreshToken'>): boolean {
    return !account.encryptedRefreshToken && this.appConfig.usesDemoApi('dev-google-calendar');
  }
  /* JUST FOR DEMO: END */

  /**
   * Cách ghi lịch của một tài khoản: lịch giả, hoặc Google bằng access token (đổi từ refresh token, giữ tới gần hết hạn).
   * @param account  tài khoản
   * @returns        cách ghi
   * @throws         CalendarApiError 'revoked' / 'failed'
   */
  async writerOf(account: CalendarAccount): Promise<CalendarWriter> {
    /* JUST FOR DEMO: START · lịch giả. Bản thật: chỉ Google */
    if (this.isDemo(account)) return DEMO_CALENDAR_WRITER;
    /* JUST FOR DEMO: END */
    const cached = this.accessTokens.get(account.userId);
    if (cached && cached.expiresAt > Date.now() + 60_000) return new GoogleCalendarWriter(cached.token);
    const refreshed = await refreshAccessToken(this.appConfig.google, account.encryptedRefreshToken);
    if (refreshed === 'revoked' || refreshed === 'failed') throw new CalendarApiError(refreshed);
    this.accessTokens.set(account.userId, refreshed);
    return new GoogleCalendarWriter(refreshed.token);
  }

  /**
   * Quên access token của một người (ngắt kết nối, token hỏng).
   * @param userId  người dùng
   */
  forgetToken(userId: string): void {
    this.accessTokens.delete(userId);
  }

  /**
   * Các sự kiện cần có trên lịch Công việc của một người (ghi lên Google Calendar, trả trong link iCal).
   * @param userId  người dùng
   * @param now     bây giờ
   * @returns       nội dung các sự kiện
   */
  async eventsOf(userId: string, now: Date): Promise<CalendarEventContent[]> {
    // Việc mình làm, theo dõi, đã đăng kí; việc mở đăng kí trong nhóm mình chưa đăng kí, chưa tới hạn đăng kí
    const tasks = await this.prisma.task.findMany({
      where: {
        OR: [
          { status: { in: ['assigned', 'doing'] }, OR: [{ followerId: userId }, { doers: { some: { userId, finishedAt: null } } }] },
          { status: 'signup', registrations: { some: { userId } } },
          { status: 'signup', closeAt: { gt: now }, team: { members: { some: { userId } } }, registrations: { none: { userId } } },
        ],
      },
      select: {
        id: true,
        teamId: true,
        title: true,
        series: true,
        status: true,
        due: true,
        start: true,
        end: true,
        allDay: true,
        repeat: true,
        closeAt: true,
        team: { select: { name: true, personal: true } },
        registrations: { where: { userId }, select: { userId: true } },
      },
      orderBy: { id: 'asc' },
    });

    // Luật ở shared; thêm mô tả (nhóm, đường dẫn mở việc)
    const vietnam = (moment: Date | null) => (moment ? toVietnamTime(moment) : null);
    const inputs: CalendarTaskInput[] = tasks.map((task) => ({
      id: task.id,
      teamId: task.teamId,
      title: task.title,
      series: task.series,
      status: task.status,
      due: vietnam(task.due),
      start: vietnam(task.start),
      end: vietnam(task.end),
      allDay: task.allDay,
      repeat: TaskRepeatSchema.nullable().parse(task.repeat),
      closeAt: vietnam(task.closeAt),
      role: task.status !== 'signup' ? 'working' : task.registrations.length ? 'registered' : 'member',
    }));
    const teams = new Map(tasks.map((task) => [task.id, task.team]));
    const settings = await this.notifyService.findSettings(userId);
    return calendarEventsOf(inputs, settings, toVietnamTime(now)).map((draft) => {
      const team = teams.get(draft.taskId);
      const url = `${this.appConfig.webBaseUrl}/#${taskPagePath(draft.taskId)}`;
      return { ...draft, url, description: `${team?.personal ? 'Việc cá nhân' : `Nhóm ${team?.name ?? ''}`}\n${url}` };
    });
  }

  /**
   * Ghi lịch của một người: tạo lịch nếu chưa có, thêm / sửa / xóa sự kiện cho khớp. Google thu hồi quyền: ghi problem; lịch đã bị xóa: tạo lại.
   * @param account  tài khoản đã kết nối
   * @param now      bây giờ
   */
  private async syncAccount(account: CalendarAccount, now: Date): Promise<void> {
    try {
      await this.writeEvents(account, now);
    } catch (error) {
      if (!(error instanceof CalendarApiError)) throw error;
      if (error.kind === 'revoked') {
        this.forgetToken(account.userId);
        await this.prisma.calendarAccount.update({ where: { userId: account.userId }, data: { problem: 'revoked' } });
      } else if (error.kind === 'notFound') {
        // Lịch Công việc đã bị xóa: quên lịch, sự kiện cũ; ghi lại từ đầu
        await this.prisma.$transaction([
          this.prisma.calendarEvent.deleteMany({ where: { userId: account.userId } }),
          this.prisma.calendarAccount.update({ where: { userId: account.userId }, data: { calendarId: null } }),
        ]);
        await this.writeEvents({ ...account, calendarId: null }, now).catch((retryError: unknown) =>
          this.logger.warn(`Chưa ghi lại được lịch của ${account.email}: ${String(retryError)}`),
        );
      } else {
        this.logger.warn(`Google Calendar chưa ghi được lịch của ${account.email}, thử lại lần sau.`);
      }
    }
  }

  /**
   * Thêm / sửa / xóa sự kiện cho khớp với việc.
   * @param account  tài khoản
   * @param now      bây giờ
   * @throws         CalendarApiError
   */
  private async writeEvents(account: CalendarAccount, now: Date): Promise<void> {
    const { userId } = account;
    const [wanted, stored] = await Promise.all([this.eventsOf(userId, now), this.prisma.calendarEvent.findMany({ where: { userId } })]);
    const writer = await this.writerOf(account);

    // Lịch Công việc: chưa có thì tạo
    let calendarId = account.calendarId;
    if (!calendarId) {
      calendarId = await writer.createCalendar();
      await this.prisma.calendarAccount.update({ where: { userId }, data: { calendarId } });
    }

    // Thêm, sửa
    const storedByKey = new Map(stored.map((row) => [row.key, row]));
    for (const event of wanted) {
      const fields: EventFields = {
        summary: event.summary,
        start: event.start,
        end: event.end,
        allDay: event.allDay,
        recurrence: event.recurrence,
        remind: event.remind,
        description: event.description,
      };
      const row = storedByKey.get(event.key);
      if (row && !differs(row, fields)) continue;
      let googleEventId = row?.googleEventId;
      if (googleEventId) {
        // Sự kiện bị xóa tay trên Google: thêm lại
        try {
          await writer.update(calendarId, googleEventId, event);
        } catch (error) {
          if (!(error instanceof CalendarApiError) || error.kind !== 'notFound') throw error;
          googleEventId = undefined;
        }
      }
      googleEventId ??= await writer.insert(calendarId, event);
      const data = { ...fields, googleEventId, type: event.type };
      await this.prisma.calendarEvent.upsert({ where: { userId_key: { userId, key: event.key } }, create: { userId, key: event.key, ...data }, update: data });
    }

    // Xóa sự kiện không còn cần
    const wantedKeys = new Set(wanted.map((event) => event.key));
    for (const row of stored) {
      if (wantedKeys.has(row.key)) continue;
      try {
        await writer.remove(calendarId, row.googleEventId);
      } catch (error) {
        if (!(error instanceof CalendarApiError) || error.kind !== 'notFound') throw error;
      }
      await this.prisma.calendarEvent.delete({ where: { userId_key: { userId, key: row.key } } });
    }
    await this.prisma.calendarAccount.update({ where: { userId }, data: { syncedAt: now } });
  }
}
