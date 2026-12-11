/* Cột Tag của danh sách đọc thẳng từ database (docs 04, mục Tag công việc · docs 06, mục Tag nguồn): một ô nhiều tag,
   lọc một tag là mục có tag đó, ô trống là chưa có tag; chữ để tìm là tên các tag; đếm theo từng tag (khung Tag công việc, Tag nguồn). */
import type { TagKind } from '@qlcv/shared';
import type { ListSourceField } from '../common/list-page';
import { Prisma } from '../generated/prisma/client';

/** Bảng gắn tag của một loại mục. */
export interface TagLinks {
  /** bảng gắn, vd "TaskTag" */
  table: 'TaskTag' | 'SourceTag' | 'SourceGroupTag';
  /** cột id mục trong bảng gắn, vd "taskId" */
  itemColumn: 'taskId' | 'sourceId' | 'groupId';
  /** id mục ở danh sách, vd Prisma.sql`t.id` */
  itemId: Prisma.Sql;
}

/**
 * Cột Tag: các tag của mục thuộc một danh sách tag, theo thứ tự tạo tag.
 * @param links      bảng gắn của loại mục
 * @param kind       loại tag
 * @param tagTeamId  nhóm giữ danh sách tag hiện ở trang (trang nhóm: nhóm đó; trang "của tôi": nhóm cá nhân của người xem)
 * @returns          cột
 */
export function tagListField(links: TagLinks, kind: TagKind, tagTeamId: Prisma.Sql): ListSourceField {
  // Bí danh riêng (tlk, tg) để không trùng bí danh của bảng mục (vd g của tổ hợp)
  const from = Prisma.sql`FROM ${Prisma.raw(`"${links.table}"`)} tlk JOIN "Tag" tg ON tg.id = tlk."tagId"
    WHERE tlk.${Prisma.raw(`"${links.itemColumn}"`)} = ${links.itemId} AND tg."teamId" = ${tagTeamId} AND tg.kind = ${kind}::"TagKind"`;
  return {
    key: 'tag',
    type: 'select',
    value: Prisma.sql`(SELECT tg.id ${from} ORDER BY tg."createdAt", tg.id LIMIT 1)`,
    label: Prisma.sql`(SELECT string_agg(tg.name, ', ' ORDER BY tg."createdAt", tg.id) ${from})`,
    hasValue: (tagId) => Prisma.sql`EXISTS (SELECT 1 ${from} AND tg.id = ${tagId})`,
    allValues: Prisma.sql`SELECT tg.id AS value ${from}`,
  };
}
