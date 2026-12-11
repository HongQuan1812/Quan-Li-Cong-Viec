/* Bảng tin đọc thẳng từ database (cột lọc theo POST_LIST_QUERY_FIELDS của shared): thẻ Tin tức của một nhóm, Tin của tôi;
   gồm cả tin nhóm khác / cá nhân chia sẻ cho các nhóm đó. Tìm theo nội dung, người đăng, nhóm (sở hữu, được chia sẻ mà mình thấy), tên tệp (docs 11, mục Tìm, lọc).
   Luôn mới nhất ở trên, không có Sắp xếp. Ngăn Tin đã ghim: chỉ tin đã ghim, ghim sau ở trên (docs 11, mục Ghim tin). */
import { POST_ATTACH_OPTIONS, POST_NO_REACTION, POST_REACTION_OPTIONS, PREVIEW_EXTENSIONS } from '@qlcv/shared';
import { sqlCase, type ListSource, type ListSourceField } from '../common/list-page';
import { userNameSql, vietnamTimeSql } from '../common/sql-text';
import { Prisma } from '../generated/prisma/client';
import { ownerTeamNameSql, teamOptionsSql } from '../sources/source-list-source';

/**
 * Tin p chia sẻ cho một trong các nhóm.
 * @param teamIds  các nhóm
 * @returns        biểu thức SQL
 */
const sharedToSql = (teamIds: readonly string[]) =>
  Prisma.sql`EXISTS (SELECT 1 FROM "PostShare" ps WHERE ps."postId" = p.id AND ps."teamId" IN (${Prisma.join(teamIds)}))`;

/** Tệp f là ảnh (previewKindOf của shared: theo đuôi tệp). */
const IMAGE_FILE = Prisma.sql`lower(substring(f.name from '\\.([^.]+)$')) IN (${Prisma.join([...PREVIEW_EXTENSIONS.image])})`;

/**
 * Tin p có tệp đính kèm thỏa điều kiện.
 * @param condition  điều kiện trên tệp f; bỏ trống: mọi tệp
 * @returns          biểu thức SQL
 */
const hasFileSql = (condition: Prisma.Sql = Prisma.sql`TRUE`) =>
  Prisma.sql`EXISTS (SELECT 1 FROM "PostFile" pf JOIN "FileObject" f ON f.id = pf."fileId" WHERE pf."postId" = p.id AND ${condition})`;

/** Đính kèm hiện ở ô (có ảnh trước, rồi có tệp, rồi không đính kèm), như postAttachValue của shared. */
const attachValueSql = Prisma.sql`(CASE WHEN ${hasFileSql(IMAGE_FILE)} THEN 'image' WHEN ${hasFileSql()} THEN 'file' ELSE 'none' END)`;

/**
 * Điều kiện lọc cột Đính kèm: tin vừa có ảnh vừa có tệp khác khớp cả Có ảnh lẫn Có tệp.
 * @param value  lựa chọn lọc (POST_ATTACH_OPTIONS)
 * @returns      biểu thức SQL
 */
function attachMatches(value: string): Prisma.Sql {
  if (value === 'image') return hasFileSql(IMAGE_FILE);
  if (value === 'file') return hasFileSql(Prisma.sql`NOT ${IMAGE_FILE}`);
  if (value === 'none') return Prisma.sql`NOT ${hasFileSql()}`;
  return Prisma.sql`FALSE`;
}

/**
 * Nguồn bảng tin.
 * @param teamIds     các nhóm của bảng tin: thẻ Tin tức: nhóm đó · Tin của tôi: mọi nhóm mình ở (cả nhóm cá nhân)
 * @param viewTeamId  thẻ Tin tức của nhóm đang xem: lựa chọn Người đăng là thành viên nhóm · Tin của tôi (null): thêm cột Nhóm
 * @param viewerId    người xem (cảm xúc của mình, tên nhóm cá nhân)
 * @param pinned      ngăn Tin đã ghim: thẻ Tin tức: tin ghim vào nhóm đang xem · Tin của tôi: tin mình ghim riêng
 * @returns           nguồn của danh sách
 */
