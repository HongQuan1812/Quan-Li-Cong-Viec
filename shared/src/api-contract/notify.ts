/* HỢP ĐỒNG nhóm API thông báo (docs 12): cấu hình thông báo của chính mình (đổi gì lưu ngay, không có nút Lưu, không chờ hoàn tác),
   thiết bị nhận thông báo đẩy (Web Push), gửi thử. */
import { z } from 'zod';
import { NOTIFY_TYPES, NOTIFY_TYPE_INFO, REMIND_MAX_COUNT, REMIND_MAX_MINUTES, REMIND_MIN_MINUTES, type NotifySettings } from '../business-rules/notify';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const NOTIFY_ENDPOINTS = {
  /** GET → NotifySettings: cấu hình của mình (chưa đổi gì: mặc định) · PUT NotifySettings → NotifySettings: lưu cả cấu hình */
  settings: '/notify/me',
  /** GET → PushKeyResponse: khóa công khai VAPID, để trình duyệt đăng kí nhận thông báo đẩy */
  pushKey: '/notify/push/key',
  /** PUT PushSubscriptionBody → 204: thiết bị này nhận thông báo của mình (đã có thì cập nhật) · DELETE PushDeviceBody → 204: thôi nhận (đăng xuất) */
  pushDevices: '/notify/push/devices',
  /** POST PushDeviceBody → 204: máy chủ gửi một thông báo thử tới thiết bị này */
  pushTest: '/notify/push/test',
} as const;

/* ---------- Câu thông báo ---------- */

export const NOTIFY_MESSAGES = {
  /** Cấu hình sai (422) */
  invalid: 'Cấu hình thông báo không hợp lệ.',
  /** Giờ yên lặng: Từ trùng Đến (422) */
  sameQuietTimes: 'Giờ bắt đầu và kết thúc giờ yên lặng phải khác nhau.',
  /** Lưu lỗi (toast) */
  saveFailed: 'Chưa lưu được cấu hình thông báo. Thử lại.',
  /** Máy chủ chưa có khóa VAPID (503) */
  pushOff: 'Máy chủ chưa bật thông báo đẩy (thiếu khóa VAPID).',
  /** Thiết bị gửi lên sai dạng (422) */
  invalidDevice: 'Thông tin đăng kí thông báo của thiết bị không hợp lệ.',
  /** Gửi thử tới thiết bị chưa đăng kí với mình (404), hoặc dịch vụ thông báo của trình duyệt báo đăng kí đã hết hạn (410) */
  deviceNotFound: 'Thiết bị này chưa bật thông báo với máy chủ. Tải lại trang rồi thử lại.',
  /** Dịch vụ thông báo của trình duyệt không nhận (502) */
  pushFailed: 'Chưa gửi được thông báo thử. Thử lại sau.',
  /** Không đăng kí được với dịch vụ thông báo của trình duyệt (toast) */
  subscribeFailed: 'Trình duyệt chưa đăng kí nhận thông báo được. Tải lại trang rồi thử lại.',
} as const;

/* ---------- Schema ---------- */

/** Mọi ô sai báo cùng một câu (giao diện không gửi cấu hình sai, chỉ chặn request tự dựng). */
const invalid = { error: NOTIFY_MESSAGES.invalid };
const invalidDevice = { error: NOTIFY_MESSAGES.invalidDevice };

/** Giờ 'HH:mm' (00:00–23:59). */
const ClockSchema = z.string(invalid).regex(/^([01]\d|2[0-3]):[0-5]\d$/, invalid);

/** Các lần nhắc trước: 1–3 lần, mỗi lần 5 phút – 7 ngày, không trùng. */
const RemindSchema = z
  .array(z.int(invalid).min(REMIND_MIN_MINUTES, invalid).max(REMIND_MAX_MINUTES, invalid), invalid)
  .min(1, invalid)
  .max(REMIND_MAX_COUNT, invalid)
  .refine((remind) => new Set(remind).size === remind.length, invalid);

/** Kênh nhận của một loại tin. */
const ChannelChoiceSchema = z.strictObject({ calendar: z.boolean(invalid), push: z.boolean(invalid) }, invalid);

/** Cấu hình thông báo: đủ mọi loại tin; loại tin không ghi lên lịch được (timed = false) thì không bật Google Calendar. */
export const NotifySettingsSchema: z.ZodType<NotifySettings> = z
  .strictObject(
    {
      remind: RemindSchema,
      types: z.strictObject(Object.fromEntries(NOTIFY_TYPES.map((type) => [type, ChannelChoiceSchema])) as Record<(typeof NOTIFY_TYPES)[number], typeof ChannelChoiceSchema>, invalid),
      quiet: z.strictObject({ on: z.boolean(invalid), from: ClockSchema, to: ClockSchema, weekend: z.boolean(invalid), overdue: z.boolean(invalid) }, invalid),
      batch: z.boolean(invalid),
    },
    invalid,
  )
  .refine((settings) => NOTIFY_TYPES.every((type) => NOTIFY_TYPE_INFO[type].timed || !settings.types[type].calendar), { error: NOTIFY_MESSAGES.invalid })
  .refine((settings) => settings.quiet.from !== settings.quiet.to, { error: NOTIFY_MESSAGES.sameQuietTimes });

/** Khóa công khai VAPID (base64url) của máy chủ. */
export const PushKeyResponseSchema = z.object({ publicKey: z.string() });
export type PushKeyResponse = z.infer<typeof PushKeyResponseSchema>;

/** Địa chỉ nhận của một thiết bị ở dịch vụ thông báo của trình duyệt (FCM, Mozilla, Apple…), chỉ nhận https. */
const PushEndpointSchema = z.url({ protocol: /^https$/, error: NOTIFY_MESSAGES.invalidDevice }).max(2000, NOTIFY_MESSAGES.invalidDevice);

/** Khóa mã hóa của thiết bị (base64url). */
const PushKeySchema = z.string(invalidDevice).regex(/^[A-Za-z0-9_-]+=*$/, NOTIFY_MESSAGES.invalidDevice).max(200, NOTIFY_MESSAGES.invalidDevice);

/** Một thiết bị: PushSubscription.toJSON() của trình duyệt. */
export const PushSubscriptionBodySchema = z.object(
  { endpoint: PushEndpointSchema, keys: z.object({ p256dh: PushKeySchema, auth: PushKeySchema }, invalidDevice) },
  invalidDevice,
);
export type PushSubscriptionBody = z.infer<typeof PushSubscriptionBodySchema>;

/** Chỉ ra một thiết bị bằng địa chỉ nhận. */
export const PushDeviceBodySchema = z.object({ endpoint: PushEndpointSchema }, invalidDevice);
export type PushDeviceBody = z.infer<typeof PushDeviceBodySchema>;
