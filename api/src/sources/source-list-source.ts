/* Danh sách nguồn đọc thẳng từ database (cột theo SOURCE_LIST_QUERY_FIELDS của shared): Kho nguồn của một nhóm, Nguồn của tôi (mọi nhóm mình vào được Kho nguồn);
   gồm cả nguồn nhóm khác chia sẻ cho các nhóm đó.
   Tìm cả trong nội dung tóm tắt (sources() của bản mẫu tìm theo tên, nội dung, chủ thể, người tạo, tổ hợp).
   Cột Tệp gốc: nơi lưu (Tải lên / Google Drive), lọc theo Mất tệp đã ghi ở FileObject (FilesService.checkMissing chạy trước khi hỏi danh sách). */
import {
  SOURCE_EXTRACT_LABEL,
  SOURCE_EXTRACT_STATUSES,
  SOURCE_LIST_DEFAULT_SORTING,
  SOURCE_MESSAGES,
  SOURCE_OWNER_OPTIONS,
  SOURCE_STORE_DRIVE,
  SOURCE_STORE_OPTIONS,
  SOURCE_STORE_UPLOAD,
  SOURCE_TYPES,
  SOURCE_TYPE_LABEL,
} from '@qlcv/shared';
import { sqlCase, type ListSource, type ListSourceField } from '../common/list-page';
import { richTextSql, userNameSql, vietnamTimeSql } from '../common/sql-text';
import { Prisma } from '../generated/prisma/client';
import { tagListField } from '../tags/tag-field';
import { personalTeamId } from '../teams/personal-team';

/** Đuôi tệp gốc f của nguồn, in hoa (fileExtLabel của shared, trừ tệp không đuôi: NULL). */
const extensionSql = Prisma.sql`upper(substring(f.name FROM '\\.([^.]+)$'))`;

/** Nơi lưu tệp gốc f: 'drive' / 'upload'. */
const storeSql = Prisma.sql`(CASE WHEN f."driveFileId" IS NOT NULL THEN ${SOURCE_STORE_DRIVE} ELSE ${SOURCE_STORE_UPLOAD} END)::text`;

/**
 * Điều kiện lọc cột Tệp gốc: Tải lên, Google Drive (kể cả đã mất tệp), Mất tệp, Tệp đã sửa (mất tệp thì không tính đã sửa).
 * @param value  lựa chọn lọc (SOURCE_STORE_OPTIONS)
 * @returns      biểu thức SQL
 */
function storeMatches(value: string): Prisma.Sql {
  if (value === SOURCE_STORE_UPLOAD) return Prisma.sql`f."driveFileId" IS NULL`;
  if (value === SOURCE_STORE_DRIVE) return Prisma.sql`f."driveFileId" IS NOT NULL`;
  if (value === 'lost') return Prisma.sql`f."missingAt" IS NOT NULL`;
  if (value === 'edited') return Prisma.sql`(f."missingAt" IS NULL AND f."changedAt" IS NOT NULL)`;
  return Prisma.sql`FALSE`;
}

/**
 * Nguồn chia sẻ cho một trong các nhóm.
 * @param teamIds  các nhóm
 * @returns        biểu thức SQL
 */
const sharedToSql = (teamIds: readonly string[]) =>
  Prisma.sql`EXISTS (SELECT 1 FROM "SourceShare" sh WHERE sh."sourceId" = s.id AND sh."teamId" IN (${Prisma.join(teamIds)}))`;

/**
 * Tên các tổ hợp chứa nguồn mà các nhóm của danh sách dùng được (tổ hợp của nhóm, hoặc nhóm khác chia sẻ cho).
 * @param teamIds  các nhóm của danh sách
 * @returns        biểu thức SQL; không có tổ hợp: NULL
 */
const groupTitlesSql = (teamIds: readonly string[]) =>
  teamIds.length
    ? Prisma.sql`(SELECT string_agg(g.title, ' · ' ORDER BY g."createdAt") FROM "SourceGroupItem" gi JOIN "SourceGroup" g ON g.id = gi."groupId"
        WHERE gi."sourceId" = s.id AND (g."teamId" IN (${Prisma.join(teamIds)})
          OR EXISTS (SELECT 1 FROM "SourceGroupShare" gs WHERE gs."groupId" = g.id AND gs."teamId" IN (${Prisma.join(teamIds)}))))`
    : Prisma.sql`NULL::text`;

/**
 * Tên nhóm sở hữu như ô Thuộc nhóm: nhóm cá nhân của mình "Cá nhân", của người khác "Cá nhân của <tên>". Dùng cho nguồn, tổ hợp.
 * @param viewerId    người xem
 * @param teamIdSql   cột nhóm sở hữu, vd s."teamId"
 * @returns           biểu thức SQL
 */
export const ownerTeamNameSql = (viewerId: string, teamIdSql: Prisma.Sql) =>
  Prisma.sql`(SELECT CASE WHEN NOT tm.personal THEN tm.name WHEN tm.id = ${personalTeamId(viewerId)} THEN ${SOURCE_MESSAGES.personalTeam}::text
    ELSE ${SOURCE_MESSAGES.personalTeamOf('')}::text || ${userNameSql(Prisma.sql`tm."ownerId"`)} END FROM "Team" tm WHERE tm.id = ${teamIdSql})`;

