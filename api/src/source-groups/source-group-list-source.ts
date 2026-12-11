/* Danh sách tổ hợp đọc thẳng từ database (cột theo SOURCE_GROUP_LIST_QUERY_FIELDS của shared): Tổ hợp nguồn của Kho nguồn một nhóm, của Nguồn của tôi;
   gồm cả tổ hợp nhóm khác chia sẻ cho các nhóm đó. Tìm theo tên tổ hợp, mô tả, tên nguồn, người tạo (groups() của bản mẫu).
   Cột Tệp riêng lọc theo Mất tệp, Tệp đã sửa đã ghi ở FileObject (FilesService.checkMissing chạy trước khi hỏi danh sách). */
import {
  SOURCE_EXTRACT_LABEL,
  SOURCE_EXTRACT_STATUSES,
  SOURCE_GROUP_FILES_OPTIONS,
  SOURCE_GROUP_LIST_DEFAULT_SORTING,
  SOURCE_OWNER_OPTIONS,
} from '@qlcv/shared';
import { sqlCase, type ListSource, type ListSourceField } from '../common/list-page';
import { richTextSql, userNameSql, vietnamTimeSql } from '../common/sql-text';
import { Prisma } from '../generated/prisma/client';
import { ownerTeamNameSql, teamOptionsSql } from '../sources/source-list-source';
import { tagListField } from '../tags/tag-field';
import { personalTeamId } from '../teams/personal-team';

/**
 * Tổ hợp g chia sẻ cho một trong các nhóm.
 * @param teamIds  các nhóm
 * @returns        biểu thức SQL
 */
const sharedToSql = (teamIds: readonly string[]) =>
  Prisma.sql`EXISTS (SELECT 1 FROM "SourceGroupShare" gs WHERE gs."groupId" = g.id AND gs."teamId" IN (${Prisma.join(teamIds)}))`;

/**
 * Tổ hợp g có tệp riêng thỏa điều kiện.
 * @param condition  điều kiện trên tệp f; bỏ trống: mọi tệp
 * @returns          biểu thức SQL
 */
const hasFileSql = (condition: Prisma.Sql = Prisma.sql`TRUE`) =>
  Prisma.sql`EXISTS (SELECT 1 FROM "SourceGroupFile" gf JOIN "FileObject" f ON f.id = gf."fileId" WHERE gf."groupId" = g.id AND ${condition})`;

/** Tệp mất · tệp đã sửa (mất tệp thì không tính đã sửa). */
const LOST_FILE = Prisma.sql`f."missingAt" IS NOT NULL`;
const EDITED_FILE = Prisma.sql`(f."missingAt" IS NULL AND f."changedAt" IS NOT NULL)`;

/** Tình trạng tệp riêng hiện ở ô (mất trước, rồi đã sửa, rồi có / không có tệp), như groupFilesValue của shared. */
const filesValueSql = Prisma.sql`(CASE WHEN ${hasFileSql(LOST_FILE)} THEN 'lost' WHEN ${hasFileSql(EDITED_FILE)} THEN 'edited' WHEN ${hasFileSql()} THEN 'has' ELSE 'none' END)`;

/**
 * Điều kiện lọc cột Tệp riêng (bản mẫu: Có tệp riêng tính cả tổ hợp có tệp mất, tệp đã sửa).
 * @param value  lựa chọn lọc (SOURCE_GROUP_FILES_OPTIONS)
 * @returns      biểu thức SQL
 */
function filesMatches(value: string): Prisma.Sql {
  if (value === 'has') return hasFileSql();
  if (value === 'none') return Prisma.sql`NOT ${hasFileSql()}`;
  if (value === 'lost') return hasFileSql(LOST_FILE);
  if (value === 'edited') return hasFileSql(EDITED_FILE);
  return Prisma.sql`FALSE`;
}

/**
 * Nguồn danh sách tổ hợp.
 * @param teamIds       các nhóm của danh sách (Kho nguồn: một nhóm)
 * @param viewTeamId    Kho nguồn đang xem: thêm cột lọc Thuộc, cột Tag là tag của nhóm đó · Nguồn của tôi (null): thêm cột Nhóm, cột Tag là tag của tôi
 * @param viewerId      người xem (tên nhóm cá nhân)
 * @param visibleTasks  việc t mình xem được (visibleTasksSql): cột Trích việc
 * @returns             nguồn của danh sách
 */
