/* Seed bản thật: tạo Admin đầu tiên (kèm nhóm cá nhân); sao lưu mẫu (nơi lưu trên máy chủ, lịch 02:00 hằng ngày đang tắt) khi chưa có nơi lưu lẫn lịch nào.
   Không xóa dữ liệu nào, chạy lại vẫn an toàn.
   Container bản thật tự chạy mỗi lần bật / restart (api/Dockerfile), email lấy từ FIRST_ADMIN_EMAIL trong .env.prod,
   họ tên từ FIRST_ADMIN_NAME (trống thì lần đầu đăng nhập tự nhập ở màn Bổ sung thông tin, docs 10).
   Chạy tay: pnpm --filter api seed:production [email Google của Admin], bỏ trống thì lấy FIRST_ADMIN_EMAIL */
import { BACKUP_SCHEDULES_SEED, BACKUP_TARGETS_SEED } from '@qlcv/shared';
import { createDatabaseAdapter } from '../src/common/database-adapter';
import { loadDevEnvFile } from '../src/config/env-file';
import { PrismaClient } from '../src/generated/prisma/client';
import { createUser } from '../src/users/create-user';

// Biến môi trường: .env.dev khi chạy trên máy, compose truyền vào khi chạy container
loadDevEnvFile();

// Email Admin: tham số dòng lệnh, không có thì lấy FIRST_ADMIN_EMAIL
const adminEmail = (process.argv[2] || process.env.FIRST_ADMIN_EMAIL || '').trim().toLowerCase();
if (!adminEmail) {
  console.error('Thiếu email Admin. Đặt FIRST_ADMIN_EMAIL trong .env.prod, hoặc chạy: pnpm seed:production <email Google>');
  process.exit(1);
}
const adminName = process.env.FIRST_ADMIN_NAME?.trim() ?? '';

const prisma = new PrismaClient({ adapter: createDatabaseAdapter(process.env.DATABASE_URL) });
try {
  // Chưa có: tạo · đã có mà chưa là Admin: đổi vai trò · đã là Admin: giữ nguyên
  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existing) {
    await prisma.$transaction((transaction) => createUser(transaction, { email: adminEmail, name: adminName, role: 'admin', completed: !!adminName }));
    console.log(`Admin ${adminEmail}: đã tạo.`);
  } else if (existing.role !== 'admin') {
    await prisma.user.update({ where: { id: existing.id }, data: { role: 'admin' } });
    console.log(`Admin ${adminEmail}: tài khoản đã có, đã đổi vai trò thành Admin.`);
  } else {
    console.log(`Admin ${adminEmail}: đã là Admin từ trước, giữ nguyên.`);
  }

  // Sao lưu mẫu: chỉ khi Admin chưa có nơi lưu lẫn lịch nào (đã bỏ hết thì thôi không thêm lại vào lịch)
  const [targetCount, scheduleCount] = await Promise.all([prisma.backupTarget.count(), prisma.backupSchedule.count()]);
  if (!targetCount && !scheduleCount) {
    await prisma.backupTarget.createMany({ data: [...BACKUP_TARGETS_SEED] });
    await prisma.backupSchedule.createMany({ data: BACKUP_SCHEDULES_SEED.map((schedule) => ({ ...schedule, targetIds: [...schedule.targetIds] })) });
    console.log('Sao lưu: đã tạo nơi lưu trên máy chủ và lịch 02:00 hằng ngày (đang tắt).');
  } else {
    console.log('Sao lưu: đã có nơi lưu hoặc lịch, giữ nguyên.');
  }
} finally {
  await prisma.$disconnect();
}
