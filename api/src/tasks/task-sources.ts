/* Ô Nguồn của form việc (docs 04, 06): kiểm các nguồn / tổ hợp gắn với việc, tệp riêng của việc, đổi danh sách nguồn của việc.
   Mỗi việc chỉ có một trong ba: một nguồn riêng lẻ, một tổ hợp, một tệp riêng.
   Nguồn, tổ hợp dùng được: của nhóm của việc hoặc nhóm khác chia sẻ cho nhóm đó; việc cá nhân: ở Nguồn của tôi (sourceViewFrom).
   Việc thuộc tổ hợp: nguồn của việc là các nguồn của tổ hợp, theo thứ tự trong tổ hợp.
   Cần quyền xem nguồn ở nhóm của việc (Thêm việc + Xem nguồn, docs 03). Nguồn đã gắn từ trước thì giữ, không kiểm lại (vd nhóm sở hữu đã thôi chia sẻ). */
import { TASK_MESSAGES, canSources, sourceFileError, type TaskFileInput, type TeamAccess } from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import type { PrismaService } from '../common/prisma.service';
import type { DriveFilesService } from '../drive/drive-files.service';
import { newFileChoice, type NewFile, type UploadedFile } from '../files/files.service';
import type { Prisma } from '../generated/prisma/client';
import { accessByTeamOf, sourceViewFrom } from '../sources/source-access';

/**
 * Kiểm các nguồn mới gắn vào việc.
 * @param prisma     kết nối database
 * @param teamId     nhóm của việc
 * @param access     quyền của người gắn ở nhóm của việc
 * @param userId     người gắn
 * @param sourceIds  các nguồn chọn ở form
 * @param kept       các nguồn việc đang gắn (sửa việc): giữ, không kiểm lại
 * @returns          các nguồn của việc, bỏ trùng, theo thứ tự chọn
 * @throws           ApiException 403 gắn nguồn mới mà không có quyền xem nguồn ở nhóm · 422 nguồn không có, hoặc nhóm của việc không dùng được
 */
export async function checkTaskSources(
  prisma: PrismaService,
  teamId: string,
  access: TeamAccess,
  userId: string,
  sourceIds: readonly string[],
  kept: readonly string[] = [],
): Promise<string[]> {
  const chosen = [...new Set(sourceIds)];
  const added = chosen.filter((sourceId) => !kept.includes(sourceId));
  if (!added.length) return chosen;
  if (!canSources(access)) throw new ApiException(403, TASK_MESSAGES.sourceForbidden);

  // Việc của nhóm: nguồn của nhóm hoặc chia sẻ cho nhóm; việc cá nhân: nguồn mình xem được ở bất kì nhóm nào
  const rows = await prisma.source.findMany({ where: { id: { in: added } }, select: { id: true, teamId: true, shares: { select: { teamId: true } } } });
  const accessByTeam = access.personal ? await accessByTeamOf(prisma, userId) : null;
  if (rows.length !== added.length || !rows.every((row) => sourceUsableByTask(teamId, accessByTeam, { teamId: row.teamId, shares: row.shares.map((share) => share.teamId) }))) throw new ApiException(422, TASK_MESSAGES.sourceNotAllowed);
  return chosen;
}

/** Nguồn, tổ hợp của việc sau khi kiểm: id các nguồn theo thứ tự; tổ hợp (không thuộc tổ hợp: null). */
export interface CheckedTaskSources {
  sourceIds: string[];
  groupId: string | null;
}

/**
 * Kiểm ô Nguồn của form việc: một tổ hợp (nguồn của việc là các nguồn của tổ hợp), hoặc nguồn riêng lẻ (checkTaskSources).
 * @param prisma   kết nối database
 * @param teamId   nhóm của việc
 * @param access   quyền của người gắn ở nhóm của việc
 * @param userId   người gắn
 * @param chosen   ô Nguồn: nguồn riêng lẻ, tổ hợp
 * @param current  sửa việc: nguồn, tổ hợp đang có (giữ, không kiểm lại); thêm việc: không có
 * @returns        nguồn, tổ hợp của việc
 * @throws         ApiException 403 gắn mới mà không có quyền xem nguồn ở nhóm · 422 nguồn / tổ hợp không có, hoặc nhóm của việc không dùng được
 */
export async function checkTaskSourceChoice(
  prisma: PrismaService,
  teamId: string,
  access: TeamAccess,
  userId: string,
  chosen: { sourceIds: readonly string[]; groupId: string | null },
  current: CheckedTaskSources = { sourceIds: [], groupId: null },
): Promise<CheckedTaskSources> {
  if (!chosen.groupId) return { sourceIds: await checkTaskSources(prisma, teamId, access, userId, chosen.sourceIds, current.sourceIds), groupId: null };
  if (chosen.groupId === current.groupId) return current;
  if (!canSources(access)) throw new ApiException(403, TASK_MESSAGES.sourceForbidden);

  // Tổ hợp của nhóm hoặc chia sẻ cho nhóm; việc cá nhân: tổ hợp mình xem được ở bất kì nhóm nào
  const group = await prisma.sourceGroup.findUnique({
    where: { id: chosen.groupId },
    select: { teamId: true, shares: { select: { teamId: true } }, items: { select: { sourceId: true }, orderBy: { position: 'asc' } } },
  });
  const accessByTeam = access.personal ? await accessByTeamOf(prisma, userId) : null;
  if (!group || !sourceUsableByTask(teamId, accessByTeam, { teamId: group.teamId, shares: group.shares.map((share) => share.teamId) })) {
    throw new ApiException(422, TASK_MESSAGES.groupNotAllowed);
  }
  return { sourceIds: group.items.map((item) => item.sourceId), groupId: chosen.groupId };
}

