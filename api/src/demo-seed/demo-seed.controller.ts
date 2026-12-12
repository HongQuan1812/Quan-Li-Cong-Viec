/* JUST FOR DEMO: START · cả file: Khôi phục dữ liệu mẫu (nút trong menu tài khoản, docs 10), chạy lại seed dev ngay khi đang dùng.
   Chỉ chạy khi bật bản giả dev-reseed và APP_ENV=dev (seed xóa sạch database). Bản thật: 404, không có nút. */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Controller, HttpCode, Logger, Post } from '@nestjs/common';
import { ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { DEMO_SEED_ENDPOINTS, DEMO_SEED_MESSAGES } from '@qlcv/shared';
import { RequireLogin } from '../auth/require-permission.decorator';
import { ApiException } from '../common/api-exception';
import { AppConfig } from '../config/app-config';

const runFile = promisify(execFile);

@ApiTags('demo-seed')
@Controller()
@RequireLogin()
export class DemoSeedController {
  private readonly logger = new Logger(DemoSeedController.name);
  /** Lần seed đang chạy: bấm trùng lúc thì chờ chung, không chạy hai lần cùng lúc. */
  private running: Promise<void> | null = null;

  /**
   * @param appConfig  có phải bản dev, có bật bản giả không
   */
  constructor(private readonly appConfig: AppConfig) {}

  /**
   * Chạy lại seed dev (`prisma db seed`, như lúc restart api): xóa sạch rồi nạp lại dữ liệu mẫu. Mọi phiên đăng nhập bị xóa.
   * @throws  404 không phải bản dev · 500 seed lỗi
   */
  @Post(DEMO_SEED_ENDPOINTS.reseed)
  @HttpCode(204)
  @ApiNoContentResponse()
  async reseed(): Promise<void> {
    if (!this.appConfig.isDev || !this.appConfig.usesDemoApi('dev-reseed')) throw new ApiException(404, DEMO_SEED_MESSAGES[404]);
    this.running ??= this.runSeed().finally(() => {
      this.running = null;
    });
    await this.running;
  }

  /**
   * Chạy lệnh seed trong thư mục api (thư mục chạy backend).
   * @throws  500 lệnh lỗi (ghi log)
   */
  private async runSeed(): Promise<void> {
    try {
      const { stdout } = await runFile('pnpm', ['exec', 'prisma', 'db', 'seed'], { cwd: process.cwd(), timeout: 120_000 });
      this.logger.log(stdout.trim().split('\n').find((line) => line.startsWith('Seed dev')) ?? 'Seed dev xong');
    } catch (error) {
      this.logger.error(error);
      throw new ApiException(500, DEMO_SEED_MESSAGES.failed);
    }
  }
}
/* JUST FOR DEMO: END */
