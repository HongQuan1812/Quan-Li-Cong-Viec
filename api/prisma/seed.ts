/* Dữ liệu mẫu cho database (chỉ dùng khi phát triển): xóa sạch rồi nạp lại. Chạy: pnpm --filter api prisma db seed.
   Dữ liệu mẫu đặt ở shared/src/seed (như Cổng xử lí đơn). */
import { SEED_USERS } from '@qlcv/shared';
import { createDatabaseAdapter } from '../src/common/database-adapter';
import { loadDevEnvFile } from '../src/config/env-file';
import { PrismaClient } from '../src/generated/prisma/client';

// Biến môi trường: .env.dev khi chạy trên máy, compose truyền vào khi chạy container
loadDevEnvFile();

const prisma = new PrismaClient({ adapter: createDatabaseAdapter(process.env.DATABASE_URL) });
try {
  // Xóa sạch (phiên đăng nhập xóa theo người dùng)
  await prisma.user.deleteMany();

  // Người dùng mẫu
  await prisma.user.createMany({ data: SEED_USERS.map((seedUser) => ({ ...seedUser })) });
  console.log(`Seed dev: ${SEED_USERS.length} người dùng.`);
} finally {
  await prisma.$disconnect();
}
