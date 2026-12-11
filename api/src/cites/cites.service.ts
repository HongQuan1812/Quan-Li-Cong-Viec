/* Đoạn trích (docs 06, mục Đoạn trích, Trình Preview): đoạn trích trong một tệp gom theo việc, thêm / sửa chữ / xóa.
   Chỉ việc mình xem được (canSeeTask, như danh sách việc); sửa được đoạn trích: canEditTask (canEditCites của bản mẫu).
   Thêm vào việc chưa có nguồn, tổ hợp, tệp riêng nào thì gắn luôn nguồn chứa tệp (dòng TaskSource thật, như ô Nguồn của form việc; mỗi việc một nguồn riêng lẻ).
   Tệp riêng của tổ hợp (nguồn ảo gf:<tổ hợp>:<tệp> của bản mẫu): chỉ việc thuộc tổ hợp nhận đoạn trích. Tệp riêng của việc: chỉ các việc dùng tệp đó.
   Trình Preview của tổ hợp: các tệp là tệp gốc của mọi nguồn trong tổ hợp rồi tệp riêng; xem được tổ hợp thì xem được mọi tệp đó.
   Đoạn trích lưu ở bảng TaskCite; thêm đoạn trích cùng dòng TaskSource (gắn nguồn) trong một giao dịch. */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  CITE_MESSAGES,
  SOURCE_GROUP_MESSAGES,
  SOURCE_MESSAGES,
  TEAM_MESSAGES,
  canApproveTask,
  canEditTask,
  canSeeTask,
  canSources,
  citePlaceFits,
  previewKindOf,
  taskStatusOf,
  type Cite,
  type CitePlace,
  type CiteTask,
  type CiteTarget,
  type CreateCiteRequest,
  type FileCitesResponse,
  type Person,
  type SaveTaskCitesRequest,
  type TaskCitesResponse,
  type TaskTeam,
  type TeamAccess,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import type { Prisma, TaskCite } from '../generated/prisma/client';
import { sourceFileOf } from '../files/files.service';
import { accessByTeamOf, sourceViewFrom } from '../sources/source-access';
import { TASK_INCLUDE, toTaskSummary, type TaskRow } from '../tasks/task-rows';
import { checkTaskSources, sourceUsableByTask, taskSourceLinks } from '../tasks/task-sources';
import { TasksService } from '../tasks/tasks.service';

/** Việc mình xem được trong phạm vi của Trình Preview, kèm quyền ở nhóm của việc. */
interface SeenTask {
  row: TaskRow;
  access: TeamAccess;
  canEditCites: boolean;
}

/**
 * Mình sửa được đoạn trích của việc không: như sửa việc (docs 03).
 * @param row     dòng việc
 * @param access  quyền ở nhóm của việc
 * @param userId  người đang xem
 * @returns       true nếu sửa được
 */
/** Thứ tự đoạn trích: theo lúc thêm. */
const CITE_ORDER: Prisma.TaskCiteOrderByWithRelationInput[] = [{ at: 'asc' }, { id: 'asc' }];

const canEditCitesOf = (row: TaskRow, access: TeamAccess, userId: string) => canEditTask(canApproveTask(access), toTaskSummary(row, access, userId), userId);

/**
 * Việc chưa có nguồn riêng lẻ, tổ hợp, tệp riêng nào (gắn được nguồn khi thêm đoạn trích: mỗi việc một trong ba).
 * @param row  dòng việc (TASK_INCLUDE: nguồn gắn đầu tiên)
 * @returns    true nếu chưa có gì
 */
const hasNoSource = (row: Pick<TaskRow, 'groupId' | 'fileId' | 'sources'>) => !row.groupId && !row.fileId && !row.sources.length;

