/* Dữ liệu mẫu cho database (chỉ dùng khi phát triển): xóa sạch rồi nạp lại. Chạy: pnpm --filter api prisma db seed.
   Dữ liệu mẫu đặt ở shared/src/seed (như Cổng xử lí đơn). */
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  BACKUP_SCHEDULES_SEED,
  BACKUP_TARGETS_SEED,
  DEFAULT_INFO_FILE_ACCEPT,
  DEFAULT_INFO_FILE_MAX_MB,
  DEMO_DRIVE_FILES,
  SEED_DRIVE_ACCOUNTS,
  SEED_POSTS,
  SEED_PROFILES,
  SEED_SOURCE_GROUPS,
  SEED_SOURCES,
  SEED_TASKS,
  SEED_TEAMS,
  SEED_USERS,
  fileExtension,
  plainTextToRichText,
  seedMomentToVietnamTime,
  sourceTypeOf,
  taskSpanDue,
  teamNameTagKey,
  tagNameKey,
  type SeedDriveFileRef,
  type SeedMoment,
  type SeedTask,
} from '@qlcv/shared';
import { createDatabaseAdapter } from '../src/common/database-adapter';
import { DEFAULT_BACKUP_DIR, DEFAULT_UPLOAD_DIR } from '../src/config/app-config';
import { demoDrivePath } from '../src/drive/demo-drive';
import { fromVietnamTime, toVietnamTime } from '../src/common/vietnam-time';
import { loadDevEnvFile } from '../src/config/env-file';
import { Prisma, PrismaClient } from '../src/generated/prisma/client';
import { createPersonalTeam } from '../src/teams/personal-team';
import { ensureFirstAdmin, firstAdminFromEnv } from '../src/users/first-admin';

// Biến môi trường: .env.dev khi chạy trên máy, compose truyền vào khi chạy container
loadDevEnvFile();

/** Thư mục tệp tải lên (như AppConfig): seed xóa sạch rồi ghi tệp gốc của nguồn mẫu. */
const uploadDir = resolve(process.env.UPLOAD_DIR || DEFAULT_UPLOAD_DIR);
/** Thư mục sao lưu (như AppConfig): seed xóa sạch các bản đã lưu trên máy chủ (bản trên Google Drive không đụng tới). */
const backupDir = resolve(process.env.BACKUP_DIR || DEFAULT_BACKUP_DIR);
/** Tệp gốc mẫu của các nguồn mẫu: <mã tệp>.<đuôi> (dựng theo FILE_MOCK của bản mẫu). */
const SEED_FILES_DIR = join(import.meta.dirname, 'seed-files');

const prisma = new PrismaClient({ adapter: createDatabaseAdapter(process.env.DATABASE_URL) });

/**
 * Dòng gắn tag nguồn mẫu của một nguồn / tổ hợp.
 * @param tags  key tag theo nhóm (sourceTags của nhóm đó)
 * @returns     các dòng { tagId }
 */
function seedTagLinks(tags: Record<string, string[]> | undefined): { tagId: string }[] {
  return Object.entries(tags ?? {}).flatMap(([teamId, keys]) => keys.map((key) => ({ tagId: `${teamId}-${key}` })));
}

/**
 * Chép một tệp mẫu từ prisma/seed-files lên thư mục tệp của máy chủ.
 * @param id    id tệp, cũng là tên tệp trong seed-files
 * @param name  tên tệp (lấy đuôi)
 * @returns     đường dẫn tương đối trong thư mục tệp, nội dung
 */
async function storeSeedFile(id: string, name: string): Promise<{ storagePath: string; content: Buffer }> {
  const storagePath = `seed/${id}.${fileExtension(name)}`;
  const content = await readFile(join(SEED_FILES_DIR, `${id}.${fileExtension(name)}`));
  await mkdir(join(uploadDir, 'seed'), { recursive: true });
  await writeFile(join(uploadDir, storagePath), content);
  return { storagePath, content };
}

