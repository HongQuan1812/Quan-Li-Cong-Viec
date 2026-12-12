/* Tài khoản dùng trong test e2e: tạo tài khoản riêng của test, đăng nhập thử, xóa khi xong. Không đụng dữ liệu mẫu. */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/common/prisma.service';
import { createPersonalTeam } from '../src/teams/personal-team';
import { fixedProfileFieldsInput } from '../src/users/fixed-profile-fields';

/**
 * Đăng nhập thử (dev-login) bằng một tài khoản.
 * @param app     ứng dụng test
 * @param userId  id tài khoản
 * @returns       chuỗi Cookie gửi kèm request
 */
export async function loginAs(app: INestApplication, userId: string): Promise<string> {
  const response = await request(app.getHttpServer()).post('/api/auth/login').send({ userId }).expect(200);
  return (response.headers['set-cookie'] as unknown as string[]).map((setCookie) => setCookie.split(';')[0]).join('; ');
}

/**
 * Tạo một tài khoản mới (hai trường cố định của hồ sơ, nhóm cá nhân) như Quản lí tài khoản tạo, rồi đăng nhập thử.
 * @param app          ứng dụng test
 * @param emailPrefix  đầu email của các tài khoản test trong tệp test (để xóa khi xong)
 * @param fixedValues  SĐT, CCCD ban đầu; không có = chưa có giá trị
 * @returns            cookie và id tài khoản
 */
export async function createTestUser(
  app: INestApplication,
  emailPrefix: string,
  fixedValues: { phone?: string; cccd?: string } = {},
): Promise<{ cookie: string; userId: string }> {
  const userId = `thu-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  await app.get(PrismaService).$transaction(async (transaction) => {
    await transaction.user.create({
      data: { id: userId, email: `${emailPrefix}${userId}@gmail.com`, name: 'Người Thử Nghiệm', profileFields: { create: fixedProfileFieldsInput(userId, fixedValues) } },
    });
    await createPersonalTeam(transaction, userId);
  });
  return { cookie: await loginAs(app, userId), userId };
}

/**
 * Xóa các tài khoản test: nhóm họ tạo trước (nhóm giữ người tạo, chủ nhóm), rồi tài khoản.
 * @param app          ứng dụng test
 * @param emailPrefix  đầu email của các tài khoản test
 */
export async function deleteTestUsers(app: INestApplication, emailPrefix: string): Promise<void> {
  const prisma = app.get(PrismaService);
  const where = { email: { startsWith: emailPrefix } };
  // Xóa việc trước nhóm, như app: nguồn còn gắn với việc thì không xóa được
  const testTeams = { OR: [{ createdBy: where }, { owner: where }] };
  await prisma.task.deleteMany({ where: { team: testTeams } });
  await prisma.team.deleteMany({ where: testTeams });
  await prisma.user.deleteMany({ where });
}
