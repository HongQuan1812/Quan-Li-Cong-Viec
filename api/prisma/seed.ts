/* Dữ liệu mẫu cho database (chỉ dùng khi phát triển): xóa sạch rồi nạp lại. Chạy: pnpm --filter api prisma db seed.
   Dữ liệu mẫu đặt ở shared/src/seed (như Cổng xử lí đơn). */
import { SEED_PROFILES, SEED_USERS } from '@qlcv/shared';
import { createDatabaseAdapter } from '../src/common/database-adapter';
import { loadDevEnvFile } from '../src/config/env-file';
import { PrismaClient } from '../src/generated/prisma/client';

// Biến môi trường: .env.dev khi chạy trên máy, compose truyền vào khi chạy container
loadDevEnvFile();

const prisma = new PrismaClient({ adapter: createDatabaseAdapter(process.env.DATABASE_URL) });
try {
  // Xóa sạch (phiên đăng nhập, hồ sơ xóa theo người dùng)
  await prisma.user.deleteMany();

  // Người dùng mẫu, kèm hồ sơ Tôi (trường, giá trị theo thứ tự)
  for (const seedUser of SEED_USERS) {
    await prisma.user.create({
      data: {
        ...seedUser,
        profileFields: {
          create: SEED_PROFILES[seedUser.id]!.map((field, fieldPosition) => ({
            id: field.id,
            fixedKey: field.fixedKey,
            label: field.label,
            kind: field.kind,
            position: fieldPosition,
            values: { create: field.values.map((value, valuePosition) => ({ ...value, position: valuePosition })) },
          })),
        },
      },
    });
  }
  console.log(`Seed dev: ${SEED_USERS.length} người dùng, kèm hồ sơ.`);
} finally {
  await prisma.$disconnect();
}
