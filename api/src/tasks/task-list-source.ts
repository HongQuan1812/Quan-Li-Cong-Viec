/* Danh sách việc đọc ở database (list-page.ts): ai thấy việc nào, việc nằm ở nhóm nào của danh sách, các cột tìm / Sắp xếp / Lọc (TASK_LIST_QUERY_FIELDS),
   số việc chưa xong của mình ở từng nhóm (khung Theo nhóm), viết bằng SQL.
   Cùng luật với shared: canSeeTask / isMyTask (tasks--access.ts), taskListGroupOf (tasks--list.ts), taskStatusOf (tasks--status.ts); đổi luật ở shared thì sửa cả ở đây
   (test e2e của danh sách việc so hai bên). */
import {
  ORIGIN_TYPE_OPTIONS,
  SOON_DAYS,
  TASK_ORIGIN_FILE,
  TASK_ORIGIN_GROUP,
  TASK_AI_CREATOR,
  TASK_LOAD_STATUSES,
  TASK_STATUSES,
  TASK_STATUS_LABEL,
  type ListFilterGroup,
  type TaskCalendarRange,
  type TaskListGroup,
  type TaskLink,
  type TeamAccess,
  canApproveTask,
  canSeeAllTasks,
} from '@qlcv/shared';
import { Prisma } from '../generated/prisma/client';
import { sqlCase, type ListSource, type ListSourceField } from '../common/list-page';
import { richTextSql, userNameSql, vietnamTimeSql } from '../common/sql-text';
import { personalTeamId } from '../teams/personal-team';

/**
 * Biểu thức "giá trị nằm trong danh sách"; danh sách rỗng thì luôn sai.
 * @param value   biểu thức giá trị
 * @param values  các giá trị
 * @returns       biểu thức SQL
 */
const isOneOf = (value: Prisma.Sql, values: readonly string[]) => (values.length ? Prisma.sql`${value} IN (${Prisma.join(values)})` : Prisma.sql`FALSE`);

/**
 * Mình là người thực hiện của việc t.
 * @param userId  id người đang xem
 * @param extra   điều kiện thêm trên dòng người thực hiện d, vd đã báo xong
 * @returns       biểu thức SQL
 */
const isDoerSql = (userId: string, extra: Prisma.Sql = Prisma.sql`TRUE`) =>
  Prisma.sql`EXISTS (SELECT 1 FROM "TaskDoer" d WHERE d."taskId" = t.id AND d."userId" = ${userId} AND ${extra})`;

/**
 * Mình đã đăng kí / đã đọc việc t (mySignup của TaskSummary).
 * @param userId  id người đang xem
 * @returns       biểu thức SQL
 */
const registeredSql = (userId: string) => Prisma.sql`EXISTS (SELECT 1 FROM "TaskRegistration" rg WHERE rg."taskId" = t.id AND rg."userId" = ${userId})`;
const readSql = (userId: string) => Prisma.sql`EXISTS (SELECT 1 FROM "TaskRead" rd WHERE rd."taskId" = t.id AND rd."userId" = ${userId})`;

/** Việc t đang chờ giao lại (có người rời nhóm; regive của TaskSummary). */
const regiveSql = Prisma.sql`(t.status = 'proposed' AND EXISTS (SELECT 1 FROM "TaskRegive" r WHERE r."taskId" = t.id AND r."doneAt" IS NULL))`;

/**
 * Việc t thuộc Việc của tôi (isMyTask): việc Chờ duyệt mình duyệt được hoặc mình thêm (đang chờ giao lại: thêm người còn lại);
 * việc đang mở đăng kí: mọi việc ở nhóm mình; việc khác mình thực hiện, theo dõi.
 * @param userId      id người đang xem
 * @param canApprove  biểu thức: mình có quyền Duyệt và giao việc ở nhóm của việc
 * @returns           biểu thức SQL
 */
