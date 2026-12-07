/* Dữ liệu mẫu cho database (chỉ dùng khi phát triển): xóa sạch rồi nạp lại. Chạy: pnpm --filter api prisma db seed.
   Dữ liệu mẫu đặt ở shared/src/seed (như Cổng xử lí đơn). */
import { SEED_PROFILES, SEED_TEAMS, SEED_USERS, teamNameTagKey } from '@qlcv/shared';
import { createDatabaseAdapter } from '../src/common/database-adapter';
import { fromVietnamTime } from '../src/common/vietnam-time';
import { loadDevEnvFile } from '../src/config/env-file';
import { PrismaClient } from '../src/generated/prisma/client';
import { createPersonalTeam } from '../src/teams/personal-team';

// Biến môi trường: .env.dev khi chạy trên máy, compose truyền vào khi chạy container
loadDevEnvFile();

const prisma = new PrismaClient({ adapter: createDatabaseAdapter(process.env.DATABASE_URL) });
try {
  // Xóa sạch: nhóm trước (nhóm giữ người tạo, chủ nhóm), rồi người dùng (phiên đăng nhập, hồ sơ xóa theo)
  await prisma.team.deleteMany();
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
    await createPersonalTeam(prisma, seedUser.id);
  }

  // Nhóm mẫu: người tạo là chủ nhóm; id vai trò, trường thông tin ghép id nhóm, vd 't1-r2'; kèm việc chờ xử lí (lời mời, xin vào, xin rời), thông tin thành viên đã điền
  for (const seedTeam of SEED_TEAMS) {
    const roleId = (key: string) => `${seedTeam.id}-${key}`;
    await prisma.team.create({
      data: {
        id: seedTeam.id,
        name: seedTeam.name,
        tag: seedTeam.tag,
        nameTagKey: teamNameTagKey(seedTeam.name, seedTeam.tag),
        visibility: seedTeam.visibility,
        approveIn: seedTeam.approveIn,
        approveOut: seedTeam.approveOut,
        createdById: seedTeam.createdBy,
        ownerId: seedTeam.createdBy,
        createdAt: fromVietnamTime(seedTeam.createdAt),
        roles: {
          create: seedTeam.roles.map((role, position) => ({ id: roleId(role.key), name: role.name, permissions: [...role.permissions], position })),
        },
        infoFields: {
          create: seedTeam.infoFields.map((field, position) => ({
            id: `${seedTeam.id}-${field.key}`,
            label: field.label,
            kind: field.kind,
            required: field.required,
            options: [...(field.options ?? [])],
            position,
          })),
        },
      },
    });
    await prisma.member.createMany({
      data: seedTeam.members.map(([userId, roleKey]) => ({ teamId: seedTeam.id, userId, roleId: roleId(roleKey), joinedAt: fromVietnamTime(seedTeam.createdAt) })),
    });
    await prisma.membershipRequest.createMany({
      data: seedTeam.requests.map((request) => ({
        id: request.id,
        teamId: seedTeam.id,
        userId: request.userId,
        kind: request.kind,
        invitedById: request.invitedBy ?? null,
        createdAt: fromVietnamTime(request.at),
      })),
    });
    await prisma.memberInfo.createMany({
      data: seedTeam.memberInfo.map((answer) => ({
        teamId: seedTeam.id,
        fieldId: `${seedTeam.id}-${answer.fieldKey}`,
        userId: answer.userId,
        profileValueId: answer.profileValueId,
      })),
    });
  }
  console.log(`Seed dev: ${SEED_USERS.length} người dùng, kèm hồ sơ, nhóm cá nhân; ${SEED_TEAMS.length} nhóm.`);
} finally {
  await prisma.$disconnect();
}
