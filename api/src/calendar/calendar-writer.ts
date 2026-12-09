/* Ghi lịch Công việc lên Google Calendar (Calendar API v3, quyền calendar.app.created: chỉ lịch do app tạo): tạo / xóa lịch, thêm / sửa / xóa sự kiện.
   Bản giả dev-google-calendar: không gọi Google, chỉ cấp id giả (sự kiện vẫn ghi ở bảng CalendarEvent để khung Google Calendar liệt kê). */
import { randomUUID } from 'node:crypto';
import { addDays, CALENDAR_NAME, CALENDAR_TIME_ZONE, type CalendarEventDraft } from '@qlcv/shared';

/** Gốc của Calendar API. */
const CALENDAR_API_URL = 'https://www.googleapis.com/calendar/v3';
/** Chờ Google trả lời tối đa, mili giây. */
const GOOGLE_TIMEOUT_MS = 15_000;

/** Google không làm được: revoked = token không còn dùng được · notFound = lịch / sự kiện không còn (người dùng đã xóa) · failed = lỗi khác, thử lại lần sau. */
export class CalendarApiError extends Error {
  /** @param kind  loại lỗi */
  constructor(readonly kind: 'revoked' | 'notFound' | 'failed') {
    super(`Google Calendar: ${kind}`);
  }
}

/** Nội dung một sự kiện gửi lên: bản nháp kèm mô tả (nhóm, đường dẫn mở việc trong app). */
export interface CalendarEventContent extends CalendarEventDraft {
  description: string;
  /** đường dẫn đầy đủ mở việc trong app */
  url: string;
}

/** Cách ghi lịch: Google thật hoặc bản giả. */
export interface CalendarWriter {
  /** tạo lịch Công việc, trả id lịch */
  createCalendar(): Promise<string>;
  /** xóa lịch Công việc (ngắt kết nối) */
  removeCalendar(calendarId: string): Promise<void>;
  /** thêm sự kiện, trả id sự kiện */
  insert(calendarId: string, event: CalendarEventContent): Promise<string>;
  /** sửa cả sự kiện */
  update(calendarId: string, eventId: string, event: CalendarEventContent): Promise<void>;
  /** xóa sự kiện */
  remove(calendarId: string, eventId: string): Promise<void>;
}

/**
 * Sự kiện theo dạng của Calendar API: giờ Việt Nam kèm múi giờ; Cả ngày ghi ngày, ngày kết thúc của Google là ngày sau ngày cuối.
 * @param event  nội dung
 * @returns      body của events.insert / events.update
 */
export function googleEventBody(event: CalendarEventContent): Record<string, unknown> {
  const time = (moment: string, isEnd: boolean) =>
    event.allDay ? { date: isEnd ? addDays(moment.slice(0, 10), 1) : moment.slice(0, 10) } : { dateTime: `${moment}:00`, timeZone: CALENDAR_TIME_ZONE };
  return {
    summary: event.summary,
    description: event.description,
    start: time(event.start, false),
    end: time(event.end, true),
    recurrence: event.recurrence,
    reminders: { useDefault: false, overrides: event.remind.map((minutes) => ({ method: 'popup', minutes })) },
    source: { title: 'Quản lí công việc', url: event.url },
  };
}

/** Ghi lên Google Calendar bằng access token của người đã kết nối. */
export class GoogleCalendarWriter implements CalendarWriter {
  /** @param accessToken  access token còn hạn */
  constructor(private readonly accessToken: string) {}

  /**
   * Gọi Calendar API.
   * @param method  GET / POST / PUT / DELETE
   * @param path    phần sau /calendar/v3
   * @param body    JSON gửi kèm
   * @returns       JSON Google trả (DELETE: null)
   * @throws        CalendarApiError
   */
  private async call(method: string, path: string, body?: unknown): Promise<Record<string, unknown> | null> {
    let response: Response;
    try {
      response = await fetch(`${CALENDAR_API_URL}${path}`, {
        method,
        headers: { Authorization: `Bearer ${this.accessToken}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
      });
    } catch {
      throw new CalendarApiError('failed');
    }
    if (response.status === 401) throw new CalendarApiError('revoked');
    if (response.status === 404 || response.status === 410) throw new CalendarApiError('notFound');
    if (!response.ok) throw new CalendarApiError('failed');
    return method === 'DELETE' ? null : ((await response.json()) as Record<string, unknown>);
  }

  async createCalendar(): Promise<string> {
    const created = await this.call('POST', '/calendars', { summary: CALENDAR_NAME, timeZone: CALENDAR_TIME_ZONE });
    return String(created?.['id']);
  }

  async removeCalendar(calendarId: string): Promise<void> {
    await this.call('DELETE', `/calendars/${encodeURIComponent(calendarId)}`);
  }

  async insert(calendarId: string, event: CalendarEventContent): Promise<string> {
    const created = await this.call('POST', `/calendars/${encodeURIComponent(calendarId)}/events`, googleEventBody(event));
    return String(created?.['id']);
  }

  async update(calendarId: string, eventId: string, event: CalendarEventContent): Promise<void> {
    await this.call('PUT', `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`, googleEventBody(event));
  }

  async remove(calendarId: string, eventId: string): Promise<void> {
    await this.call('DELETE', `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`);
  }
}

/* JUST FOR DEMO: START · bản giả dev-google-calendar: không gọi Google, chỉ cấp id giả. Bản thật: GoogleCalendarWriter */
/** Lịch giả: mọi lệnh đều thành công. */
export const DEMO_CALENDAR_WRITER: CalendarWriter = {
  createCalendar: () => Promise.resolve('demo-calendar'),
  removeCalendar: () => Promise.resolve(),
  insert: () => Promise.resolve(`demo-${randomUUID()}`),
  update: () => Promise.resolve(),
  remove: () => Promise.resolve(),
};
/* JUST FOR DEMO: END */
