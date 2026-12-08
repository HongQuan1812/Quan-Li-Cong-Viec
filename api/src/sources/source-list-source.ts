/* Danh sách nguồn đọc thẳng từ database (cột theo SOURCE_LIST_QUERY_FIELDS của shared): Kho nguồn của một nhóm, Nguồn của tôi (mọi nhóm mình vào được Kho nguồn).
   Tìm cả trong nội dung tóm tắt (sources() của bản mẫu tìm theo tên, nội dung, chủ thể, người tạo). */
import { SOURCE_LIST_DEFAULT_SORTING, SOURCE_MESSAGES, SOURCE_TYPES, SOURCE_TYPE_LABEL } from '@qlcv/shared';
import { sqlCase, type ListSource, type ListSourceField } from '../common/list-page';
import { richTextSql, userNameSql, vietnamTimeSql } from '../common/sql-text';
import { Prisma } from '../generated/prisma/client';

/** Đuôi tệp gốc của nguồn s, in hoa (fileExtLabel của shared, trừ tệp không đuôi: NULL). */
const extensionSql = Prisma.sql`(SELECT upper(substring(f.name FROM '\\.([^.]+)$')) FROM "FileObject" f WHERE f.id = s."fileId")`;

/**
 * Nguồn danh sách nguồn.
 * @param teamIds  các nhóm của danh sách (Kho nguồn: một nhóm)
 * @param mine     Nguồn của tôi: thêm cột Nhóm
 * @returns        nguồn của danh sách
 */
export function sourceListSource(teamIds: readonly string[], mine: boolean): ListSource {
  const fields: ListSourceField[] = [
    { key: 'title', type: 'text', value: Prisma.sql`s.title` },
    {
      key: 'type',
      type: 'select',
      value: Prisma.sql`s.type::text`,
      label: sqlCase(Prisma.sql`s.type::text`, SOURCE_TYPE_LABEL),
      order: sqlCase(Prisma.sql`s.type::text`, Object.fromEntries(SOURCE_TYPES.map((type, index) => [type, index]))),
    },
    { key: 'extension', type: 'text', value: extensionSql },
    { key: 'issuer', type: 'text', value: Prisma.sql`s.issuer` },
    { key: 'date', type: 'datetime', value: vietnamTimeSql(Prisma.sql`s.date`) },
    { key: 'createdBy', type: 'select', value: Prisma.sql`s."createdById"`, label: userNameSql(Prisma.sql`s."createdById"`), optionsFromData: true },
    { key: 'createdAt', type: 'datetime', value: vietnamTimeSql(Prisma.sql`s."createdAt"`) },
  ];
  if (mine) {
    fields.push({
      key: 'team',
      type: 'select',
      value: Prisma.sql`s."teamId"`,
      label: Prisma.sql`(SELECT CASE WHEN tm.personal THEN ${SOURCE_MESSAGES.personalTeam} ELSE tm.name END FROM "Team" tm WHERE tm.id = s."teamId")`,
      optionsFromData: true,
    });
  }
  return {
    from: Prisma.sql`"Source" s`,
    where: teamIds.length ? Prisma.sql`s."teamId" IN (${Prisma.join(teamIds)})` : Prisma.sql`FALSE`,
    id: Prisma.sql`s.id`,
    fields,
    extraSearch: [richTextSql(Prisma.sql`s.summary`)],
    defaultSorting: SOURCE_LIST_DEFAULT_SORTING,
    tieBreak: Prisma.sql`s."createdAt" DESC, s.id DESC`,
  };
}
