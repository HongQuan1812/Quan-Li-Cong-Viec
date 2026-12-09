/* Chỗ gửi thông báo đẩy của test e2e: ghi lại thông báo đã gửi, không gửi ra mạng. */
import type { PushMessage } from '@qlcv/shared';
import type { PushSubscription as PushDevice } from '../src/generated/prisma/client';
import { PushSender, type PushOutcome } from '../src/notify/push-sender';

/** Ghi lại thông báo đã gửi; outcome đặt trước kết quả của lần gửi sau. */
export class RecordingPushSender extends PushSender {
  readonly publicKey = 'BTestPublicKey_-';
  sent: { endpoint: string; message: PushMessage }[] = [];
  outcome: PushOutcome | 'error' = 'sent';

  async send(device: PushDevice, message: PushMessage): Promise<PushOutcome> {
    if (this.outcome === 'error') throw new Error('dịch vụ thông báo lỗi');
    this.sent.push({ endpoint: device.endpoint, message });
    return this.outcome;
  }
}