function isMyTaskSql(userId: string, canApprove: Prisma.Sql): Prisma.Sql {
  const involved = Prisma.sql`(t."followerId" = ${userId} OR ${isDoerSql(userId)})`;
  return Prisma.sql`(CASE WHEN t.status = 'proposed' THEN (${canApprove} OR (NOT t.ai AND t."createdById" = ${userId}) OR (${regiveSql} AND ${involved}))
    WHEN t.status = 'signup' THEN TRUE
    ELSE ${involved} END)`;
}

/**
 * Nhóm của việc t ở danh sách (taskListGroupOf): Cần giao lại (việc đang chờ giao lại) · Hoàn thành · Chờ duyệt ·
 * Đã đăng kí / Đã đọc / Đang mở đăng kí · Xong phần mình · Quá hạn (qua hạn chót) · Cần thực hiện.
 * @param userId  id người đang xem
 * @returns       biểu thức chữ, giá trị là TaskListGroup
 */
const listGroupSql = (userId: string) => Prisma.sql`(CASE
  WHEN ${regiveSql} THEN 'regive'
  WHEN t.status = 'done' THEN 'done' WHEN t.status = 'proposed' THEN 'pending'
  WHEN t.status = 'signup' THEN (CASE WHEN ${registeredSql(userId)} THEN 'registered' WHEN ${readSql(userId)} THEN 'read' ELSE 'signup' END)
  WHEN ${isDoerSql(userId, Prisma.sql`d."finishedAt" IS NOT NULL`)} THEN 'mine'
  WHEN t.due < now() THEN 'late' ELSE 'active' END)`;

/**
 * Các tag của việc t thuộc một danh sách tag (cột Tag), theo thứ tự tạo tag.
 * @param tagTeamId  nhóm giữ danh sách tag hiện ở trang: thẻ Phân công: nhóm của việc (t."teamId") · trang "của tôi": nhóm cá nhân của người đang xem
 * @returns          câu truy vấn con (FROM … WHERE …, chưa có SELECT)
 */
const taskTagsFromSql = (tagTeamId: Prisma.Sql) =>
  Prisma.sql`FROM "TaskTag" tt JOIN "Tag" g ON g.id = tt."tagId" WHERE tt."taskId" = t.id AND g."teamId" = ${tagTeamId} AND g.kind = 'task'`;

/**
 * Cột Tag của danh sách việc: một ô nhiều tag (lọc một tag: việc có tag đó; ô trống: chưa có tag), chữ để tìm là tên các tag.
 * @param tagTeamId  nhóm giữ danh sách tag hiện ở trang (xem taskTagsFromSql)
 * @returns          cột
 */
function tagField(tagTeamId: Prisma.Sql): ListSourceField {
  const from = taskTagsFromSql(tagTeamId);
  return {
    key: 'tag',
    type: 'select',
    value: Prisma.sql`(SELECT g.id ${from} ORDER BY g."createdAt", g.id LIMIT 1)`,
    label: Prisma.sql`(SELECT string_agg(g.name, ', ' ORDER BY g."createdAt", g.id) ${from})`,
    hasValue: (tagId) => Prisma.sql`EXISTS (SELECT 1 ${from} AND g.id = ${tagId})`,
    allValues: Prisma.sql`SELECT g.id AS value ${from}`,
  };
}


/**
 * Trạng thái hiện của việc t (taskStatusOf): so tới phút như giờ Việt Nam ở shared.
 * @returns  biểu thức chữ, giá trị là TaskStatus
 */
export const taskStatusSql = () => Prisma.sql`(CASE
  WHEN t.status IN ('proposed', 'signup') THEN t.status::text
  WHEN t.status = 'done' THEN (CASE WHEN t.due IS NOT NULL AND date_trunc('minute', t."doneAt") > date_trunc('minute', t.due) THEN 'overdone' ELSE 'ontime' END)
  WHEN t.due < date_trunc('minute', now()) THEN 'late'
  WHEN t.due <= date_trunc('minute', now()) + make_interval(days => ${SOON_DAYS}) THEN 'soon'
  ELSE t.status::text END)`;


/**
 * Người để lọc (Tạo, Theo dõi, Thực hiện, Người liên quan): thành viên các nhóm của danh sách, theo tên (peopleOpts4Filter của bản mẫu).
 * @param teamIds  các nhóm
 * @param withAi   thêm lựa chọn AI ở đầu (cột Tạo)
 * @returns        câu truy vấn các dòng value, label
 */
