/* Dữ liệu mẫu cho database (chỉ dùng khi phát triển): xóa sạch rồi nạp lại. Chạy: pnpm --filter api prisma db seed.
   Chưa có bảng nào nên chưa nạp gì; dữ liệu mẫu dùng chung với API giả sẽ đặt ở shared/src/seed (như Cổng xử lí đơn). */
import { createDatabaseAdapter } from '../src/common/database-adapter';
import { loadDevEnvFile } from '../src/config/env-file';
import { PrismaClient } from '../src/generated/prisma/client';

// Biến môi trường: .env.dev khi chạy trên máy, compose truyền vào khi chạy container
loadDevEnvFile();

const prisma = new PrismaClient({ adapter: createDatabaseAdapter(process.env.DATABASE_URL) });
try {
  await prisma.$queryRaw`SELECT 1`;
  console.log('Seed dev: chưa có bảng nào, bỏ qua.');
} finally {
  await prisma.$disconnect();
}