@Injectable()
export class CitesService {
  /**
   * @param prisma        đọc việc, nguồn; gắn nguồn vào việc
   * @param tasksService  đọc việc mình xem được
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasksService: TasksService,
  ) {}

  /**
   * Đoạn trích trong một tệp, gom theo việc, kèm các việc nhận được đoạn trích mới.
   * @param fileId  id tệp
   * @param userId  người đang xem
   * @param taskId  việc đang mở (giới hạn nhóm của việc, việc đó lên đầu); không có: null
   * @param teamId   nhóm đang xem; không có: null (mọi nhóm)
   * @param groupId  tổ hợp đang xem (Trình Preview của tổ hợp); không có: null (tệp riêng: tổ hợp chứa nó)
   * @returns        theo FileCitesResponseSchema
   * @throws         ApiException 404 không xem được tệp, việc, nhóm, tổ hợp; tệp không thuộc tổ hợp
   */
  async fileCites(fileId: string, userId: string, taskId: number | null, teamId: string | null, groupId: string | null): Promise<FileCitesResponse> {
    const source = await this.ownerOfFile(fileId);
    const accessByTeam = await accessByTeamOf(this.prisma, userId);
    if (!source) throw new ApiException(404, SOURCE_MESSAGES[404]);

    // Các tệp đang xem: tổ hợp (xem được tổ hợp thì xem được mọi tệp của nó), hoặc tệp gốc của nguồn, hoặc tệp riêng của việc (xem được một việc dùng tệp)
    const viewedGroupId = groupId ?? (source.kind === 'group' ? source.id : null);
    const files = viewedGroupId ? await this.groupFilesOf(viewedGroupId, accessByTeam) : source.files;
    const viewable = viewedGroupId
      ? files.some((file) => file.id === fileId)
      : source.kind === 'task'
        ? await this.seesAnyTask(source.taskIds, userId)
        : !!sourceViewFrom(accessByTeam, source.teamId, source.shares);
    if (!viewable) throw new ApiException(404, SOURCE_MESSAGES[404]);

    // Giới hạn nhóm: nhóm của việc đang mở, nhóm đang xem, hoặc mọi nhóm của mình
    const team = await this.scopeTeam(userId, taskId, teamId, accessByTeam);
    const rows = await this.prisma.task.findMany({
      where: { teamId: { in: team ? [team.id] : [...accessByTeam.keys()] } },
      include: TASK_INCLUDE,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    // Việc mình xem được: việc đang mở lên đầu, rồi việc thuộc tổ hợp đang xem
    const rank = ({ row }: SeenTask) => (row.id === taskId ? 0 : viewedGroupId && row.groupId === viewedGroupId ? 1 : 2);
    const seenTasks: SeenTask[] = rows
      .map((row) => ({ row, access: accessByTeam.get(row.teamId)! }))
      .filter(({ row, access }) => canSeeTask(access, toTaskSummary(row, access, userId), userId))
      .map(({ row, access }) => ({ row, access, canEditCites: canEditCitesOf(row, access, userId) }))
      .sort((first, second) => rank(first) - rank(second));

    // Gom đoạn trích theo việc (tổ hợp: đoạn trích trong mọi tệp của tổ hợp)
    const citesOfFile = await this.prisma.taskCite.findMany({
      where: { fileId: { in: files.map((file) => file.id) }, taskId: { in: seenTasks.map(({ row }) => row.id) } },
      orderBy: CITE_ORDER,
    });
    const people = await this.peopleOf(citesOfFile);
    const now = toVietnamTime(new Date());
    const citeTask = ({ row, canEditCites }: SeenTask): CiteTask => ({
      id: row.id,
      title: row.title,
      status: taskStatusOf({ status: row.status, due: row.due && toVietnamTime(row.due), doneAt: row.doneAt && toVietnamTime(row.doneAt) }, now),
      canEditCites,
    });
    const groups = seenTasks.flatMap((task) => {
      const cites = citesOfFile.filter((cite) => cite.taskId === task.row.id);
      return cites.length ? [{ task: citeTask(task), cites: cites.map((cite) => this.toCite(cite, people)) }] : [];
    });

    // Việc nhận được đoạn trích mới: đang gắn nguồn (việc thuộc tổ hợp chứa nguồn cũng tính), hoặc gắn được (việc chưa có nguồn, tổ hợp, tệp riêng nào);
    // tệp riêng của tổ hợp: chỉ việc thuộc tổ hợp; tệp riêng của việc: chỉ việc dùng tệp đó
    const linkedIds =
      source.kind === 'group'
        ? new Set(rows.filter((row) => row.groupId === source.id).map((row) => row.id))
        : source.kind === 'task'
          ? new Set(source.taskIds)
          : new Set(
              (await this.prisma.taskSource.findMany({ where: { sourceId: source.id, taskId: { in: rows.map((row) => row.id) } }, select: { taskId: true } })).map((link) => link.taskId),
            );
    const editable = seenTasks.filter((task) => task.canEditCites);
    const target = ({ row }: SeenTask): CiteTarget => ({ id: row.id, title: row.title });
    const linkable = ({ row, access }: SeenTask) =>
      source.kind === 'source' && hasNoSource(row) && canSources(access) && sourceUsableByTask(row.teamId, access.personal ? accessByTeam : null, source);
    return {
      team,
      files: files.map(sourceFileOf),
      groups,
      groupTasks: viewedGroupId ? seenTasks.filter(({ row }) => row.groupId === viewedGroupId).map(citeTask) : null,
      targets: {
        linked: editable.filter((task) => linkedIds.has(task.row.id)).map(target),
        other: editable.filter((task) => !linkedIds.has(task.row.id) && linkable(task)).map(target),
      },
    };
  }

  /**
   * Thêm đoạn trích vào việc; việc chưa có nguồn, tổ hợp, tệp riêng nào thì gắn luôn nguồn chứa tệp. Tệp riêng của tổ hợp: việc phải thuộc tổ hợp; tệp riêng của việc: việc phải dùng tệp đó.
   * @param taskId       id việc
   * @param userId       người thêm
   * @param citeRequest  tệp, vị trí, chữ
   * @returns            đoạn trích vừa thêm
   * @throws             ApiException 404 không thấy việc · 403 không sửa được đoạn trích, không có quyền xem nguồn ở nhóm ·
   *                     422 tệp không thuộc nguồn / tổ hợp / việc nào, việc không thuộc tổ hợp của tệp riêng, không dùng tệp riêng, đã có nguồn / tổ hợp / tệp riêng khác,
   *                     nhóm của việc không dùng được nguồn, vị trí sai loại tệp
   */
  async addCite(taskId: number, userId: string, citeRequest: CreateCiteRequest): Promise<Cite> {
    const { row, access } = await this.tasksService.findVisibleTask(taskId, userId);
    if (!canEditCitesOf(row, access, userId)) throw new ApiException(403, CITE_MESSAGES.forbidden);
    const source = await this.ownerOfFile(citeRequest.fileId);
    if (!source || (source.kind === 'group' && row.groupId !== source.id) || (source.kind === 'task' && row.fileId !== citeRequest.fileId)) {
      throw new ApiException(422, CITE_MESSAGES.fileNotAllowed);
    }
    if (!citePlaceFits(previewKindOf(source.fileName), citeRequest.place)) throw new ApiException(422, CITE_MESSAGES.placeNotFit);

    // Chưa gắn nguồn: kiểm như ô Nguồn của form việc (việc thuộc tổ hợp: nguồn phải ở trong tổ hợp, đã gắn sẵn; mỗi việc một nguồn riêng lẻ)
    const at = new Date();
    const linksSource =
      source.kind === 'source' && !(await this.prisma.taskSource.findUnique({ where: { taskId_sourceId: { taskId: row.id, sourceId: source.id } }, select: { taskId: true } }));
    if (linksSource) {
      if (!hasNoSource(row)) throw new ApiException(422, CITE_MESSAGES.fileNotAllowed);
      await checkTaskSources(this.prisma, row.teamId, access, userId, [source.id]);
    }

    // Gắn nguồn (nếu chưa) và thêm đoạn trích cùng một giao dịch
    const cite = await this.prisma.$transaction(async (transaction) => {
      if (linksSource) await transaction.taskSource.createMany({ data: taskSourceLinks([source.id], userId, at).map((link) => ({ ...link, taskId: row.id })) });
      return transaction.taskCite.create({ data: { id: randomUUID(), taskId: row.id, fileId: citeRequest.fileId, place: citeRequest.place, text: citeRequest.text, byId: userId, at } });
    });
    return this.toCite(cite, await this.peopleOf([cite]));
  }

  /**
   * Đoạn trích của một việc (mục Nguồn ở trang việc, form sửa việc).
   * @param taskId  id việc
   * @param userId  người đang xem
   * @returns       theo TaskCitesResponseSchema
   * @throws        ApiException 404 không thấy việc
   */
  async taskCites(taskId: number, userId: string): Promise<TaskCitesResponse> {
    const { row, access } = await this.tasksService.findVisibleTask(taskId, userId);
    return this.taskCitesOf(row, access, userId);
  }

  /**
   * Lưu đoạn trích của form việc (sau khi lưu việc): đoạn có id của việc thì giữ, sửa chữ; đoạn mới thì thêm; đoạn không gửi thì xóa.
   * Tệp phải là tệp gốc của nguồn đang gắn với việc, tệp riêng của tổ hợp của việc, hoặc tệp riêng của việc (form đã lưu nguồn, tổ hợp, tệp riêng trước).
   * @param taskId       id việc
   * @param userId       người lưu
   * @param saveRequest  mọi đoạn trích việc sẽ có
   * @returns            đoạn trích của việc sau khi lưu
   * @throws             ApiException 404 không thấy việc · 403 không sửa được đoạn trích · 422 tệp không thuộc nguồn, tổ hợp, tệp riêng của việc, vị trí sai loại tệp
   */
  async saveTaskCites(taskId: number, userId: string, saveRequest: SaveTaskCitesRequest): Promise<TaskCitesResponse> {
    const { row, access } = await this.tasksService.findVisibleTask(taskId, userId);
    if (!canEditCitesOf(row, access, userId)) throw new ApiException(403, CITE_MESSAGES.forbidden);

    // Kiểm tệp, vị trí: tệp gốc của nguồn đang gắn, tệp riêng của tổ hợp của việc hoặc tệp riêng của việc, vị trí hợp loại tệp
    const links = await this.prisma.taskSource.findMany({ where: { taskId: row.id }, select: { source: { select: { file: { select: { id: true, name: true } } } } } });
    const groupFiles = row.groupId ? await this.prisma.sourceGroupFile.findMany({ where: { groupId: row.groupId }, select: { file: { select: { id: true, name: true } } } }) : [];
    const taskFiles = row.file ? [row.file] : [];
    const fileNames = new Map([...links.map(({ source }) => source.file), ...groupFiles.map(({ file }) => file), ...taskFiles].map((file) => [file.id, file.name]));
    for (const cite of saveRequest.cites) {
      const fileName = fileNames.get(cite.fileId);
      if (fileName === undefined) throw new ApiException(422, CITE_MESSAGES.fileNotAllowed);
      if (!citePlaceFits(previewKindOf(fileName), cite.place)) throw new ApiException(422, CITE_MESSAGES.placeNotFit);
    }

    // Một giao dịch: xóa đoạn không gửi, sửa chữ đoạn đã lưu, thêm đoạn mới (id không phải của việc: coi là đoạn mới), theo thứ tự gửi
    const currentIds = new Set((await this.prisma.taskCite.findMany({ where: { taskId: row.id }, select: { id: true } })).map((cite) => cite.id));
    const keptIds = saveRequest.cites.flatMap((cite) => (cite.id && currentIds.has(cite.id) ? [cite.id] : []));
    const at = Date.now();
    await this.prisma.$transaction(async (transaction) => {
      await transaction.taskCite.deleteMany({ where: { taskId: row.id, id: { notIn: keptIds } } });
      for (const [position, cite] of saveRequest.cites.entries()) {
        if (cite.id && keptIds.includes(cite.id)) await transaction.taskCite.update({ where: { id: cite.id }, data: { text: cite.text } });
        else
          await transaction.taskCite.create({
            data: { id: randomUUID(), taskId: row.id, fileId: cite.fileId, place: cite.place, text: cite.text, byId: userId, at: new Date(at + position) },
          });
      }
    });
    return this.taskCitesOf(row, access, userId);
  }

  /**
   * Đoạn trích của một việc theo TaskCitesResponseSchema.
   * @param row     dòng việc
   * @param access  quyền ở nhóm của việc
   * @param userId  người đang xem
   * @returns       quyền sửa, đoạn trích
   */
  private async taskCitesOf(row: TaskRow, access: TeamAccess, userId: string): Promise<TaskCitesResponse> {
    const cites = await this.prisma.taskCite.findMany({ where: { taskId: row.id }, orderBy: CITE_ORDER });
    const people = await this.peopleOf(cites);
    return { canEditCites: canEditCitesOf(row, access, userId), cites: cites.map((cite) => this.toCite(cite, people)) };
  }

  /**
   * Sửa chữ của đoạn trích.
   * @param citeId  id đoạn trích
   * @param userId  người sửa
   * @param text    chữ mới
   * @returns       đoạn trích đã sửa
   * @throws        ApiException 404 không có đoạn trích, không thấy việc · 403 không sửa được đoạn trích của việc
   */
  async editCite(citeId: string, userId: string, text: string): Promise<Cite> {
    await this.editableCite(citeId, userId);
    const cite = await this.prisma.taskCite.update({ where: { id: citeId }, data: { text } });
    return this.toCite(cite, await this.peopleOf([cite]));
  }

  /**
   * Xóa đoạn trích.
   * @param citeId  id đoạn trích
   * @param userId  người xóa
   * @throws        ApiException 404 · 403 (như editCite)
   */
  async removeCite(citeId: string, userId: string): Promise<void> {
    await this.editableCite(citeId, userId);
    await this.prisma.taskCite.delete({ where: { id: citeId } });
  }

  /**
   * Đoạn trích mình sửa được.
   * @param citeId  id đoạn trích
   * @param userId  người sửa
   * @throws        ApiException 404 không có đoạn trích, việc chứa nó mình không xem được · 403 không sửa được đoạn trích của việc
   */
  private async editableCite(citeId: string, userId: string): Promise<void> {
    const cite = await this.prisma.taskCite.findUnique({ where: { id: citeId }, select: { taskId: true } });
    const visible = cite && (await this.tasksService.findVisibleTask(cite.taskId, userId).catch(() => null));
    if (!cite || !visible) throw new ApiException(404, CITE_MESSAGES.notFound);
    if (!canEditCitesOf(visible.row, visible.access, userId)) throw new ApiException(403, CITE_MESSAGES.forbidden);
  }

  /**
   * Nhóm giới hạn của Trình Preview.
   * @param userId        người đang xem
   * @param taskId        việc đang mở; không có: null
   * @param teamId        nhóm đang xem; không có: null
   * @param accessByTeam  quyền của mình theo nhóm
   * @returns             nhóm; mọi nhóm: null
   * @throws              ApiException 404 không thấy việc, không ở nhóm
   */
  private async scopeTeam(userId: string, taskId: number | null, teamId: string | null, accessByTeam: ReadonlyMap<string, TeamAccess>): Promise<TaskTeam | null> {
    if (taskId !== null) return (await this.tasksService.findVisibleTask(taskId, userId)).row.team;
    if (teamId === null) return null;
    const team = accessByTeam.has(teamId) ? await this.prisma.team.findUnique({ where: { id: teamId }, select: { id: true, name: true, personal: true } }) : null;
    if (!team) throw new ApiException(404, TEAM_MESSAGES[404]);
    return team;
  }

  /**
   * Các tệp của tổ hợp ở Trình Preview: tệp gốc của mọi nguồn (theo thứ tự nguồn), rồi tệp riêng.
   * @param groupId       id tổ hợp
   * @param accessByTeam  quyền của mình theo nhóm
   * @returns             các tệp (dòng FileObject)
   * @throws              ApiException 404 không có tổ hợp, hoặc không xem được
   */
  private async groupFilesOf(groupId: string, accessByTeam: ReadonlyMap<string, TeamAccess>) {
    const group = await this.prisma.sourceGroup.findUnique({
      where: { id: groupId },
      select: {
        teamId: true,
        shares: { select: { teamId: true } },
        items: { orderBy: { position: 'asc' }, select: { source: { select: { file: true } } } },
        files: { orderBy: { position: 'asc' }, select: { file: true } },
      },
    });
    if (!group || !sourceViewFrom(accessByTeam, group.teamId, group.shares.map((share) => share.teamId))) throw new ApiException(404, SOURCE_GROUP_MESSAGES[404]);
    return [...group.items.map((item) => item.source.file), ...group.files.map((groupFile) => groupFile.file)];
  }

  /**
   * Mình xem được ít nhất một việc trong các việc không.
   * @param taskIds  id các việc
   * @param userId   người đang xem
   * @returns        true nếu xem được một việc
   */
  private async seesAnyTask(taskIds: readonly number[], userId: string): Promise<boolean> {
    for (const taskId of taskIds) if (await this.tasksService.findVisibleTask(taskId, userId).catch(() => null)) return true;
    return false;
  }

  /**
   * Nguồn chứa một tệp (tệp gốc), tổ hợp chứa nó (tệp riêng của tổ hợp), hoặc các việc dùng nó (tệp riêng của việc).
   * @param fileId  id tệp
   * @returns       nguồn / tổ hợp: id, nhóm sở hữu, các nhóm được chia sẻ, tên tệp, các tệp (tệp gốc / mọi tệp riêng theo thứ tự) ·
   *                tệp riêng của việc: id các việc dùng tệp, tên tệp, tệp đó · tệp không thuộc nguồn, tổ hợp, việc nào: null
   */
  private async ownerOfFile(fileId: string) {
    const select = { id: true, teamId: true, shares: { select: { teamId: true } } } as const;
    const file = await this.prisma.fileObject.findUnique({
      where: { id: fileId },
      include: {
        source: { select: { ...select, file: true } },
        groupFile: { select: { group: { select: { ...select, files: { orderBy: { position: 'asc' }, select: { file: true } } } } } },
        tasks: { select: { id: true } },
      },
    });
    if (!file) return null;
    const { source, groupFile, tasks, ...fileRow } = file;
    if (source) return { kind: 'source' as const, id: source.id, teamId: source.teamId, shares: source.shares.map((share) => share.teamId), fileName: file.name, files: [source.file] };
    if (groupFile) {
      const { group } = groupFile;
      return { kind: 'group' as const, id: group.id, teamId: group.teamId, shares: group.shares.map((share) => share.teamId), fileName: file.name, files: group.files.map((item) => item.file) };
    }
    if (tasks.length) return { kind: 'task' as const, taskIds: tasks.map((task) => task.id), fileName: file.name, files: [fileRow] };
    return null;
  }

  /**
   * Người thêm của các đoạn trích.
   * @param cites  đoạn trích
   * @returns      người theo id (tài khoản đã xóa: không có)
   */
  private async peopleOf(cites: readonly Pick<TaskCite, 'byId'>[]): Promise<Map<string, Person>> {
    const userIds = [...new Set(cites.flatMap((cite) => (cite.byId ? [cite.byId] : [])))];
    const users = await this.prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } });
    return new Map(users.map((user) => [user.id, user]));
  }

  /**
   * Đoạn trích theo CiteSchema.
   * @param cite    dòng TaskCite
   * @param people  người thêm theo id
   * @returns       đoạn trích
   */
  private toCite(cite: TaskCite, people: ReadonlyMap<string, Person>): Cite {
    return {
      id: cite.id,
      fileId: cite.fileId,
      place: cite.place as CitePlace,
      text: cite.text,
      by: (cite.byId && people.get(cite.byId)) || null,
      ai: cite.ai,
      at: toVietnamTime(cite.at),
    };
  }
}
