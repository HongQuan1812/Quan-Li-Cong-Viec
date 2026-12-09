/* Xóa nguồn, tổ hợp (docs 06, mục Xóa): dùng chung cho Xóa nguồn, Xóa tổ hợp, Xóa nhóm (Xóa cùng nhóm).
   Ghi trong giao dịch của nơi gọi; trả về các dòng tệp đã xóa để nơi gọi xóa tệp trên ổ đĩa sau khi giao dịch xong.
   Còn việc gắn nguồn / thuộc tổ hợp thì database chặn (TaskSource, Task.groupId là NoAction): nơi gọi kiểm trước. */
import type { FileObject, Prisma } from '../generated/prisma/client';

/**
 * Xóa các nguồn: bỏ khỏi mọi tổ hợp, bỏ chia sẻ (cascade), xóa dòng tệp gốc.
 * @param transaction  giao dịch đang mở
 * @param sourceIds    các nguồn cần xóa
 * @returns            dòng tệp gốc đã xóa (xóa trên ổ đĩa sau khi giao dịch xong)
 */
export async function deleteSources(transaction: Prisma.TransactionClient, sourceIds: readonly string[]): Promise<FileObject[]> {
  if (!sourceIds.length) return [];
  const files = (await transaction.source.findMany({ where: { id: { in: [...sourceIds] } }, select: { file: true } })).map((row) => row.file);
  await transaction.source.deleteMany({ where: { id: { in: [...sourceIds] } } });
  await transaction.fileObject.deleteMany({ where: { id: { in: files.map((file) => file.id) } } });
  return files;
}

/**
 * Xóa các tổ hợp: bỏ nguồn trong tổ hợp, chia sẻ (cascade), xóa tệp riêng.
 * @param transaction  giao dịch đang mở
 * @param groupIds     các tổ hợp cần xóa
 * @returns            dòng tệp riêng đã xóa (xóa trên ổ đĩa sau khi giao dịch xong)
 */
export async function deleteGroups(transaction: Prisma.TransactionClient, groupIds: readonly string[]): Promise<FileObject[]> {
  if (!groupIds.length) return [];
  const files = (await transaction.sourceGroupFile.findMany({ where: { groupId: { in: [...groupIds] } }, select: { file: true } })).map((row) => row.file);
  await transaction.sourceGroup.deleteMany({ where: { id: { in: [...groupIds] } } });
  await transaction.fileObject.deleteMany({ where: { id: { in: files.map((file) => file.id) } } });
  return files;
}