const peopleOptionsSql = (teamIds: readonly string[], withAi = false) => Prisma.sql`SELECT value, label FROM (
  ${withAi ? Prisma.sql`SELECT ${TASK_AI_CREATOR} AS value, 'AI' AS label, 0 AS rank UNION ALL` : Prisma.empty}
  SELECT DISTINCT u.id AS value, u.name AS label, 1 AS rank FROM "Member" m JOIN "User" u ON u.id = m."userId" WHERE ${isOneOf(Prisma.sql`m."teamId"`, teamIds)}
) people ORDER BY rank, label COLLATE "vi_list", value`;


/** Người thực hiện của việc t: id nối bằng dấu phẩy (chỉ để biết ô trống), tên theo thứ tự lúc giao (tìm kiếm). */
const doerIdsSql = Prisma.sql`(SELECT string_agg(d."userId", ',') FROM "TaskDoer" d WHERE d."taskId" = t.id)`;
const doerNamesSql = Prisma.sql`(SELECT string_agg(u.name, ', ' ORDER BY d."position") FROM "TaskDoer" d JOIN "User" u ON u.id = d."userId" WHERE d."taskId" = t.id)`;
/** Tên người đã đăng kí việc t (việc mở đăng kí), để ô tìm tìm được theo người đăng kí (calMatch của bản mẫu). */
const registrantNamesSql = Prisma.sql`(SELECT string_agg(u.name, ' ') FROM "TaskRegistration" r JOIN "User" u ON u.id = r."userId" WHERE r."taskId" = t.id)`;

/** Các nguồn gắn với việc t, nguồn gắn đầu tiên trước (nguồn hiện ở dòng việc: origin của TaskSummary). */
const taskSourcesSql = Prisma.sql`"TaskSource" ts JOIN "Source" so ON so.id = ts."sourceId" WHERE ts."taskId" = t.id`;
const TASK_SOURCE_ORDER = Prisma.sql`ts."linkedAt", ts."sourceId"`;
/** Tên tổ hợp của việc t (không thuộc tổ hợp: null). */
const groupTitleSql = Prisma.sql`(SELECT g.title FROM "SourceGroup" g WHERE g.id = t."groupId")`;
/** Tên tệp riêng của việc t (không có: null). */
const fileNameSql = Prisma.sql`(SELECT f.name FROM "FileObject" f WHERE f.id = t."fileId")`;
/** Tên tổ hợp, tệp riêng và các nguồn của việc t, tổ hợp rồi tệp riêng rồi nguồn gắn đầu tiên trước (tìm, lọc cột Nguồn; sắp xếp theo tổ hợp / tệp riêng / nguồn đầu);
    loại của nguồn gắn đầu tiên, việc thuộc tổ hợp: TASK_ORIGIN_GROUP, có tệp riêng: TASK_ORIGIN_FILE (cột Loại nguồn). */
const sourceTitlesSql = Prisma.sql`nullif(concat_ws(' · ', ${groupTitleSql}, ${fileNameSql}, (SELECT string_agg(so.title, ' · ' ORDER BY ${TASK_SOURCE_ORDER}) FROM ${taskSourcesSql})), '')`;
const originTypeSql = Prisma.sql`(CASE WHEN t."groupId" IS NOT NULL THEN ${TASK_ORIGIN_GROUP} WHEN t."fileId" IS NOT NULL THEN ${TASK_ORIGIN_FILE} ELSE (SELECT so.type::text FROM ${taskSourcesSql} ORDER BY ${TASK_SOURCE_ORDER} LIMIT 1) END)`;
/** Tên và thứ tự các lựa chọn của cột Loại nguồn: các loại nguồn, Tổ hợp, Tệp riêng (ORIGIN_TYPE_OPTIONS của shared). */
const ORIGIN_TYPE_LABEL: Record<string, string> = Object.fromEntries(ORIGIN_TYPE_OPTIONS.map((option) => [option.value, option.label]));
const ORIGIN_TYPE_ORDER = Object.fromEntries(ORIGIN_TYPE_OPTIONS.map((option, index) => [option.value, index]));

