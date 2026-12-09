/* Nhóm API thiết bị nhận thông báo đẩy của chính người đang đăng nhập (Web Push, docs 12). */
import { Body, Controller, Delete, Get, Headers, HttpCode, Post, Put } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  NOTIFY_ENDPOINTS,
  NOTIFY_MESSAGES,
  PushDeviceBodySchema,
  PushKeyResponseSchema,
  PushSubscriptionBodySchema,
  type PushDeviceBody,
  type PushKeyResponse,
  type PushSubscriptionBody,
} from '@qlcv/shared';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { User } from '../generated/prisma/client';
import { PushService } from './push.service';

@ApiTags('notify')
@Controller()
@RequireLogin()
export class PushController {
  /** @param pushService  thiết bị, gửi thử */
  constructor(private readonly pushService: PushService) {}

  /**
   * @returns  khóa công khai VAPID để trình duyệt đăng kí
   * @throws   503 máy chủ chưa có khóa
   */
  @Get(NOTIFY_ENDPOINTS.pushKey)
  @ApiOkResponse({ schema: openApiSchemaOf(PushKeyResponseSchema) })
  publicKey(): PushKeyResponse {
    return { publicKey: this.pushService.publicKey() };
  }

  /**
   * Thiết bị này nhận thông báo của mình.
   * @throws  422 đăng kí sai dạng
   */
  @Put(NOTIFY_ENDPOINTS.pushDevices)
  @HttpCode(204)
  saveDevice(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(PushSubscriptionBodySchema, NOTIFY_MESSAGES.invalidDevice)) device: PushSubscriptionBody,
    @Headers('user-agent') userAgent: string | undefined,
  ): Promise<void> {
    return this.pushService.saveDevice(user.id, device, userAgent ?? '');
  }

  /** Thiết bị này thôi nhận thông báo của mình (đăng xuất). */
  @Delete(NOTIFY_ENDPOINTS.pushDevices)
  @HttpCode(204)
  removeDevice(@CurrentUser() user: User, @Body(new ZodValidationPipe(PushDeviceBodySchema, NOTIFY_MESSAGES.invalidDevice)) device: PushDeviceBody): Promise<void> {
    return this.pushService.removeDevice(user.id, device.endpoint);
  }

  /**
   * Máy chủ gửi một thông báo thử tới thiết bị này.
   * @throws  404 / 410 thiết bị chưa đăng kí, hết hạn · 502 dịch vụ thông báo không nhận · 503 chưa có khóa
   */
  @Post(NOTIFY_ENDPOINTS.pushTest)
  @HttpCode(204)
  sendTest(@CurrentUser() user: User, @Body(new ZodValidationPipe(PushDeviceBodySchema, NOTIFY_MESSAGES.invalidDevice)) device: PushDeviceBody): Promise<void> {
    return this.pushService.sendTest(user.id, device.endpoint);
  }
}
