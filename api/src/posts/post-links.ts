/* Gắn việc, nguồn, tổ hợp vào tin (docs 11, mục Gắn việc, nguồn, tổ hợp): đọc kèm tin, lọc theo người xem, kiểm khi đăng / sửa, lựa chọn của ô Gắn việc, nguồn, tổ hợp.
   Tin không cho thêm quyền xem: mỗi người chỉ nhận việc mình thấy được (visibleTasksSql, như Công việc gắn nguồn này), nguồn mình xem được
   (sourceViewFrom, như trang nguồn, kể cả thấy qua tổ hợp) và tổ hợp mình xem được (như trang tổ hợp). */
import { POST_LINKS_MAX, POST_MESSAGES, type PostGroupLink, type PostLinkOptionsResponse, type PostSourceLink, type PostTaskLink } from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import type { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import { Prisma } from '../generated/prisma/client';
import { SOURCE_GROUP_TEAMS_SELECT, groupTeamIdsOf, groupsOfTeams, sourceTeamIdsOf, sourceViewFrom, sourcesOfTeams, type Viewer } from '../sources/source-access';
import { TEAM_SELECT, teamOf } from '../sources/source-teams';
import { visibleTasksSql } from '../tasks/task-list-source';

/** Việc đọc kèm tin: đủ cho thẻ gọn. */
const LINK_TASK_SELECT = { id: true, title: true, status: true, due: true, doneAt: true, team: { select: TEAM_SELECT } } satisfies Prisma.TaskSelect;

/** Nguồn đọc kèm tin: đủ cho thẻ gọn và để biết ai xem được (nhóm sở hữu, nhóm được chia sẻ, tổ hợp chứa nguồn). */
const LINK_SOURCE_SELECT = {
  id: true,
  title: true,
  type: true,
  date: true,
  teamId: true,
  team: { select: TEAM_SELECT },
  shares: { select: { teamId: true } },
  ...SOURCE_GROUP_TEAMS_SELECT,
} satisfies Prisma.SourceSelect;

/** Tổ hợp đọc kèm tin: đủ cho thẻ gọn (số nguồn, số tệp riêng) và để biết ai xem được (nhóm sở hữu, nhóm được chia sẻ). */
const LINK_GROUP_SELECT = {
  id: true,
  title: true,
  teamId: true,
  team: { select: TEAM_SELECT },
  shares: { select: { teamId: true } },
  _count: { select: { items: true, files: true } },
} satisfies Prisma.SourceGroupSelect;

/** Các bảng đọc kèm tin (thêm vào POST_INCLUDE): việc, nguồn, tổ hợp gắn vào tin theo thứ tự chọn. */
export const POST_LINKS_INCLUDE = {
  tasks: { orderBy: { position: 'asc' }, select: { task: { select: LINK_TASK_SELECT } } },
  sources: { orderBy: { position: 'asc' }, select: { source: { select: LINK_SOURCE_SELECT } } },
  groups: { orderBy: { position: 'asc' }, select: { group: { select: LINK_GROUP_SELECT } } },
} satisfies Prisma.PostInclude;

type LinkTaskRow = Prisma.TaskGetPayload<{ select: typeof LINK_TASK_SELECT }>;
type LinkSourceRow = Prisma.SourceGetPayload<{ select: typeof LINK_SOURCE_SELECT }>;
type LinkGroupRow = Prisma.SourceGroupGetPayload<{ select: typeof LINK_GROUP_SELECT }>;

/** Dòng tin kèm việc, nguồn, tổ hợp đã gắn. */
export interface PostLinkRows {
  tasks: readonly { task: LinkTaskRow }[];
  sources: readonly { source: LinkSourceRow }[];
  groups: readonly { group: LinkGroupRow }[];
}

/** Id việc, nguồn, tổ hợp chọn ở ô (đăng / sửa tin), theo thứ tự. */
export interface PostLinkIds {
  taskIds: readonly number[];
  sourceIds: readonly string[];
  groupIds: readonly string[];
}

/**
 * Việc theo PostTaskLinkSchema.
 * @param task    dòng việc
 * @param viewer  người xem (tên nhóm cá nhân)
 * @returns       việc gắn vào tin
 */
const toTaskLink = (task: LinkTaskRow, viewer: Viewer): PostTaskLink => ({
  id: task.id,
  title: task.title,
  team: teamOf(task.team, viewer),
  status: task.status,
  due: task.due ? toVietnamTime(task.due) : null,
  doneAt: task.doneAt ? toVietnamTime(task.doneAt) : null,
});

/**
 * Nguồn theo PostSourceLinkSchema.
 * @param source  dòng nguồn
 * @param viewer  người xem
 * @returns       nguồn gắn vào tin
 */
const toSourceLink = (source: LinkSourceRow, viewer: Viewer): PostSourceLink => ({
  id: source.id,
  title: source.title,
  team: teamOf(source.team, viewer),
  type: source.type,
  date: toVietnamTime(source.date),
});

/**
 * Tổ hợp theo PostGroupLinkSchema.
 * @param group   dòng tổ hợp
 * @param viewer  người xem
 * @returns       tổ hợp gắn vào tin
 */
const toGroupLink = (group: LinkGroupRow, viewer: Viewer): PostGroupLink => ({
  id: group.id,
  title: group.title,
  team: teamOf(group.team, viewer),
  sourceCount: group._count.items,
  fileCount: group._count.files,
});

/**
 * Người xem có xem được tổ hợp không (như trang tổ hợp).
 * @param group   dòng tổ hợp
 * @param viewer  người xem
 * @returns       true nếu xem được
 */
const seesGroup = (group: LinkGroupRow, viewer: Viewer) => !!sourceViewFrom(viewer.accessByTeam, group.teamId, group.shares.map((share) => share.teamId));

/**
 * Người xem có xem được nguồn không (như trang nguồn).
 * @param source  dòng nguồn
 * @param viewer  người xem
 * @returns       true nếu xem được
 */
const seesSource = (source: LinkSourceRow, viewer: Viewer) =>
  !!sourceViewFrom(viewer.accessByTeam, source.teamId, source.shares.map((share) => share.teamId), groupTeamIdsOf(source.groupItems.map((item) => item.group)));

/**
 * Trong các việc, những việc người xem thấy được.
 * @param prisma   kết nối database
 * @param taskIds  id các việc
 * @param viewer   người xem
 * @returns        id các việc thấy được
 */
export async function visibleTaskIds(prisma: PrismaService, taskIds: readonly number[], viewer: Viewer): Promise<Set<number>> {
  if (!taskIds.length) return new Set();
  const rows = await prisma.$queryRaw<{ id: number }[]>(
    Prisma.sql`SELECT t.id FROM "Task" t WHERE t.id IN (${Prisma.join([...new Set(taskIds)])}) AND ${visibleTasksSql(viewer.userId, viewer.accessByTeam)}`,
  );
  return new Set(rows.map((row) => row.id));
}

/**
 * Id các việc của nhiều tin (để hỏi visibleTaskIds một lần cho cả trang).
 * @param rows  các tin kèm việc đã gắn
 * @returns     id các việc
 */
export const linkedTaskIds = (rows: readonly PostLinkRows[]) => rows.flatMap((row) => row.tasks.map(({ task }) => task.id));

/**
 * Việc, nguồn, tổ hợp của tin mà người xem thấy được, theo thứ tự chọn.
 * @param row        tin kèm việc, nguồn, tổ hợp đã gắn
 * @param viewer     người xem
 * @param seenTasks  id các việc người xem thấy được (visibleTaskIds)
 * @returns          tasks, sources, groups của PostSchema
 */
export function postLinksOf(
  row: PostLinkRows,
  viewer: Viewer,
  seenTasks: ReadonlySet<number>,
): { tasks: PostTaskLink[]; sources: PostSourceLink[]; groups: PostGroupLink[] } {
  return {
    tasks: row.tasks.filter(({ task }) => seenTasks.has(task.id)).map(({ task }) => toTaskLink(task, viewer)),
    sources: row.sources.filter(({ source }) => seesSource(source, viewer)).map(({ source }) => toSourceLink(source, viewer)),
    groups: row.groups.filter(({ group }) => seesGroup(group, viewer)).map(({ group }) => toGroupLink(group, viewer)),
  };
}

/**
 * Kiểm một loại có id chữ (nguồn, tổ hợp): thứ mới gắn phải có và mình xem được; thứ đang gắn mà mình không còn xem được thì giữ.
 * @param chosenIds   id chọn trong ô, theo thứ tự
 * @param current     thứ đang gắn
 * @param findAdded   đọc các dòng mới gắn theo id
 * @param sees        mình xem được một dòng không
 * @returns           id sau khi lưu: chọn trong ô, rồi thứ giữ lại
 * @throws            ApiException 422 thứ mới gắn không có hoặc mình không xem được
 */
async function checkLinkIds<Row extends { id: string }>(
  chosenIds: readonly string[],
  current: readonly Row[],
  findAdded: (ids: string[]) => Promise<Row[]>,
  sees: (row: Row) => boolean,
): Promise<string[]> {
  const chosen = [...new Set(chosenIds)];
  const added = chosen.filter((id) => !current.some((row) => row.id === id));
  const addedRows = await findAdded(added);
  if (addedRows.length !== added.length || !addedRows.every(sees)) throw new ApiException(422, POST_MESSAGES.linkNotAllowed);
  const kept = current.filter((row) => !sees(row) && !chosen.includes(row.id)).map((row) => row.id);
  return [...chosen, ...kept];
}

/**
 * Kiểm việc, nguồn, tổ hợp chọn ở ô Gắn việc, nguồn, tổ hợp: thứ mới gắn phải là thứ mình xem được; đã gắn từ trước mà mình không còn xem được thì giữ (không hiện trong ô).
 * @param prisma   kết nối database
 * @param viewer   người đăng / sửa
 * @param chosen   id chọn trong ô, theo thứ tự
 * @param current  sửa tin: việc, nguồn, tổ hợp đang gắn; đăng tin: không có
 * @returns        id sau khi lưu, theo thứ tự (giữ lại ở cuối)
 * @throws         ApiException 422 thứ mới gắn không có hoặc mình không xem được, quá số
 */
export async function checkPostLinks(
  prisma: PrismaService,
  viewer: Viewer,
  chosen: PostLinkIds,
  current: PostLinkRows = { tasks: [], sources: [], groups: [] },
): Promise<{ taskIds: number[]; sourceIds: string[]; groupIds: string[] }> {
  const fail = () => new ApiException(422, POST_MESSAGES.linkNotAllowed);

  // Việc: mới gắn phải thấy được; đang gắn mà không thấy được thì giữ
  const currentTaskIds = current.tasks.map(({ task }) => task.id);
  const chosenTasks = [...new Set(chosen.taskIds)];
  const seenTasks = await visibleTaskIds(prisma, [...chosenTasks, ...currentTaskIds], viewer);
  if (chosenTasks.some((taskId) => !currentTaskIds.includes(taskId) && !seenTasks.has(taskId))) throw fail();
  const keptTasks = currentTaskIds.filter((taskId) => !seenTasks.has(taskId) && !chosenTasks.includes(taskId));

  // Nguồn, tổ hợp: như việc
  const sourceIds = await checkLinkIds(
    chosen.sourceIds,
    current.sources.map(({ source }) => source),
    (ids) => prisma.source.findMany({ where: { id: { in: ids } }, select: LINK_SOURCE_SELECT }),
    (source) => seesSource(source, viewer),
  );
  const groupIds = await checkLinkIds(
    chosen.groupIds,
    current.groups.map(({ group }) => group),
    (ids) => prisma.sourceGroup.findMany({ where: { id: { in: ids } }, select: LINK_GROUP_SELECT }),
    (group) => seesGroup(group, viewer),
  );

  const result = { taskIds: [...chosenTasks, ...keptTasks], sourceIds, groupIds };
  if ([result.taskIds, sourceIds, groupIds].some((ids) => ids.length > POST_LINKS_MAX)) throw fail();
  return result;
}

/**
 * Dòng PostTask, PostSource, PostSourceGroup để ghi.
 * @param links  việc, nguồn, tổ hợp theo thứ tự (checkPostLinks)
 * @returns      data cho create / createMany (không có postId)
 */
export const postLinkData = (links: PostLinkIds) => ({
  tasks: links.taskIds.map((taskId, position) => ({ taskId, position })),
  sources: links.sourceIds.map((sourceId, position) => ({ sourceId, position })),
  groups: links.groupIds.map((groupId, position) => ({ groupId, position })),
});

/**
 * Lựa chọn của ô Gắn việc, nguồn, tổ hợp: việc mình thấy được ở mọi nhóm (việc mới trước), nguồn, tổ hợp như Nguồn của tôi (nguồn: ngày ban hành mới trước; tổ hợp: mới thêm trước).
 * @param prisma  kết nối database
 * @param viewer  người đăng
 * @returns       theo PostLinkOptionsResponseSchema
 */
export async function postLinkOptions(prisma: PrismaService, viewer: Viewer): Promise<PostLinkOptionsResponse> {
  const taskRows = await prisma.$queryRaw<{ id: number }[]>(
    Prisma.sql`SELECT t.id FROM "Task" t WHERE ${visibleTasksSql(viewer.userId, viewer.accessByTeam)} ORDER BY t.id DESC`,
  );
  const tasks = await prisma.task.findMany({ where: { id: { in: taskRows.map((row) => row.id) } }, select: LINK_TASK_SELECT, orderBy: { id: 'desc' } });
  const teamIds = sourceTeamIdsOf(viewer);
  const sources = await prisma.source.findMany({ where: sourcesOfTeams(teamIds), select: LINK_SOURCE_SELECT, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] });
  const groups = await prisma.sourceGroup.findMany({ where: groupsOfTeams(teamIds), select: LINK_GROUP_SELECT, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }] });
  return {
    tasks: tasks.map((task) => toTaskLink(task, viewer)),
    sources: sources.map((source) => toSourceLink(source, viewer)),
    groups: groups.map((group) => toGroupLink(group, viewer)),
  };
}