export function sourceGroupListSource(teamIds: readonly string[], viewTeamId: string | null, viewerId: string, visibleTasks: Prisma.Sql): ListSource {
  // Trích việc: có việc mình xem được thuộc tổ hợp
  const extractSql = Prisma.sql`(CASE WHEN EXISTS (SELECT 1 FROM "Task" t WHERE t."groupId" = g.id AND ${visibleTasks}) THEN 'done' ELSE 'new' END)`;
  const fields: ListSourceField[] = [
    { key: 'title', type: 'text', value: Prisma.sql`g.title` },
    { key: 'sourceCount', type: 'number', value: Prisma.sql`(SELECT count(*)::int FROM "SourceGroupItem" gi WHERE gi."groupId" = g.id)`, searchable: false },
    {
      key: 'extract',
      type: 'select',
      value: extractSql,
      label: sqlCase(extractSql, SOURCE_EXTRACT_LABEL),
      order: sqlCase(extractSql, Object.fromEntries(SOURCE_EXTRACT_STATUSES.map((status, index) => [status, index]))),
    },
    {
      key: 'source',
      type: 'text',
      value: Prisma.sql`(SELECT string_agg(so.title, ' · ' ORDER BY gi.position) FROM "SourceGroupItem" gi JOIN "Source" so ON so.id = gi."sourceId" WHERE gi."groupId" = g.id)`,
    },
    {
      key: 'files',
      type: 'select',
      value: filesValueSql,
      label: sqlCase(filesValueSql, Object.fromEntries(SOURCE_GROUP_FILES_OPTIONS.map((option) => [option.value, option.label]))),
      hasValue: filesMatches,
      searchable: false,
    },
    { key: 'createdBy', type: 'select', value: Prisma.sql`g."createdById"`, label: userNameSql(Prisma.sql`g."createdById"`), optionsFromData: true },
    { key: 'createdAt', type: 'datetime', value: vietnamTimeSql(Prisma.sql`g."createdAt"`) },
    tagListField({ table: 'SourceGroupTag', itemColumn: 'groupId', itemId: Prisma.sql`g.id` }, 'source', Prisma.sql`${viewTeamId ?? personalTeamId(viewerId)}`),
  ];
  if (viewTeamId === null) {
    // Nhóm: ghi nhóm sở hữu; lọc theo một nhóm khớp cả nhóm sở hữu lẫn nhóm được chia sẻ, lựa chọn là các nhóm của danh sách
    fields.push({
      key: 'team',
      type: 'select',
      value: Prisma.sql`g."teamId"`,
      label: ownerTeamNameSql(viewerId, Prisma.sql`g."teamId"`),
      hasValue: (teamId) => Prisma.sql`(g."teamId" = ${teamId} OR ${sharedToSql([teamId])})`,
      options: teamOptionsSql(teamIds),
    });
  } else {
    // Thuộc: Của nhóm / Nhóm khác chia sẻ (chỉ để lọc)
    const ownerValue = Prisma.sql`(CASE WHEN g."teamId" = ${viewTeamId} THEN ${SOURCE_OWNER_OPTIONS[0].value} ELSE ${SOURCE_OWNER_OPTIONS[1].value} END)::text`;
    fields.push({
      key: 'owner',
      type: 'select',
      value: ownerValue,
      label: sqlCase(ownerValue, Object.fromEntries(SOURCE_OWNER_OPTIONS.map((option) => [option.value, option.label]))),
      searchable: false,
    });
  }
  return {
    from: Prisma.sql`"SourceGroup" g`,
    where: teamIds.length ? Prisma.sql`(g."teamId" IN (${Prisma.join(teamIds)}) OR ${sharedToSql(teamIds)})` : Prisma.sql`FALSE`,
    id: Prisma.sql`g.id`,
    fields,
    extraSearch: [richTextSql(Prisma.sql`g.description`)],
    defaultSorting: SOURCE_GROUP_LIST_DEFAULT_SORTING,
    tieBreak: Prisma.sql`g."createdAt" DESC, g.id DESC`,
  };
}
