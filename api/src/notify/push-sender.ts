/* Gửi một thông báo đẩy tới một thiết bị qua dịch vụ thông báo của trình duyệt (Web Push, docs 12).
   Tách riêng để test e2e thay bằng bản ghi lại (không gửi ra mạng). */
import { Injectable, Logger } from '@nestjs/common';
import { NOTIFY_MESSAGES, type PushMessage } from '@qlcv/shared';
import { sendNotification, WebPushError } from 'web-push';
import { ApiException } from '../common/api-exception';
import { AppConfig } from '../config/app-config';
import type { PushSubscription as PushDevice } from '../generated/prisma/client';
import { resolveVapidKeys, type VapidKeys } from './vapid-keys';

/** Kết quả gửi: sent = dịch vụ đã nhận · gone = đăng kí của thiết bị đã hết hạn (404 / 410), xóa dòng đi. */
export type PushOutcome = 'sent' | 'gone';

/** Thông báo chưa tới tay người dùng thì dịch vụ giữ tối đa bao lâu (giây): 1 ngày. */
const PUSH_TTL_SECONDS = 24 * 60 * 60;
/** Chờ dịch vụ thông báo trả lời tối đa (ms). */
const PUSH_TIMEOUT_MS = 10_000;

/** Chỗ gửi thông báo đẩy; NotifyModule dùng WebPushSender, test e2e thay bằng bản ghi lại. */
export abstract class PushSender {
  /** Khóa công khai VAPID (base64url); chưa có khóa: null */
  abstract readonly publicKey: string | null;

  /**
   * Gửi một thông báo tới một thiết bị.
   * @param device   dòng PushSubscription của thiết bị
   * @param message  nội dung thông báo
   * @returns        sent · gone
   * @throws         503 chưa có khóa VAPID · lỗi khác của dịch vụ thông báo
   */
  abstract send(device: PushDevice, message: PushMessage): Promise<PushOutcome>;
}

@Injectable()
export class WebPushSender extends PushSender {
  private readonly logger = new Logger(WebPushSender.name);
  private readonly keys: VapidKeys | null;

  /** @param config  lấy khóa VAPID */
  constructor(config: AppConfig) {
    super();
    this.keys = resolveVapidKeys(config);
  }

  get publicKey(): string | null {
    return this.keys?.publicKey ?? null;
  }

  async send(device: PushDevice, message: PushMessage): Promise<PushOutcome> {
    if (!this.keys) throw new ApiException(503, NOTIFY_MESSAGES.pushOff);
    try {
      await sendNotification({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } }, JSON.stringify(message), {
        vapidDetails: this.keys,
        TTL: PUSH_TTL_SECONDS,
        urgency: 'high',
        timeout: PUSH_TIMEOUT_MS,
      });
      return 'sent';
    } catch (error) {
      if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) return 'gone';
      this.logger.warn(`Gửi thông báo tới ${new URL(device.endpoint).host} lỗi: ${error instanceof WebPushError ? `${error.statusCode} ${error.body}` : String(error)}`);
      throw error;
    }
  }
}
