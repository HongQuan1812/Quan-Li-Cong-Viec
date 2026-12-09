/* HỢP ĐỒNG nhóm API thông báo (docs 12): cấu hình thông báo của chính mình. Đổi gì lưu ngay (không có nút Lưu, không chờ hoàn tác). */
import { z } from 'zod';
import { CALENDAR_REMINDS, NOTIFY_TYPES, NOTIFY_TYPE_INFO, type NotifySettings } from '../business-rules/notify';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const NOTIFY_ENDPOINTS = {
  /** GET → NotifySettings: cấu hình của mình (chưa đổi gì: mặc định) · PUT NotifySettings → NotifySettings: lưu cả cấu hình */
  settings: '/notify/me',
} as const;

/* ---------- Câu thông báo ---------- */

export const NOTIFY_MESSAGES = {
  /** Cấu hình sai (422) */
  invalid: 'Cấu hình thông báo không hợp lệ.',
  /** Giờ yên lặng: Từ trùng Đến (422) */
  sameQuietTimes: 'Giờ bắt đầu và kết thúc giờ yên lặng phải khác nhau.',
  /** Lưu lỗi (toast) */
  saveFailed: 'Chưa lưu được cấu hình thông báo. Thử lại.',
} as const;

/* ---------- Schema ---------- */

/** Mọi ô sai báo cùng một câu (giao diện không gửi cấu hình sai, chỉ chặn request tự dựng). */
const invalid = { error: NOTIFY_MESSAGES.invalid };

/** Giờ 'HH:mm' (00:00–23:59). */
const ClockSchema = z.string(invalid).regex(/^([01]\d|2[0-3]):[0-5]\d$/, invalid);

/** Kênh nhận của một loại tin. */
const ChannelChoiceSchema = z.strictObject({ calendar: z.boolean(invalid), push: z.boolean(invalid) }, invalid);

/** Cấu hình thông báo: đủ mọi loại tin; loại tin không có mốc giờ thì không ghi lên Google Calendar. */
export const NotifySettingsSchema: z.ZodType<NotifySettings> = z
  .strictObject(
    {
      remind: z.enum(CALENDAR_REMINDS, invalid),
      types: z.strictObject(Object.fromEntries(NOTIFY_TYPES.map((type) => [type, ChannelChoiceSchema])) as Record<(typeof NOTIFY_TYPES)[number], typeof ChannelChoiceSchema>, invalid),
      quiet: z.strictObject({ on: z.boolean(invalid), from: ClockSchema, to: ClockSchema, weekend: z.boolean(invalid) }, invalid),
      batch: z.boolean(invalid),
    },
    invalid,
  )
  .refine((settings) => NOTIFY_TYPES.every((type) => NOTIFY_TYPE_INFO[type].timed || !settings.types[type].calendar), { error: NOTIFY_MESSAGES.invalid })
  .refine((settings) => settings.quiet.from !== settings.quiet.to, { error: NOTIFY_MESSAGES.sameQuietTimes });