/**
 * Tên nhóm của việc t: nhóm cá nhân là "Cá nhân" (như dòng việc).
 * @returns  biểu thức chữ
 */
const teamNameSql = () => Prisma.sql`(SELECT CASE WHEN tm.personal THEN 'Cá nhân' ELSE tm.name END FROM "Team" tm WHERE tm.id = t."teamId")`;

/**
 * Nguồn danh sách việc (cột theo TASK_LIST_QUERY_FIELDS của shared, thêm cột group: nhóm của danh sách), chưa sắp xếp thì mới tạo lên trên.
 * @param where        các việc người đang xem thấy được
 * @param userId       id người đang xem
 * @param tagTeamId    nhóm giữ danh sách tag hiện ở trang (thẻ Phân công: nhóm của việc; Việc của tôi: nhóm cá nhân, tag của tôi)
 * @param teamIds      các nhóm của danh sách (người để lọc là thành viên các nhóm này)
 * @param mine         Việc của tôi: thêm cột Nhóm
 * @returns            nguồn của danh sách
 */
function taskListSource(where: Prisma.Sql, userId: string, tagTeamId: Prisma.Sql, teamIds: readonly string[], mine: boolean): ListSource {
  const people = peopleOptionsSql(teamIds);
  const status = taskStatusSql();
  const fields: ListSourceField[] = [
    { key: 'group', type: 'select', value: listGroupSql(userId) },
    { key: 'title', type: 'text', value: Prisma.sql`t.title` },
    tagField(tagTeamId),
    { key: 'source', type: 'text', value: sourceTitlesSql },
    {
      key: 'originType',
      type: 'select',
      value: originTypeSql,
      label: sqlCase(originTypeSql, ORIGIN_TYPE_LABEL),
      order: Prisma.sql`coalesce(${sqlCase(originTypeSql, ORIGIN_TYPE_ORDER)}, ${ORIGIN_TYPE_OPTIONS.length})`,
      searchable: false,
    },
    {
      key: 'createdBy',
      type: 'select',
      value: Prisma.sql`(CASE WHEN t.ai THEN ${TASK_AI_CREATOR} ELSE t."createdById" END)`,
      label: Prisma.sql`(CASE WHEN t.ai THEN 'AI' ELSE ${userNameSql(Prisma.sql`t."createdById"`)} END)`,
      options: peopleOptionsSql(teamIds, true),
    },
    { key: 'createdAt', type: 'datetime', value: vietnamTimeSql(Prisma.sql`t."createdAt"`) },
    { key: 'due', type: 'datetime', value: vietnamTimeSql(Prisma.sql`t.due`) },
    {
      key: 'status',
      type: 'select',
      value: status,
      label: sqlCase(status, TASK_STATUS_LABEL),
      order: sqlCase(status, Object.fromEntries(TASK_STATUSES.map((key, index) => [key, index]))),
    },
    { key: 'follower', type: 'select', value: Prisma.sql`t."followerId"`, label: userNameSql(Prisma.sql`t."followerId"`), options: people },
    {
      key: 'doer',
      type: 'select',
      value: doerIdsSql,
      label: doerNamesSql,
      options: people,
      hasValue: (personId) => isDoerSql(personId),
    },
    // Người liên quan: tên đã có ở hai cột trên, ô này không thêm chữ để tìm
    {
      key: 'person',
      type: 'select',
      value: Prisma.sql`coalesce(t."followerId", ${doerIdsSql})`,
      label: Prisma.sql`''`,
      options: people,
      hasValue: (personId) => Prisma.sql`(t."followerId" = ${personId} OR ${isDoerSql(personId)})`,
    },
  ];
  if (mine) fields.push({ key: 'team', type: 'select', value: Prisma.sql`t."teamId"`, label: teamNameSql(), optionsFromData: true });
  return { from: Prisma.sql`"Task" t`, where, id: Prisma.sql`t.id`, fields, extraSearch: [richTextSql(Prisma.sql`t.content`), registrantNamesSql], tieBreak: Prisma.sql`t."createdAt" DESC, t.id DESC` };
}

