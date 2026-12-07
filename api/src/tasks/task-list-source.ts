/* Danh sách việc đọc ở database (list-page.ts): ai thấy việc nào, việc nằm ở nhóm nào của danh sách, nhóm công việc nào, viết bằng SQL.
   Cùng luật với shared: canSeeTask / isMyTask (tasks--access.ts), taskListGroupOf (tasks--list.ts); đổi luật ở shared thì sửa cả ở đây
   (test e2e của danh sách việc so hai bên). */
import { Prisma } from '../generated/prisma/client';
import type { ListSource } from '../common/list-page';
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
 * Việc t thuộc Việc của tôi (isMyTask): việc Chờ duyệt mình duyệt được hoặc mình thêm; việc khác mình thực hiện, theo dõi.
 * @param userId      id người đang xem
 * @param canApprove  biểu thức: mình có quyền Duyệt và giao việc ở nhóm của việc
 * @returns           biểu thức SQL
 */
function isMyTaskSql(userId: string, canApprove: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`(CASE WHEN t.status = 'proposed' THEN (${canApprove} OR (NOT t.ai AND t."createdById" = ${userId}))
    ELSE (t."followerId" = ${userId} OR ${isDoerSql(userId)}) END)`;
}

/**
 * Nhóm của việc t ở danh sách (taskListGroupOf): Hoàn thành · Chờ duyệt · Đang mở đăng kí · Xong phần mình · Quá hạn (qua hạn chót) · Cần thực hiện.
 * @param userId  id người đang xem
 * @returns       biểu thức chữ, giá trị là TaskListGroup
 */
const listGroupSql = (userId: string) => Prisma.sql`(CASE
  WHEN t.status = 'done' THEN 'done' WHEN t.status = 'proposed' THEN 'pending' WHEN t.status = 'signup' THEN 'signup'
  WHEN ${isDoerSql(userId, Prisma.sql`d."finishedAt" IS NOT NULL`)} THEN 'mine'
  WHEN t.due < now() THEN 'late' ELSE 'active' END)`;

/**
 * Tên nhóm công việc (chữ hiện ở ô, để tìm kiếm).
 * @param workGroupId  biểu thức id nhóm công việc
 * @returns            biểu thức chữ; không có: NULL
 */
const workGroupNameSql = (workGroupId: Prisma.Sql) => Prisma.sql`(SELECT w.name FROM "WorkGroup" w WHERE w.id = ${workGroupId})`;

/**
 * Nhóm công việc của tôi của việc t (myWorkGroup của TaskSummary): việc cá nhân lưu ở việc, việc của nhóm lưu ở TaskMyWorkGroup.
 * @param userId  id người đang xem
 * @returns       biểu thức id nhóm công việc; chưa có: NULL
 */
const myWorkGroupSql = (userId: string) => Prisma.sql`(CASE WHEN t."teamId" = ${personalTeamId(userId)} THEN t."workGroupId"
  ELSE (SELECT m."workGroupId" FROM "TaskMyWorkGroup" m WHERE m."taskId" = t.id AND m."userId" = ${userId}) END)`;

/**
 * Nguồn danh sách việc (cột theo TASK_LIST_QUERY_FIELDS của shared), mới tạo lên trên.
 * @param where        các việc người đang xem thấy được
 * @param userId       id người đang xem
 * @param workGroupId  nhóm công việc hiện ở trang (thẻ Phân công: của nhóm; Việc của tôi: của tôi)
 * @returns            nguồn của danh sách
 */
const taskListSource = (where: Prisma.Sql, userId: string, workGroupId: Prisma.Sql): ListSource => ({
  from: Prisma.sql`"Task" t`,
  where,
  id: Prisma.sql`t.id`,
  fields: [
    { key: 'group', type: 'select', value: listGroupSql(userId) },
    { key: 'workGroup', type: 'select', value: workGroupId, label: workGroupNameSql(workGroupId) },
  ],
  tieBreak: Prisma.sql`t."createdAt" DESC, t.id DESC`,
});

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
  return taskListSource(Prisma.sql`t."teamId" = ${teamId} AND ${visible}`, userId, Prisma.sql`t."workGroupId"`);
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
    myWorkGroupSql(userId),
  );
}