/**
 * Lựa chọn lọc cột Nhóm của Nguồn của tôi: các nhóm của danh sách, nhóm cá nhân trước.
 * @param teamIds  các nhóm của danh sách
 * @returns        câu truy vấn value, label; không có nhóm: undefined
 */
export const teamOptionsSql = (teamIds: readonly string[]) =>
  teamIds.length
    ? Prisma.sql`SELECT tm.id AS value, CASE WHEN tm.personal THEN ${SOURCE_MESSAGES.personalTeam}::text ELSE tm.name END AS label
        FROM "Team" tm WHERE tm.id IN (${Prisma.join(teamIds)}) ORDER BY tm.personal DESC, tm.name`
    : undefined;

/**
 * Nguồn danh sách nguồn.
 * @param teamIds     các nhóm của danh sách (Kho nguồn: một nhóm)
 * @param viewTeamId  Kho nguồn đang xem: thêm cột lọc Thuộc, cột Tag là tag của nhóm đó · Nguồn của tôi (null): thêm cột Nhóm, cột Tag là tag của tôi
 * @param viewerId      người xem (tên nhóm cá nhân)
 * @param visibleTasks  việc t mình xem được (visibleTasksSql): cột Trích việc
 * @returns             nguồn của danh sách
 */
export function sourceListSource(teamIds: readonly string[], viewTeamId: string | null, viewerId: string, visibleTasks: Prisma.Sql): ListSource {
  // Trích việc: có việc mình xem được gắn nguồn
  const extractSql = Prisma.sql`(CASE WHEN EXISTS (SELECT 1 FROM "TaskSource" ts JOIN "Task" t ON t.id = ts."taskId" WHERE ts."sourceId" = s.id AND ${visibleTasks})
    THEN 'done' ELSE 'new' END)`;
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
    {
      key: 'store',
      type: 'select',
      value: storeSql,
      label: sqlCase(storeSql, Object.fromEntries(SOURCE_STORE_OPTIONS.map((option) => [option.value, option.label]))),
      hasValue: storeMatches,
      searchable: false,
    },
    { key: 'issuer', type: 'text', value: Prisma.sql`s.issuer` },
    { key: 'date', type: 'datetime', value: vietnamTimeSql(Prisma.sql`s.date`) },
    {
      key: 'extract',
      type: 'select',
      value: extractSql,
      label: sqlCase(extractSql, SOURCE_EXTRACT_LABEL),
      order: sqlCase(extractSql, Object.fromEntries(SOURCE_EXTRACT_STATUSES.map((status, index) => [status, index]))),
    },
    { key: 'createdBy', type: 'select', value: Prisma.sql`s."createdById"`, label: userNameSql(Prisma.sql`s."createdById"`), optionsFromData: true },
    { key: 'createdAt', type: 'datetime', value: vietnamTimeSql(Prisma.sql`s."createdAt"`) },
    // Tổ hợp chứa nguồn: chỉ để tìm, lọc
    { key: 'group', type: 'text', value: groupTitlesSql(teamIds) },
    tagListField({ table: 'SourceTag', itemColumn: 'sourceId', itemId: Prisma.sql`s.id` }, 'source', Prisma.sql`${viewTeamId ?? personalTeamId(viewerId)}`),
  ];
  if (viewTeamId === null) {
    // Nhóm: ghi nhóm sở hữu; lọc theo một nhóm khớp cả nhóm sở hữu lẫn nhóm được chia sẻ, lựa chọn là các nhóm của danh sách
    fields.push({
      key: 'team',
      type: 'select',
      value: Prisma.sql`s."teamId"`,
      label: ownerTeamNameSql(viewerId, Prisma.sql`s."teamId"`),
      hasValue: (teamId) => Prisma.sql`(s."teamId" = ${teamId} OR ${sharedToSql([teamId])})`,
      options: teamOptionsSql(teamIds),
    });
  } else {
    // Thuộc: Của nhóm / Nhóm khác chia sẻ (chỉ để lọc)
    const ownerValue = Prisma.sql`(CASE WHEN s."teamId" = ${viewTeamId} THEN ${SOURCE_OWNER_OPTIONS[0].value} ELSE ${SOURCE_OWNER_OPTIONS[1].value} END)::text`;
    fields.push({
      key: 'owner',
      type: 'select',
      value: ownerValue,
      label: sqlCase(ownerValue, Object.fromEntries(SOURCE_OWNER_OPTIONS.map((option) => [option.value, option.label]))),
      searchable: false,
    });
  }
  return {
    from: Prisma.sql`"Source" s JOIN "FileObject" f ON f.id = s."fileId"`,
    where: teamIds.length ? Prisma.sql`(s."teamId" IN (${Prisma.join(teamIds)}) OR ${sharedToSql(teamIds)})` : Prisma.sql`FALSE`,
    id: Prisma.sql`s.id`,
    fields,
    extraSearch: [richTextSql(Prisma.sql`s.summary`)],
    defaultSorting: SOURCE_LIST_DEFAULT_SORTING,
    tieBreak: Prisma.sql`s."createdAt" DESC, s.id DESC`,
  };
}