/**
 * Việc của một nhóm mình thấy được (thẻ Phân công; canSeeTask): có quyền Xem mọi việc thì mọi việc; không thì việc đang mở đăng kí và Việc của tôi.
 * @param teamId      id nhóm
 * @param userId      id người đang xem
 * @param seesAll     có quyền Xem mọi việc
 * @param canApprove  có quyền Duyệt và giao việc
 * @returns           nguồn của danh sách
 */
export function teamTaskListSource(teamId: string, userId: string, seesAll: boolean, canApprove: boolean): ListSource {
  const visible = seesAll ? Prisma.sql`TRUE` : Prisma.sql`(t.status = 'signup' OR ${isMyTaskSql(userId, canApprove ? Prisma.sql`TRUE` : Prisma.sql`FALSE`)})`;
  return taskListSource(Prisma.sql`t."teamId" = ${teamId} AND ${visible}`, userId, Prisma.sql`t."teamId"`, [teamId], false);
}

/**
 * Việc của tôi: ở các nhóm của mình (kể cả nhóm cá nhân), việc thuộc Việc của tôi.
 * @param userId           id người đang xem
 * @param teamIds          các nhóm mình đang ở
 * @param approveTeamIds   các nhóm mình có quyền Duyệt và giao việc
 * @returns                nguồn của danh sách
 */
export function myTaskListSource(userId: string, teamIds: readonly string[], approveTeamIds: readonly string[]): ListSource {
  return taskListSource(
    Prisma.sql`${isOneOf(Prisma.sql`t."teamId"`, teamIds)} AND ${isMyTaskSql(userId, isOneOf(Prisma.sql`t."teamId"`, approveTeamIds))}`,
    userId,
    Prisma.sql`${personalTeamId(userId)}`,
    teamIds,
    true,
  );
}

/**
 * Việc t mình thấy được ở bất kì nhóm nào của mình (canSeeTask ở nhóm của việc): nhóm có quyền Xem mọi việc thì mọi việc; nhóm khác thì việc đang mở đăng kí
 * và Việc của tôi. Dùng cho Công việc gắn nguồn này, trạng thái trích việc, Lịch sử của nguồn (việc không thấy được thì như không có, docs 03).
 * @param userId        id người đang xem
 * @param accessByTeam  quyền của mình ở mọi nhóm mình ở (kể cả nhóm cá nhân)
 * @returns             biểu thức SQL trên việc t
 */
export function visibleTasksSql(userId: string, accessByTeam: ReadonlyMap<string, TeamAccess>): Prisma.Sql {
  const teamsWhere = (keep: (access: TeamAccess) => boolean) => [...accessByTeam].filter(([, access]) => keep(access)).map(([teamId]) => teamId);
  const teamOf = Prisma.sql`t."teamId"`;
  const seesAll = isOneOf(teamOf, teamsWhere(canSeeAllTasks));
  const others = isOneOf(teamOf, teamsWhere((access) => !canSeeAllTasks(access)));
  return Prisma.sql`(${seesAll} OR (${others} AND (t.status = 'signup' OR ${isMyTaskSql(userId, isOneOf(teamOf, teamsWhere(canApproveTask)))})))`;
}

/**
 * Công việc gắn nguồn này (trang nguồn) / Công việc của tổ hợp (trang tổ hợp): việc gắn nguồn / thuộc tổ hợp mình thấy được, ở mọi nhóm của mình;
 * cột như Việc của tôi (có cột Nhóm, tag của tôi).
 * @param link          nguồn hoặc tổ hợp
 * @param userId        id người đang xem
 * @param accessByTeam  quyền của mình ở mọi nhóm mình ở
 * @returns             nguồn của danh sách
 */
