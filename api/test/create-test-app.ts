/* Tạo ứng dụng NestJS cho test e2e: cùng module, cùng thiết lập như lúc chạy thật, nối database thật (Docker). */
import type { INestApplication, Type } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';

/**
 * Dựng ứng dụng để gọi bằng Supertest.
 * @param extraControllers  controller chỉ dùng trong test (vd route mẫu để thử guard quyền)
 * @param override          thay provider bằng bản của test (vd chỗ gửi Web Push không gửi ra mạng)
 * @returns  ứng dụng đã init, chưa listen; nhớ gọi app.close() sau khi test xong
 */
export async function createTestApp(
  extraControllers: Type<unknown>[] = [],
  override: (builder: TestingModuleBuilder) => TestingModuleBuilder = (builder) => builder,
): Promise<INestApplication> {
  const testingModule = await override(Test.createTestingModule({ imports: [AppModule], controllers: extraControllers })).compile();
  const app = testingModule.createNestApplication({ logger: false });
  configureApp(app);
  await app.init();
  return app;
}
