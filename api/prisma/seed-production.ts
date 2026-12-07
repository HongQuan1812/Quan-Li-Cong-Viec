/* Seed bản thật: tạo Admin đầu tiên (kèm nhóm cá nhân). Không xóa dữ liệu nào, chạy lại vẫn an toàn.
   Container bản thật tự chạy mỗi lần bật / restart (api/Dockerfile), email lấy từ FIRST_ADMIN_EMAIL trong .env.prod,
   họ tên từ FIRST_ADMIN_NAME (trống thì lấy phần trước @ của email).
   Chạy tay: pnpm --filter api seed:production [email Google của Admin], bỏ trống thì lấy FIRST_ADMIN_EMAIL */
import { randomUUID } from 'node:crypto';
import { createDatabaseAdapter } from '../src/common/database-adapter';
import { loadDevEnvFile } from '../src/config/env-file';
import { PrismaClient } from '../src/generated/prisma/client';
import { createPersonalTeam } from '../src/teams/personal-team';
import { fixedProfileFieldsInput } from '../src/users/fixed-profile-fields';

// Biến môi trường: .env.dev khi chạy trên máy, compose truyền vào khi chạy container
loadDevEnvFile();

// Email Admin: tham số dòng lệnh, không có thì lấy FIRST_ADMIN_EMAIL
const adminEmail = (process.argv[2] || process.env.FIRST_ADMIN_EMAIL || '').trim().toLowerCase();
if (!adminEmail) {
  console.error('Thiếu email Admin. Đặt FIRST_ADMIN_EMAIL trong .env.prod, hoặc chạy: pnpm seed:production <email Google>');
  process.exit(1);
}
const adminName = process.env.FIRST_ADMIN_NAME?.trim() || adminEmail.split('@')[0]!;

const prisma = new PrismaClient({ adapter: createDatabaseAdapter(process.env.DATABASE_URL) });
try {
  // Chưa có: tạo · đã có mà chưa là Admin: đổi vai trò · đã là Admin: giữ nguyên
  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existing) {
    const adminId = `tk-${randomUUID()}`;
    await prisma.$transaction(async (transaction) => {
      await transaction.user.create({
        data: { id: adminId, email: adminEmail, name: adminName, role: 'admin', profileFields: { create: fixedProfileFieldsInput(adminId) } },
      });
      await createPersonalTeam(transaction, adminId);
    });
    console.log(`Admin ${adminEmail}: đã tạo.`);
  } else if (existing.role !== 'admin') {
    await prisma.user.update({ where: { id: existing.id }, data: { role: 'admin' } });
    console.log(`Admin ${adminEmail}: tài khoản đã có, đã đổi vai trò thành Admin.`);
  } else {
    console.log(`Admin ${adminEmail}: đã là Admin từ trước, giữ nguyên.`);
  }
} finally {
  await prisma.$disconnect();
}