/**
 * Việc của một nhóm dùng được nguồn / tổ hợp không: của nhóm hoặc chia sẻ cho nhóm; việc cá nhân: mình xem được ở bất kì nhóm nào.
 * @param teamId        nhóm của việc
 * @param accessByTeam  việc cá nhân: quyền của mình ở mọi nhóm; việc của nhóm: null
 * @param source        nguồn / tổ hợp: nhóm sở hữu, các nhóm được chia sẻ
 * @returns             true nếu dùng được
 */
export function sourceUsableByTask(teamId: string, accessByTeam: ReadonlyMap<string, TeamAccess> | null, source: { teamId: string; shares: readonly string[] }): boolean {
  if (accessByTeam) return !!sourceViewFrom(accessByTeam, source.teamId, source.shares);
  return source.teamId === teamId || source.shares.includes(teamId);
}

/**
 * Dòng TaskSource của các nguồn mới gắn (thêm việc, sửa việc).
 * @param sourceIds  các nguồn mới
 * @param userId     người gắn
 * @param at         lúc gắn
 * @returns          dữ liệu tạo dòng (không kèm việc); lúc gắn cách nhau 1 ms để giữ thứ tự chọn (nguồn đầu hiện ở dòng việc)
 */
export const taskSourceLinks = (sourceIds: readonly string[], userId: string, at: Date): Prisma.TaskSourceCreateManyTaskInput[] =>
  sourceIds.map((sourceId, index) => ({ sourceId, linkedById: userId, linkedAt: new Date(at.getTime() + index) }));

/** Thẻ Tệp riêng sau khi kiểm: giữ tệp đang có · tệp mới (lưu cùng việc) · không có tệp riêng (newFile null). */
export type CheckedTaskFile = { keep: true } | { keep: false; newFile: NewFile | null };

/**
 * Kiểm thẻ Tệp riêng của ô Nguồn: một trong ba với nguồn riêng lẻ, tổ hợp; tệp tải lên phải đi cùng kind 'upload'; tệp mới cần quyền xem nguồn ở nhóm của việc,
 * đúng định dạng, cỡ như tệp gốc; tệp Drive kiểm bằng token của chính người gửi.
 * @param driveFiles  kiểm tệp chọn trên Drive
 * @param access      quyền của người gửi ở nhóm của việc
 * @param userId      người gửi
 * @param chosen      ô Nguồn: nguồn riêng lẻ, tổ hợp, tệp riêng
 * @param upload      tệp tải lên (trường 'file' của multipart); không gửi: null
 * @param hasFile     việc đang có tệp riêng (sửa việc); thêm việc: false
 * @returns           giữ / tệp mới / không có
 * @throws            ApiException 422 gửi cùng nguồn, tổ hợp, giữ khi chưa có tệp, thiếu / thừa tệp tải lên, tệp sai định dạng, quá cỡ, tệp Drive không đọc được ·
 *                    403 thêm tệp mà không có quyền xem nguồn ở nhóm · 502 Google lỗi
 */
export async function checkTaskFile(
  driveFiles: DriveFilesService,
  access: TeamAccess,
  userId: string,
  chosen: { sourceIds: readonly string[]; groupId: string | null; file: TaskFileInput | null },
  upload: UploadedFile | null,
  hasFile: boolean,
): Promise<CheckedTaskFile> {
  const { file } = chosen;
  const invalid = () => new ApiException(422, TASK_MESSAGES.fileChoiceInvalid);
  if (!!upload !== (file?.kind === 'upload')) throw invalid();
  if (!file) return { keep: false, newFile: null };
  if (chosen.sourceIds.length || chosen.groupId) throw invalid();
  if (file.kind === 'keep') {
    if (!hasFile) throw invalid();
    return { keep: true };
  }

  // Tệp mới: như gắn nguồn mới, kiểm định dạng, cỡ như tệp gốc
  if (!canSources(access)) throw new ApiException(403, TASK_MESSAGES.sourceForbidden);
  const newFile: NewFile = file.kind === 'upload' ? { upload: upload! } : { drive: await driveFiles.choose(userId, file.drive) };
  const fileError = sourceFileError(newFileChoice(newFile));
  if (fileError) throw new ApiException(422, fileError);
  return { keep: false, newFile };
}

/**
 * Xóa đoạn trích trên tệp không còn dùng được cho việc (sau khi đổi nguồn của việc, của tổ hợp): tệp không phải tệp gốc của nguồn đang gắn,
 * tệp riêng của tổ hợp của việc, tệp riêng của việc (như form việc của bản mẫu bỏ đoạn trích của nguồn đã bỏ).
 * @param prisma   kết nối database hoặc giao dịch
 * @param taskIds  các việc vừa đổi nguồn
 */
export async function removeStrayCites(prisma: Prisma.TransactionClient, taskIds: readonly number[]): Promise<void> {
  const tasks = await prisma.task.findMany({
    where: { id: { in: [...taskIds] } },
    select: { id: true, fileId: true, sources: { select: { source: { select: { fileId: true } } } }, group: { select: { files: { select: { fileId: true } } } } },
  });
  for (const task of tasks) {
    const fileIds = [
      ...task.sources.map(({ source }) => source.fileId),
      ...(task.group?.files ?? []).map((groupFile) => groupFile.fileId),
      ...(task.fileId ? [task.fileId] : []),
    ];
    await prisma.taskCite.deleteMany({ where: { taskId: task.id, fileId: { notIn: fileIds } } });
  }
}
