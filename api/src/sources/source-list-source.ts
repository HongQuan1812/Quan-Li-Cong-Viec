/* Danh sách nguồn đọc thẳng từ database (cột theo SOURCE_LIST_QUERY_FIELDS của shared): Kho nguồn của một nhóm, Nguồn của tôi (mọi nhóm mình vào được Kho nguồn).
   Tìm cả trong nội dung tóm tắt (sources() của bản mẫu tìm theo tên, nội dung, chủ thể, người tạo).
   Cột Tệp gốc lọc theo Mất tệp đã ghi ở FileObject (FilesService.checkMissing chạy trước khi hỏi danh sách). */
import { SOURCE_LIST_DEFAULT_SORTING, SOURCE_MESSAGES, SOURCE_STORE_OPTIONS, SOURCE_STORE_UPLOAD, SOURCE_TYPES, SOURCE_TYPE_LABEL } from '@qlcv/shared';
import { sqlCase, type ListSource, type ListSourceField } from '../common/list-page';
import { richTextSql, userNameSql, vietnamTimeSql } from '../common/sql-text';
import { Prisma } from '../generated/prisma/client';

/** Đuôi tệp gốc f của nguồn, in hoa (fileExtLabel của shared, trừ tệp không đuôi: NULL). */
const extensionSql = Prisma.sql`upper(substring(f.name FROM '\\.([^.]+)$'))`;

/**
 * Điều kiện lọc cột Tệp gốc: Tải lên (kể cả đã mất tệp), Mất tệp, Tệp đã sửa (mất tệp thì không tính đã sửa).
 * @param value  lựa chọn lọc (SOURCE_STORE_OPTIONS)
 * @returns      biểu thức SQL
 */
function storeMatches(value: string): Prisma.Sql {
  if (value === SOURCE_STORE_UPLOAD) return Prisma.sql`TRUE`;
  if (value === 'lost') return Prisma.sql`f."missingAt" IS NOT NULL`;
  if (value === 'edited') return Prisma.sql`(f."missingAt" IS NULL AND f."changedAt" IS NOT NULL)`;
  return Prisma.sql`FALSE`;
}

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
    { key: 'store', type: 'select', value: Prisma.sql`${SOURCE_STORE_UPLOAD}::text`, label: Prisma.sql`${SOURCE_STORE_OPTIONS[0].label}::text`, hasValue: storeMatches, searchable: false },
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
    from: Prisma.sql`"Source" s JOIN "FileObject" f ON f.id = s."fileId"`,
    where: teamIds.length ? Prisma.sql`s."teamId" IN (${Prisma.join(teamIds)})` : Prisma.sql`FALSE`,
    id: Prisma.sql`s.id`,
    fields,
    extraSearch: [richTextSql(Prisma.sql`s.summary`)],
    defaultSorting: SOURCE_LIST_DEFAULT_SORTING,
    tieBreak: Prisma.sql`s."createdAt" DESC, s.id DESC`,
  };
}
