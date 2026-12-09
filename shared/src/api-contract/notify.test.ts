import { describe, expect, it } from 'vitest';
import { defaultNotifySettings } from '../business-rules/notify';
import { NOTIFY_MESSAGES, NotifySettingsSchema, PushSubscriptionBodySchema } from './notify';

describe('NotifySettingsSchema', () => {
  it('cấu hình mặc định hợp lệ', () => {
    expect(NotifySettingsSchema.safeParse(defaultNotifySettings()).success).toBe(true);
  });

  it('loại tin không có mốc giờ thì không ghi lên Google Calendar', () => {
    const settings = defaultNotifySettings();
    settings.types.assigned.calendar = true;
    expect(NotifySettingsSchema.safeParse(settings).error?.issues[0]?.message).toBe(NOTIFY_MESSAGES.invalid);
  });

  it('giờ yên lặng: Từ khác Đến, đúng dạng HH:mm', () => {
    const same = defaultNotifySettings();
    same.quiet.to = same.quiet.from;
    expect(NotifySettingsSchema.safeParse(same).error?.issues[0]?.message).toBe(NOTIFY_MESSAGES.sameQuietTimes);
    const wrong = defaultNotifySettings();
    wrong.quiet.from = '24:00';
    expect(NotifySettingsSchema.safeParse(wrong).success).toBe(false);
  });

  it('thiếu loại tin thì sai', () => {
    const settings = defaultNotifySettings() as unknown as { types: Record<string, unknown> };
    delete settings.types.news;
    expect(NotifySettingsSchema.safeParse(settings).success).toBe(false);
  });
});

describe('PushSubscriptionBodySchema', () => {
  const device = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc:xyz', keys: { p256dh: 'BOr4n_-x', auth: 'k3y_-A==' } };

  it('nhận thiết bị đúng dạng', () => {
    expect(PushSubscriptionBodySchema.safeParse(device).success).toBe(true);
  });

  it('địa chỉ nhận phải https, khóa phải base64url', () => {
    const http = { ...device, endpoint: 'http://push.example.com/a' };
    expect(PushSubscriptionBodySchema.safeParse(http).error?.issues[0]?.message).toBe(NOTIFY_MESSAGES.invalidDevice);
    const badKey = { ...device, keys: { ...device.keys, auth: 'có dấu' } };
    expect(PushSubscriptionBodySchema.safeParse(badKey).error?.issues[0]?.message).toBe(NOTIFY_MESSAGES.invalidDevice);
    expect(PushSubscriptionBodySchema.safeParse({ endpoint: device.endpoint }).error?.issues[0]?.message).toBe(NOTIFY_MESSAGES.invalidDevice);
  });
});
