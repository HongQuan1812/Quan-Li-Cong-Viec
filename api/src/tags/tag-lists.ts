/* Danh sách tag của một nhóm theo loại (docs 04, mục Tag công việc): đọc, tạo, đổi tên, xóa, đổi ô Tag (form, trang mục) thành id tag.
   Hàm thuần trên Prisma, dùng chung cho TagsService (khung tag (Tag công việc, Tag nguồn), tag của tôi của một mục) và nơi lưu mục (thêm / sửa việc).
   Tên không trùng trong danh sách (khóa teamId + kind + nameKey); hai người tạo cùng tên cùng lúc thì người sau nhận lỗi trùng tên. */
import { randomUUID } from 'node:crypto';
import { TAG_MESSAGES, normalizeTagName, tagNameError, tagNameKey, type Tag, type TagInput, type TagKind } from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { Prisma } from '../generated/prisma/client';

/** Kết nối đọc, ghi (Prisma hoặc transaction). */
type Db = Prisma.TransactionClient;

/** Cột đọc của một tag. */
const TAG_COLUMNS = { id: true, name: true } as const;

/**
 * Mọi tag của một danh sách, theo thứ tự tạo.
 * @param db      kết nối
 * @param teamId  nhóm giữ danh sách (nhóm cá nhân: tag của tôi)
 * @param kind    loại tag
 * @returns       các tag
 */
export function findTags(db: Db, teamId: string, kind: TagKind): Promise<Tag[]> {
  return db.tag.findMany({ where: { teamId, kind }, select: TAG_COLUMNS, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
}

/**
 * Kiểm tag thuộc danh sách.
 * @param db      kết nối
 * @param teamId  nhóm giữ danh sách
 * @param kind    loại tag
 * @param tagId   id tag
 * @param status  mã lỗi khi không có: 404 (đường dẫn) · 422 (chọn trong body)
 * @returns       tag
 * @throws        ApiException 404 / 422
 */
export async function findTagIn(db: Db, teamId: string, kind: TagKind, tagId: string, status: 404 | 422 = 404): Promise<Tag> {
  const found = await db.tag.findFirst({ where: { id: tagId, teamId, kind }, select: TAG_COLUMNS });
  if (!found) throw new ApiException(status, status === 404 ? TAG_MESSAGES[404] : TAG_MESSAGES.notInList);
  return found;
}

/**
 * Ghi tên; hai người cùng lúc ghi trùng tên thì khóa (teamId, kind, nameKey) chặn, báo trùng tên.
 * @param write  lệnh ghi
 * @returns      tag đã ghi
 * @throws       ApiException 422 trùng tên
 */
async function writeName(write: () => Promise<Tag>): Promise<Tag> {
  try {
    return await write();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ApiException(422, TAG_MESSAGES.nameTaken);
    throw error;
  }
}

/**
 * Kiểm tên như giao diện (trống, quá dài, trùng tag khác trong danh sách).
 * @param db         kết nối
 * @param teamId     nhóm giữ danh sách
 * @param kind       loại tag
 * @param name       tên gõ vào
 * @param editingId  tag đang đổi tên; tạo mới: null
 * @returns          tên đã chuẩn hóa
 * @throws           ApiException 422
 */
async function checkName(db: Db, teamId: string, kind: TagKind, name: string, editingId: string | null): Promise<string> {
  const error = tagNameError(name, await findTags(db, teamId, kind), editingId);
  if (error) throw new ApiException(422, error);
  return normalizeTagName(name);
}

/**
 * Tạo tag (quyền đã kiểm).
 * @param db      kết nối
 * @param teamId  nhóm giữ danh sách
 * @param kind    loại tag
 * @param name    tên gõ vào
 * @returns       tag vừa tạo
 * @throws        ApiException 422 tên trống, quá dài, trùng
 */
export async function createTag(db: Db, teamId: string, kind: TagKind, name: string): Promise<Tag> {
  const normalized = await checkName(db, teamId, kind, name, null);
  return writeName(() => db.tag.create({ data: { id: `tag-${randomUUID()}`, teamId, kind, name: normalized, nameKey: tagNameKey(normalized) }, select: TAG_COLUMNS }));
}

/**
 * Đổi tên tag: mọi mục có tag đó hiện tên mới.
 * @param db      kết nối
 * @param teamId  nhóm giữ danh sách
 * @param kind    loại tag
 * @param tagId   id tag
 * @param name    tên mới
 * @returns       tag sau khi đổi
 * @throws        ApiException 404 không có trong danh sách · 422 tên trống, quá dài, trùng
 */
export async function renameTag(db: Db, teamId: string, kind: TagKind, tagId: string, name: string): Promise<Tag> {
  await findTagIn(db, teamId, kind, tagId);
  const normalized = await checkName(db, teamId, kind, name, tagId);
  return writeName(() => db.tag.update({ where: { id: tagId }, data: { name: normalized, nameKey: tagNameKey(normalized) }, select: TAG_COLUMNS }));
}

/**
 * Xóa tag: mục không bị xóa, chỉ bỏ tag đó (bảng gắn tag xóa theo).
 * @param db      kết nối
 * @param teamId  nhóm giữ danh sách
 * @param kind    loại tag
 * @param tagId   id tag
 * @throws        ApiException 404 không có trong danh sách
 */
export async function removeTag(db: Db, teamId: string, kind: TagKind, tagId: string): Promise<void> {
  await findTagIn(db, teamId, kind, tagId);
  await db.tag.delete({ where: { id: tagId } });
}

/**
 * Ô Tag (form mục, ô Tag của tôi) → id các tag, theo thứ tự chọn, bỏ trùng: chọn có sẵn thì phải thuộc danh sách;
 * gõ tên mới thì trùng tên tag đã có là gắn tag đó, không thì tạo (cần quyền sửa danh sách).
 * Gọi sau khi đã kiểm xong các ô khác, để form lỗi thì không tạo dư tag.
 * @param db       kết nối
 * @param teamId   nhóm giữ danh sách (nhóm của mục; tag của tôi: nhóm cá nhân)
 * @param kind     loại tag
 * @param inputs   các tag đã chọn (đã kiểm tên, số tag bằng tagInputsError)
 * @param canEdit  người lưu tạo được tag mới
 * @param editForbidden  câu báo khi tạo mới mà không có quyền
 * @returns        id các tag
 * @throws         ApiException 422 tag không thuộc danh sách · 403 tạo mới mà không có quyền
 */
export async function resolveTagInputs(db: Db, teamId: string, kind: TagKind, inputs: readonly TagInput[], canEdit: boolean, editForbidden: string): Promise<string[]> {
  const tagIds: string[] = [];
  for (const input of inputs) {
    let tagId: string;
    if ('id' in input) tagId = (await findTagIn(db, teamId, kind, input.id, 422)).id;
    else {
      const existing = await db.tag.findUnique({ where: { teamId_kind_nameKey: { teamId, kind, nameKey: tagNameKey(input.name) } }, select: { id: true } });
      if (existing) tagId = existing.id;
      else if (!canEdit) throw new ApiException(403, editForbidden);
      else tagId = (await createTag(db, teamId, kind, input.name)).id;
    }
    if (!tagIds.includes(tagId)) tagIds.push(tagId);
  }
  return tagIds;
}