export function linkedTaskListSource(link: TaskLink, userId: string, accessByTeam: ReadonlyMap<string, TeamAccess>): ListSource {
  const linked =
    'groupId' in link
      ? Prisma.sql`t."groupId" = ${link.groupId}`
      : Prisma.sql`EXISTS (SELECT 1 FROM "TaskSource" ls WHERE ls."taskId" = t.id AND ls."sourceId" = ${link.sourceId})`;
  return taskListSource(Prisma.sql`${linked} AND ${visibleTasksSql(userId, accessByTeam)}`, userId, Prisma.sql`${personalTeamId(userId)}`, [...accessByTeam.keys()], true);
}

/**
 * Bộ lọc của người dùng kèm lấy một nhóm của danh sách (tham số group). Bộ lọc đã qua parseListQuery nên lồng thêm một tầng ở đây không sao.
 * @param filters  nhóm lọc gốc của người dùng
 * @param group    nhóm của danh sách; không có: giữ nguyên
 * @returns        nhóm lọc gốc
 */
export function withListGroup(filters: ListFilterGroup, group: TaskListGroup | undefined): ListFilterGroup {
  if (!group) return filters;
  return { join: 'and', children: [{ fieldKey: 'group', operator: 'equals', value: group, from: '', to: '' }, filters] };
}

/**
 * Số việc chưa xong (Đã giao, Đang làm) một người thực hiện hoặc theo dõi ở một nhóm (cột Việc chưa xong ở bảng Thành viên; như khung Theo nhóm, không đếm việc đang mở đăng kí).
 * @param teamId  biểu thức id nhóm
 * @param userId  biểu thức id người
 * @returns       biểu thức số
 */
export const openTaskCountSql = (teamId: Prisma.Sql, userId: Prisma.Sql) => Prisma.sql`(SELECT count(*)::int FROM "Task" o
  WHERE o."teamId" = ${teamId} AND o.status IN ('assigned', 'doing')
    AND (o."followerId" = ${userId} OR EXISTS (SELECT 1 FROM "TaskDoer" od WHERE od."taskId" = o.id AND od."userId" = ${userId})))`;

/**
 * Số việc ở từng nhóm theo trạng thái hiện (khung Theo nhóm của Việc của tôi): mọi việc đang mở đăng kí, việc chưa xong mình thực hiện hoặc theo dõi (đã giao, đang làm).
 * @param db      kết nối
 * @param source  nguồn Việc của tôi
 * @param userId  id người đang xem
 * @returns       các dòng nhóm, trạng thái (một trong TASK_LOAD_STATUSES), số việc
 */
export function countTeamLoads(db: Prisma.TransactionClient, source: ListSource, userId: string) {
  return db.$queryRaw<{ teamId: string; status: (typeof TASK_LOAD_STATUSES)[number]; count: number }[]>`
    SELECT t."teamId" AS "teamId", ${taskStatusSql()} AS status, count(*)::int AS count FROM "Task" t
    WHERE ${source.where ?? Prisma.sql`TRUE`} AND (t.status = 'signup' OR (t.status IN ('assigned', 'doing') AND (t."followerId" = ${userId} OR ${isDoerSql(userId)})))
    GROUP BY 1, 2`;
}

/**
 * Nguồn danh sách việc chỉ giữ việc có thể lên lịch trong khoảng ngày (cách xem Lịch): khung thời gian chạm khoảng, hoặc hạn chót trong khoảng.
 * Nới một ngày mỗi bên (hạn chót ± 30 phút, giờ Việt Nam); trình duyệt lọc đúng bằng calendarItemsIn của shared.
 * @param source  nguồn danh sách việc
 * @param range   khoảng ngày [from, to) theo giờ Việt Nam
 * @returns       nguồn mới
 */
export function withCalendarRange(source: ListSource, range: TaskCalendarRange): ListSource {
  const dayStart = (day: string, shift: number) => Prisma.sql`((${day}::date + ${shift}::int)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')`;
  const [from, to] = [dayStart(range.from, -1), dayStart(range.to, 1)];
  const touches = Prisma.sql`(CASE WHEN t.start IS NOT NULL THEN t.start < ${to} AND t."end" >= ${from} ELSE t.due >= ${from} AND t.due < ${to} END)`;
  return { ...source, where: Prisma.sql`${source.where ?? Prisma.sql`TRUE`} AND ${touches}` };
}