export function postListSource(teamIds: readonly string[], viewTeamId: string | null, viewerId: string, pinned = false): ListSource {
  const reactionSql = Prisma.sql`COALESCE((SELECT r.kind::text FROM "PostReaction" r WHERE r."postId" = p.id AND r."userId" = ${viewerId}), ${POST_NO_REACTION})`;
  const fields: ListSourceField[] = [
    {
      key: 'by',
      type: 'select',
      value: Prisma.sql`p."byId"`,
      label: userNameSql(Prisma.sql`p."byId"`),
      ...(viewTeamId === null
        ? { optionsFromData: true }
        : { options: Prisma.sql`SELECT u.id AS value, u.name AS label FROM "Member" m JOIN "User" u ON u.id = m."userId" WHERE m."teamId" = ${viewTeamId} ORDER BY u.name COLLATE "vi_list"` }),
    },
    { key: 'at', type: 'date', value: vietnamTimeSql(Prisma.sql`p.at`), searchable: false },
    {
      key: 'attach',
      type: 'select',
      value: attachValueSql,
      label: sqlCase(attachValueSql, Object.fromEntries(POST_ATTACH_OPTIONS.map((option) => [option.value, option.label]))),
      hasValue: attachMatches,
      searchable: false,
    },
    {
      key: 'reaction',
      type: 'select',
      value: reactionSql,
      label: sqlCase(reactionSql, Object.fromEntries(POST_REACTION_OPTIONS.map((option) => [option.value, option.label]))),
      searchable: false,
    },
    // Nhóm: tên nhóm sở hữu; lọc một nhóm khớp cả nhóm sở hữu lẫn nhóm được chia sẻ, lựa chọn là các nhóm mình ở và Cá nhân.
    // Thẻ Tin tức không có cột lọc này nhưng vẫn tìm theo tên nhóm sở hữu
    {
      key: 'team',
      type: 'select',
      value: Prisma.sql`p."teamId"`,
      label: ownerTeamNameSql(viewerId, Prisma.sql`p."teamId"`),
      hasValue: (teamId) => Prisma.sql`(p."teamId" = ${teamId} OR ${sharedToSql([teamId])})`,
      ...(viewTeamId === null ? { options: teamOptionsSql(teamIds) } : {}),
    },
  ];

  // Lúc ghim (ngăn Tin đã ghim): ghim vào nhóm đang xem, hoặc ghim riêng của mình
  const pinnedAtSql =
    viewTeamId === null
      ? Prisma.sql`(SELECT pin.at FROM "PostUserPin" pin WHERE pin."postId" = p.id AND pin."userId" = ${viewerId})`
      : Prisma.sql`(SELECT pin.at FROM "PostTeamPin" pin WHERE pin."postId" = p.id AND pin."teamId" = ${viewTeamId})`;
  const visibleSql = teamIds.length ? Prisma.sql`(p."teamId" IN (${Prisma.join(teamIds)}) OR ${sharedToSql(teamIds)})` : Prisma.sql`FALSE`;
  return {
    from: Prisma.sql`"Post" p`,
    where: pinned ? Prisma.sql`${visibleSql} AND ${pinnedAtSql} IS NOT NULL` : visibleSql,
    id: Prisma.sql`p.id`,
    fields,
    // Nội dung, tên tệp, tên nhóm được chia sẻ mình thấy (nhóm mình ở, nhóm công khai)
    extraSearch: [
      Prisma.sql`p.text`,
      Prisma.sql`(SELECT string_agg(f.name, ' ') FROM "PostFile" pf JOIN "FileObject" f ON f.id = pf."fileId" WHERE pf."postId" = p.id)`,
      Prisma.sql`(SELECT string_agg(tm.name, ' ') FROM "PostShare" ps JOIN "Team" tm ON tm.id = ps."teamId"
        WHERE ps."postId" = p.id AND NOT tm.personal AND (tm.visibility = 'public' OR EXISTS (SELECT 1 FROM "Member" m WHERE m."teamId" = tm.id AND m."userId" = ${viewerId})))`,
    ],
    defaultSorting: [],
    tieBreak: pinned ? Prisma.sql`${pinnedAtSql} DESC, p.id ASC` : Prisma.sql`p.at DESC, p.id DESC`,
  };
}
