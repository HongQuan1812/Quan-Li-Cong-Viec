/* Thiết bị nhận thông báo đẩy của mỗi người (docs 12): đăng kí, thôi nhận, gửi thử. */
import { Injectable } from '@nestjs/common';
import { NOTIFY_MESSAGES, TEST_PUSH_MESSAGE, type PushMessage, type PushSubscriptionBody } from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import type { PushSubscription as PushDevice } from '../generated/prisma/client';
import { PushSender, type PushOutcome } from './push-sender';

@Injectable()
export class PushService {
  /**
   * @param prisma  đọc, ghi PushSubscription
   * @param sender  gửi thông báo qua dịch vụ của trình duyệt
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly sender: PushSender,
  ) {}

  /**
   * Khóa công khai VAPID để trình duyệt đăng kí.
   * @returns  khóa (base64url)
   * @throws   503 máy chủ chưa có khóa
   */
  publicKey(): string {
    const key = this.sender.publicKey;
    if (!key) throw new ApiException(503, NOTIFY_MESSAGES.pushOff);
    return key;
  }

  /**
   * Thiết bị này nhận thông báo của một người: chưa có thì thêm, có rồi (kể cả của người khác từng đăng nhập máy này) thì chuyển sang người này.
   * @param userId     id người dùng
   * @param device     đăng kí của trình duyệt
   * @param userAgent  trình duyệt (để nhận ra máy khi xem database)
   */
  async saveDevice(userId: string, device: PushSubscriptionBody, userAgent: string): Promise<void> {
    const columns = { userId, p256dh: device.keys.p256dh, auth: device.keys.auth, userAgent: userAgent.slice(0, 300) };
    await this.prisma.pushSubscription.upsert({ where: { endpoint: device.endpoint }, create: { endpoint: device.endpoint, ...columns }, update: columns });
  }

  /**
   * Thiết bị thôi nhận thông báo của một người (đăng xuất). Thiết bị không thuộc người này thì bỏ qua.
   * @param userId    id người dùng
   * @param endpoint  địa chỉ nhận của thiết bị
   */
  async removeDevice(userId: string, endpoint: string): Promise<void> {
    await this.prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
  }

  /**
   * Gửi thông báo thử tới một thiết bị của mình.
   * @param userId    id người dùng
   * @param endpoint  địa chỉ nhận của thiết bị
   * @throws          404 thiết bị chưa đăng kí với mình · 410 đăng kí đã hết hạn · 502 dịch vụ thông báo không nhận · 503 chưa có khóa
   */
  async sendTest(userId: string, endpoint: string): Promise<void> {
    const device = await this.prisma.pushSubscription.findFirst({ where: { userId, endpoint } });
    if (!device) throw new ApiException(404, NOTIFY_MESSAGES.deviceNotFound);
    if ((await this.deliver(device, TEST_PUSH_MESSAGE)) === 'gone') throw new ApiException(410, NOTIFY_MESSAGES.deviceNotFound);
  }

  /**
   * Gửi một thông báo tới mọi thiết bị của một người (tin theo sự việc). Thiết bị lỗi thì bỏ qua, vẫn gửi các thiết bị khác.
   * @param userId   id người nhận
   * @param message  nội dung
   * @returns        số thiết bị đã nhận
   */
  async sendToUser(userId: string, message: PushMessage): Promise<number> {
    const devices = await this.prisma.pushSubscription.findMany({ where: { userId } });
    const outcomes = await Promise.all(devices.map((device) => this.deliver(device, message).catch(() => 'failed' as const)));
    return outcomes.filter((outcome) => outcome === 'sent').length;
  }

  /**
   * Gửi một thông báo tới một thiết bị: tới được thì ghi lần cuối dùng, hết hạn thì xóa dòng.
   * @param device   dòng của thiết bị
   * @param message  nội dung
   * @returns        sent · gone
   * @throws         502 dịch vụ thông báo không nhận · 503 chưa có khóa
   */
  private async deliver(device: PushDevice, message: PushMessage): Promise<PushOutcome> {
    let outcome: PushOutcome;
    try {
      outcome = await this.sender.send(device, message);
    } catch (error) {
      if (error instanceof ApiException) throw error;
      throw new ApiException(502, NOTIFY_MESSAGES.pushFailed);
    }

    if (outcome === 'gone') await this.prisma.pushSubscription.deleteMany({ where: { id: device.id } });
    else await this.prisma.pushSubscription.update({ where: { id: device.id }, data: { lastUsedAt: new Date() } });
    return outcome;
  }
}