try {
  // Xóa sạch: nhóm trước (nhóm giữ người tạo, chủ nhóm), rồi người dùng (phiên đăng nhập, hồ sơ xóa theo)
  await prisma.taskSource.deleteMany();
  await prisma.task.updateMany({ where: { groupId: { not: null } }, data: { groupId: null } });
  await prisma.team.deleteMany();
  await prisma.user.deleteMany();
  await prisma.fileObject.deleteMany();
  await prisma.backupRun.deleteMany();
  await prisma.backupTarget.deleteMany();
  await prisma.backupSchedule.deleteMany();
  await rm(uploadDir, { recursive: true, force: true });
  await rm(backupDir, { recursive: true, force: true });

  // Người dùng mẫu, kèm hồ sơ Tôi (trường, giá trị theo thứ tự; giá trị kiểu Tệp kèm tệp chép từ prisma/seed-files)
  for (const seedUser of SEED_USERS) {
    const profileFiles = new Map<string, { storagePath: string; content: Buffer }>();
    for (const value of SEED_PROFILES[seedUser.id]!.flatMap((field) => field.values)) {
      if (value.file) profileFiles.set(value.id, await storeSeedFile(value.file.id, value.file.name));
    }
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
            values: {
              create: field.values.map(({ file, ...value }, valuePosition) => {
                const stored = profileFiles.get(value.id);
                return {
                  ...value,
                  position: valuePosition,
                  file:
                    file && stored
                      ? { create: { id: file.id, name: file.name, sizeBytes: stored.content.byteLength, storagePath: stored.storagePath, sha256: createHash('sha256').update(stored.content).digest('hex') } }
                      : undefined,
                };
              }),
            },
          })),
        },
      },
    });
    await createPersonalTeam(prisma, seedUser.id);
  }

  // Tài khoản Google Drive mẫu (kết nối bằng bản giả: không có refresh token)
  await prisma.driveAccount.createMany({
    data: SEED_DRIVE_ACCOUNTS.map((account) => ({ id: `da-${account.userId}-${account.email}`, userId: account.userId, googleSub: `demo:${account.email}`, email: account.email })),
  });

  // Nhóm mẫu: người tạo là chủ nhóm; id vai trò, trường thông tin, nhóm công việc ghép id nhóm, vd 't1-r2'; kèm việc chờ xử lí (lời mời, xin vào, xin rời),
  // thông tin thành viên đã điền, nhóm công việc (tạo cách nhau 1 giây cho đúng thứ tự)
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
            accept: field.kind === 'file' ? [...(field.accept ?? DEFAULT_INFO_FILE_ACCEPT)] : [],
            maxMb: field.maxMB ?? DEFAULT_INFO_FILE_MAX_MB,
            position,
          })),
        },
        tags: {
          create: (['task', 'source'] as const).flatMap((kind) =>
            ((kind === 'task' ? seedTeam.taskTags : seedTeam.sourceTags) ?? []).map((tag, position) => ({
              id: `${seedTeam.id}-${tag.key}`,
              kind,
              name: tag.name,
              nameKey: tagNameKey(tag.name),
              createdAt: new Date(fromVietnamTime(seedTeam.createdAt).getTime() + position * 1000),
            })),
          ),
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
  // Việc mẫu: thời điểm tính theo hôm nay (giờ Việt Nam), để luôn có việc Sắp tới hạn, Quá hạn
  const today = toVietnamTime(new Date()).slice(0, 10);
  const moment = (seedMoment: SeedMoment | null | undefined) => (seedMoment ? fromVietnamTime(seedMomentToVietnamTime(seedMoment, today)) : null);
  // Hạn chót: khung thời gian lặp lại thì là lúc kết thúc của lần lặp cuối, tính theo ngày seed
  const dueOf = ({ due, start, end, repeat }: SeedTask) =>
    repeat && start && end ? fromVietnamTime(taskSpanDue({ start: seedMomentToVietnamTime(start, today), end: seedMomentToVietnamTime(end, today), repeat })) : moment(due);
  // Lịch sử việc mẫu: dựng từ các mốc thời gian (như bản mẫu, như migration cong_viec_lich_su)
  const eventsOf = (seedTask: SeedTask): Prisma.TaskEventCreateWithoutTaskInput[] => {
    const event = (kind: Prisma.TaskEventCreateWithoutTaskInput['kind'], byId: string | null | undefined, at: SeedMoment | null | undefined) =>
      at ? [{ kind, at: moment(at)!, ...(byId ? { by: { connect: { id: byId } } } : {}) }] : [];
    const doers = seedTask.doers ?? [];
    // Việc đang chờ giao lại đã được giao lúc tạo (Tạo và giao), không phải việc Chờ duyệt thường
    const proposedAtFirst = seedTask.status === 'proposed' && !seedTask.regive;
    const firstKind = seedTask.ai ? 'aiPropose' : seedTask.approvedAt || proposedAtFirst ? 'propose' : seedTask.status === 'signup' ? 'createSignup' : 'createAssign';
    return [
      ...event(firstKind, seedTask.createdBy, seedTask.createdAt),
      ...event(seedTask.status === 'signup' ? 'approveSignup' : 'approveAssign', seedTask.approvedBy, seedTask.approvedAt),
      ...event('acceptFollow', seedTask.follower, seedTask.followerAcceptedAt),
      ...doers.flatMap(([userId, acceptedAt]) => event('acceptDo', userId, acceptedAt)),
      ...doers.flatMap(([userId, , finishedAt]) => event('finish', userId, finishedAt)),
      ...event('complete', seedTask.follower, seedTask.doneAt),
      ...(seedTask.reads ?? []).flatMap(([userId, at]) => event('read', userId, at)),
      ...(seedTask.registrations ?? []).flatMap(([userId, at]) => event('register', userId, at)),
    ];
  };
  for (const seedTask of SEED_TASKS) {
    // Tệp đính kèm báo cáo: chép tệp mẫu lên thư mục tệp trước, theo thứ tự báo cáo
    const reportFiles = await Promise.all(
      (seedTask.reports ?? []).map((report) =>
        Promise.all(
          (report.files ?? []).map(async (file, position) => {
            const stored = await storeSeedFile(file.id, file.name);
            const sha256 = createHash('sha256').update(stored.content).digest('hex');
            return { position, file: { create: { id: file.id, name: file.name, sizeBytes: stored.content.byteLength, storagePath: stored.storagePath, sha256 } } };
          }),
        ),
      ),
    );
    await prisma.task.create({
      data: {
        id: seedTask.id,
        teamId: seedTask.teamId,
        tags: { create: (seedTask.tags ?? []).map((tagKey) => ({ tagId: `${seedTask.teamId}-${tagKey}` })) },
        title: seedTask.title,
        content: plainTextToRichText(seedTask.content),
        status: seedTask.status,
        ai: seedTask.ai,
        createdById: seedTask.createdBy,
        createdAt: moment(seedTask.createdAt)!,
        due: dueOf(seedTask),
        start: moment(seedTask.start),
        end: moment(seedTask.end),
        allDay: seedTask.allDay ?? false,
        repeat: seedTask.repeat ?? Prisma.DbNull,
        series: seedTask.series ?? null,
        need: seedTask.need ?? null,
        closeAt: moment(seedTask.closeAt),
        approvedById: seedTask.approvedBy ?? null,
        approvedAt: moment(seedTask.approvedAt),
        assignedAt: moment(seedTask.assignedAt),
        followerId: seedTask.follower ?? null,
        followerAcceptedAt: moment(seedTask.followerAcceptedAt),
        doneAt: moment(seedTask.doneAt),
        doers: {
          create: (seedTask.doers ?? []).map(([userId, acceptedAt, finishedAt], position) => ({ userId, acceptedAt: moment(acceptedAt), finishedAt: moment(finishedAt), position })),
        },
        events: { create: eventsOf(seedTask) },
        reports: {
          create: (seedTask.reports ?? []).map((report, index) => ({ byId: report.by, at: moment(report.at)!, content: report.content, files: { create: reportFiles[index]! } })),
        },
        registrations: { create: (seedTask.registrations ?? []).map(([userId, at]) => ({ userId, at: moment(at)! })) },
        reads: { create: (seedTask.reads ?? []).map(([userId, at]) => ({ userId, at: moment(at)! })) },
      },
    });
    // Lần giao lại đang chờ, kèm dòng Về Chờ duyệt ở Lịch sử
    if (seedTask.regive) {
      const regiveAt = moment(seedTask.regive.at)!;
      await prisma.taskRegive.create({
        data: {
          taskId: seedTask.id,
          at: regiveAt,
          gone: { create: seedTask.regive.gone.map(([userId, role], position) => ({ userId, role, position })) },
          event: { create: { taskId: seedTask.id, kind: 'sendBack', at: regiveAt } },
        },
      });
    }
  }
  /* JUST FOR DEMO: START · Drive mẫu của bản giả dev-google-drive: chép nội dung tệp Drive mẫu lên thư mục tệp của máy chủ (demo-drive/). Bản thật: tệp nằm trên Google Drive */
  const demoDriveSizes = new Map<string, number>();
  for (const demoFile of DEMO_DRIVE_FILES) {
    if (!demoFile.content) continue;
    const content = await readFile(join(SEED_FILES_DIR, demoFile.content));
    await mkdir(join(uploadDir, 'demo-drive'), { recursive: true });
    await writeFile(join(uploadDir, demoDrivePath(demoFile)), content);
    demoDriveSizes.set(demoFile.id, content.byteLength);
  }
  /* JUST FOR DEMO: END */

  // Nguồn mẫu: tệp gốc chép từ prisma/seed-files (tệp thật theo nội dung mô phỏng của bản mẫu); s10 mất tệp (không có tệp, không ghi lên ổ đĩa), s11 tệp đã sửa (mã băm khác lúc tải lên).
  // sd1, sd2: tệp trên Drive mẫu (như kết quả lần đọc gần nhất): sd1 Drive báo sửa sau lần sửa lúc chọn (Tệp đã sửa), sd2 tệp đã xóa khỏi Drive (Mất tệp)
  /**
   * Dữ liệu dòng tệp của một tệp trên Drive mẫu, như kết quả lần đọc gần nhất: Drive sửa sau lần sửa lúc chọn thì Tệp đã sửa; missing: đã xóa khỏi Drive (Mất tệp).
   * @param file   tệp mẫu (id, tên, cỡ khi đã mất, missing)
   * @param drive  tệp trên Drive mẫu
   * @param at     lúc chọn tệp (thêm nguồn / tổ hợp / tin)
   * @returns      dữ liệu tạo FileObject
   */
  const seedDriveFile = (file: { id: string; name: string; size?: number; missing?: true }, drive: SeedDriveFileRef, at: Date): Prisma.FileObjectCreateInput => {
    const demoFile = DEMO_DRIVE_FILES.find((one) => one.id === drive.fileId)!;
    const pickedAt = fromVietnamTime(drive.modifiedAt);
    const driveModifiedAt = fromVietnamTime(demoFile.modifiedAt);
    return {
      id: file.id,
      name: file.name,
      sizeBytes: file.size ?? demoDriveSizes.get(demoFile.id) ?? 0,
      uploadedAt: at,
      missingAt: file.missing ? at : null,
      changedAt: !file.missing && driveModifiedAt > pickedAt ? driveModifiedAt : null,
      driveFileId: demoFile.id,
      driveUserId: drive.userId,
      driveGoogleSub: `demo:${drive.email}`,
      driveEmail: drive.email,
      driveMimeType: demoFile.mimeType,
      driveModifiedAt: pickedAt,
      driveWebViewLink: `https://drive.google.com/file/d/${demoFile.id}/view`,
      driveLostReason: file.missing ? 'deleted' : null,
    };
  };
  for (const seedSource of SEED_SOURCES.filter((one) => one.file.drive)) {
    const { drive, ...file } = seedSource.file;
    await prisma.fileObject.create({ data: seedDriveFile(file, drive!, fromVietnamTime(seedSource.createdAt)) });
  }
  for (const seedSource of SEED_SOURCES) {
    const driveFile = seedSource.file.drive ? { connect: { id: seedSource.file.id } } : null;
    const { storagePath, content } = driveFile
      ? { storagePath: null, content: Buffer.alloc(0) }
      : seedSource.file.missing
      ? { storagePath: `seed/${seedSource.file.id}.${fileExtension(seedSource.file.name)}`, content: Buffer.alloc(0) }
      : await storeSeedFile(seedSource.file.id, seedSource.file.name);
    await prisma.source.create({
      data: {
        id: seedSource.id,
        team: { connect: { id: seedSource.teamId } },
        title: seedSource.title,
        type: sourceTypeOf(seedSource.file.name)!,
        issuer: seedSource.issuer,
        date: fromVietnamTime(seedSource.date),
        summary: plainTextToRichText(seedSource.summary),
        transcript: seedSource.transcript ?? null,
        file: driveFile ?? {
          create: {
            id: seedSource.file.id,
            name: seedSource.file.name,
            sizeBytes: seedSource.file.size ?? content.byteLength,
            storagePath,
            sha256: seedSource.file.changed ? 'tep-da-sua' : createHash('sha256').update(content).digest('hex'),
            changedAt: seedSource.file.changed ? fromVietnamTime('2026-11-26T09:12') : null,
            uploadedAt: fromVietnamTime(seedSource.createdAt),
          },
        },
        createdBy: { connect: { id: seedSource.createdBy } },
        createdAt: fromVietnamTime(seedSource.createdAt),
        shares: { create: (seedSource.sharedWith ?? []).map((teamId) => ({ teamId })) },
        tags: { create: seedTagLinks(seedSource.tags) },
      },
    });
  }

  // Tổ hợp mẫu: nguồn đưa vào lúc tạo tổ hợp, bởi người tạo; tệp riêng tf1 của g4 đã mất (không ghi lên ổ đĩa), dg5 trên Drive mẫu
  for (const seedGroup of SEED_SOURCE_GROUPS) {
    const createdAt = fromVietnamTime(seedGroup.createdAt);
    await prisma.sourceGroup.create({
      data: {
        id: seedGroup.id,
        team: { connect: { id: seedGroup.teamId } },
        title: seedGroup.title,
        description: plainTextToRichText(seedGroup.description),
        createdBy: { connect: { id: seedGroup.createdBy } },
        createdAt,
        items: { create: seedGroup.sources.map((sourceId, position) => ({ sourceId, position, addedAt: createdAt, addedById: seedGroup.createdBy })) },
        tags: { create: seedTagLinks(seedGroup.tags) },
        files: {
          create: (seedGroup.files ?? []).map((file, position) => ({
            position,
            addedAt: createdAt,
            addedBy: { connect: { id: seedGroup.createdBy } },
            file: {
              create: file.drive
                ? seedDriveFile(file, file.drive, createdAt)
                : { id: file.id, name: file.name, sizeBytes: file.size ?? 0, storagePath: `seed/${file.id}.${fileExtension(file.name)}`, sha256: '', uploadedAt: createdAt },
            },
          })),
        },
      },
    });
  }
  // Việc thuộc tổ hợp: chọn tổ hợp lúc thêm việc, bởi người thêm việc
  for (const seedTask of SEED_TASKS.filter((one) => one.group)) {
    await prisma.task.update({ where: { id: seedTask.id }, data: { groupId: seedTask.group, groupLinkedAt: moment(seedTask.createdAt)!, groupLinkedById: seedTask.createdBy } });
  }

  // Nguồn gắn với việc: gắn lúc thêm việc, người gắn là người thêm việc (việc AI đề xuất: không có)
  await prisma.taskSource.createMany({
    data: SEED_TASKS.flatMap((seedTask) =>
      (seedTask.sources ?? []).map((sourceId) => ({ taskId: seedTask.id, sourceId, linkedAt: moment(seedTask.createdAt)!, linkedById: seedTask.createdBy })),
    ),
  });

  // Đoạn trích mẫu: thêm lúc thêm việc (cách nhau 1 ms để giữ thứ tự của seed), bởi người thêm việc (việc AI đề xuất: AI trích); id c1, c2…
  const seedCites = SEED_TASKS.flatMap((seedTask) =>
    (seedTask.cites ?? []).map((seedCite, position) => ({
      taskId: seedTask.id,
      fileId: seedCite.file,
      place: seedCite.place,
      text: seedCite.text,
      byId: seedTask.createdBy,
      ai: seedTask.ai,
      at: new Date(moment(seedTask.createdAt)!.getTime() + position),
    })),
  );
  await prisma.taskCite.createMany({ data: seedCites.map((cite, index) => ({ id: `c${index + 1}`, ...cite })) });

  // Tin mẫu: tệp đính kèm chép từ prisma/seed-files (tệp đã mất: không chép, như tf1 của g4; tệp Drive: trên Drive mẫu); cảm xúc thả sau lúc đăng, theo thứ tự
  for (const seedPost of SEED_POSTS) {
    const postedAt = moment(seedPost.at)!;
    const files = await Promise.all(
      seedPost.files.map(async (file, position) => {
        if (file.drive) return { position, file: { create: seedDriveFile(file, file.drive, postedAt) } };
        if (file.missing) {
          const storagePath = `seed/${file.id}.${fileExtension(file.name)}`;
          return { position, file: { create: { id: file.id, name: file.name, sizeBytes: file.size ?? 0, storagePath, sha256: '', uploadedAt: postedAt } } };
        }
        const stored = await storeSeedFile(file.id, file.name);
        const sha256 = createHash('sha256').update(stored.content).digest('hex');
        return { position, file: { create: { id: file.id, name: file.name, sizeBytes: stored.content.byteLength, storagePath: stored.storagePath, sha256, uploadedAt: postedAt } } };
      }),
    );
    await prisma.post.create({
      data: {
        id: seedPost.id,
        team: { connect: { id: seedPost.teamId } },
        by: { connect: { id: seedPost.by } },
        at: postedAt,
        text: seedPost.text,
        shares: { create: seedPost.shared.map((teamId) => ({ teamId })) },
        files: { create: files },
        reactions: { create: seedPost.reactions.map(([userId, kind], index) => ({ userId, kind, at: new Date(postedAt.getTime() + (index + 1) * 60_000) })) },
        // Thả cảm xúc là đã xem (docs 11)
        reads: { create: seedPost.reactions.map(([userId], index) => ({ userId, at: new Date(postedAt.getTime() + (index + 1) * 60_000) })) },
      },
    });
  }

  // Sao lưu: nơi lưu trên máy chủ, lịch hằng ngày (tắt sẵn)
  await prisma.backupTarget.createMany({ data: [...BACKUP_TARGETS_SEED] });
  await prisma.backupSchedule.createMany({ data: BACKUP_SCHEDULES_SEED.map((schedule) => ({ ...schedule, targetIds: [...schedule.targetIds] })) });

  // Việc thêm sau tiếp số sau việc mẫu cuối cùng
  await prisma.$executeRaw`SELECT setval(pg_get_serial_sequence('"Task"', 'id'), (SELECT MAX(id) FROM "Task"))`;
  // Admin đầu tiên (FIRST_ADMIN_EMAIL trong .env.dev, như bản thật): đăng nhập Google bằng email này là vào thẳng với vai Admin
  const firstAdmin = firstAdminFromEnv();
  if (firstAdmin.email) console.log(await ensureFirstAdmin(prisma, firstAdmin.email, firstAdmin.name));

  console.log(`Seed dev: ${SEED_USERS.length} người dùng, kèm hồ sơ, nhóm cá nhân; ${SEED_TEAMS.length} nhóm; ${SEED_TASKS.length} việc; ${SEED_SOURCES.length} nguồn; ${SEED_SOURCE_GROUPS.length} tổ hợp; ${SEED_POSTS.length} tin.`);
} finally {
  await prisma.$disconnect();
}
