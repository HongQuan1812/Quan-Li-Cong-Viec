/* Đoạn trích (docs 06, mục Đoạn trích, Trình Preview): đoạn trích trong một tệp gom theo việc, thêm / sửa chữ / xóa.
   Chỉ việc mình xem được (canSeeTask, như danh sách việc); sửa được đoạn trích: canEditTask (canEditCites của bản mẫu).
   Thêm vào việc chưa gắn nguồn chứa tệp thì gắn luôn (dòng TaskSource thật, như ô Nguồn của form việc); việc thuộc tổ hợp không gắn thêm nguồn ngoài tổ hợp.
   Tệp riêng của tổ hợp (nguồn ảo gf:<tổ hợp>:<tệp> của bản mẫu): chỉ việc thuộc tổ hợp nhận đoạn trích.
   Trình Preview của tổ hợp: các tệp là tệp gốc của mọi nguồn trong tổ hợp rồi tệp riêng; xem được tổ hợp thì xem được mọi tệp đó.
   Đoạn trích lưu ở kho tạm của API demo dev-cites (DemoCiteStore); bản thật ở bước 9 thay kho bằng bảng TaskCite, giữ phần kiểm quyền. */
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
import { sourceFileOf } from '../files/files.service';
import { accessByTeamOf, sourceViewFrom } from '../sources/source-access';
import { TASK_INCLUDE, toTaskSummary, type TaskRow } from '../tasks/task-rows';
import { checkTaskSources, sourceUsableByTask, taskSourceLinks } from '../tasks/task-sources';
import { TasksService } from '../tasks/tasks.service';
import { DemoCiteStore, type StoredCite } from './demo-cite-store';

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
const canEditCitesOf = (row: TaskRow, access: TeamAccess, userId: string) => canEditTask(canApproveTask(access), toTaskSummary(row, access, userId), userId);

@Injectable()
export class CitesService {
  /**
   * @param prisma        đọc việc, nguồn; gắn nguồn vào việc
   * @param tasksService  đọc việc mình xem được
   * @param citeStore     kho đoạn trích tạm (dev-cites)
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasksService: TasksService,
    private readonly citeStore: DemoCiteStore,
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

    // Các tệp đang xem: tổ hợp (xem được tổ hợp thì xem được mọi tệp của nó), hoặc tệp gốc của nguồn
    const viewedGroupId = groupId ?? (source.kind === 'group' ? source.id : null);
    const files = viewedGroupId ? await this.groupFilesOf(viewedGroupId, accessByTeam) : source.files;
    if (viewedGroupId ? !files.some((file) => file.id === fileId) : !sourceViewFrom(accessByTeam, source.teamId, source.shares)) throw new ApiException(404, SOURCE_MESSAGES[404]);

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
    const citesOfFile = files.flatMap((file) => this.citeStore.ofFile(file.id));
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
      return cites.length ? [{ task: citeTask(task), cites: cites.map((cite) => this.toCite(cite, task.row.createdAt, people)) }] : [];
    });

    // Việc nhận được đoạn trích mới: đang gắn nguồn (việc thuộc tổ hợp chứa nguồn cũng tính), hoặc gắn thêm được (trừ việc thuộc tổ hợp); tệp riêng: chỉ việc thuộc tổ hợp
    const linkedIds =
      source.kind === 'group'
        ? new Set(rows.filter((row) => row.groupId === source.id).map((row) => row.id))
        : new Set(
            (await this.prisma.taskSource.findMany({ where: { sourceId: source.id, taskId: { in: rows.map((row) => row.id) } }, select: { taskId: true } })).map((link) => link.taskId),
          );
    const editable = seenTasks.filter((task) => task.canEditCites);
    const target = ({ row }: SeenTask): CiteTarget => ({ id: row.id, title: row.title });
    const linkable = ({ row, access }: SeenTask) =>
      source.kind === 'source' && !row.groupId && canSources(access) && sourceUsableByTask(row.teamId, access.personal ? accessByTeam : null, source);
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
   * Thêm đoạn trích vào việc; việc chưa gắn nguồn chứa tệp thì gắn luôn. Tệp riêng của tổ hợp: việc phải thuộc tổ hợp.
   * @param taskId       id việc
   * @param userId       người thêm
   * @param citeRequest  tệp, vị trí, chữ
   * @returns            đoạn trích vừa thêm
   * @throws             ApiException 404 không thấy việc · 403 không sửa được đoạn trích, không có quyền xem nguồn ở nhóm ·
   *                     422 tệp không thuộc nguồn / tổ hợp nào, việc không thuộc tổ hợp của tệp riêng, việc thuộc tổ hợp mà nguồn ngoài tổ hợp,
   *                     nhóm của việc không dùng được nguồn, vị trí sai loại tệp
   */
  async addCite(taskId: number, userId: string, citeRequest: CreateCiteRequest): Promise<Cite> {
    const { row, access } = await this.tasksService.findVisibleTask(taskId, userId);
    if (!canEditCitesOf(row, access, userId)) throw new ApiException(403, CITE_MESSAGES.forbidden);
    const source = await this.ownerOfFile(citeRequest.fileId);
    if (!source || (source.kind === 'group' && row.groupId !== source.id)) throw new ApiException(422, CITE_MESSAGES.fileNotAllowed);
    if (!citePlaceFits(previewKindOf(source.fileName), citeRequest.place)) throw new ApiException(422, CITE_MESSAGES.placeNotFit);

    // Chưa gắn nguồn: kiểm như ô Nguồn của form việc rồi gắn (việc thuộc tổ hợp: nguồn phải ở trong tổ hợp, đã gắn sẵn)
    const at = new Date();
    if (source.kind === 'source' && !(await this.prisma.taskSource.findUnique({ where: { taskId_sourceId: { taskId: row.id, sourceId: source.id } }, select: { taskId: true } }))) {
      if (row.groupId) throw new ApiException(422, CITE_MESSAGES.fileNotAllowed);
      await checkTaskSources(this.prisma, row.teamId, access, userId, [source.id]);
      await this.prisma.taskSource.createMany({ data: taskSourceLinks([source.id], userId, at).map((link) => ({ ...link, taskId: row.id })) });
    }

    /* JUST FOR DEMO: START · lưu vào kho tạm. Bản thật: thêm dòng TaskCite (bước 9) */
    const cite = this.citeStore.add({ taskId: row.id, fileId: citeRequest.fileId, place: citeRequest.place, text: citeRequest.text, byId: userId, ai: false, at });
    /* JUST FOR DEMO: END */
    return this.toCite(cite, row.createdAt, await this.peopleOf([cite]));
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
   * Tệp phải là tệp gốc của nguồn đang gắn với việc, hoặc tệp riêng của tổ hợp của việc (form đã lưu nguồn, tổ hợp trước).
   * @param taskId       id việc
   * @param userId       người lưu
   * @param saveRequest  mọi đoạn trích việc sẽ có
   * @returns            đoạn trích của việc sau khi lưu
   * @throws             ApiException 404 không thấy việc · 403 không sửa được đoạn trích · 422 tệp không thuộc nguồn, tổ hợp của việc, vị trí sai loại tệp
   */
  async saveTaskCites(taskId: number, userId: string, saveRequest: SaveTaskCitesRequest): Promise<TaskCitesResponse> {
    const { row, access } = await this.tasksService.findVisibleTask(taskId, userId);
    if (!canEditCitesOf(row, access, userId)) throw new ApiException(403, CITE_MESSAGES.forbidden);

    // Kiểm tệp, vị trí: tệp gốc của nguồn đang gắn hoặc tệp riêng của tổ hợp của việc, vị trí hợp loại tệp
    const links = await this.prisma.taskSource.findMany({ where: { taskId: row.id }, select: { source: { select: { file: { select: { id: true, name: true } } } } } });
    const groupFiles = row.groupId ? await this.prisma.sourceGroupFile.findMany({ where: { groupId: row.groupId }, select: { file: { select: { id: true, name: true } } } }) : [];
    const fileNames = new Map([...links.map(({ source }) => source.file), ...groupFiles.map(({ file }) => file)].map((file) => [file.id, file.name]));
    for (const cite of saveRequest.cites) {
      const fileName = fileNames.get(cite.fileId);
      if (fileName === undefined) throw new ApiException(422, CITE_MESSAGES.fileNotAllowed);
      if (!citePlaceFits(previewKindOf(fileName), cite.place)) throw new ApiException(422, CITE_MESSAGES.placeNotFit);
    }

    /* JUST FOR DEMO: START · ghi vào kho tạm. Bản thật: thêm / sửa / xóa dòng TaskCite trong một giao dịch (bước 9) */
    const current = this.citeStore.ofTask(row.id);
    const keptIds = new Set(saveRequest.cites.flatMap((cite) => (cite.id ? [cite.id] : [])));
    current.filter((cite) => !keptIds.has(cite.id)).forEach((cite) => this.citeStore.remove(cite.id));
    const at = new Date();
    for (const cite of saveRequest.cites) {
      const stored = cite.id ? current.find((one) => one.id === cite.id) : undefined;
      if (stored) stored.text = cite.text;
      else this.citeStore.add({ taskId: row.id, fileId: cite.fileId, place: cite.place, text: cite.text, byId: userId, ai: false, at });
    }
    /* JUST FOR DEMO: END */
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
    /* JUST FOR DEMO: START · đọc kho tạm. Bản thật: dòng TaskCite của việc (bước 9) */
    const stored = this.citeStore.ofTask(row.id);
    /* JUST FOR DEMO: END */
    const people = await this.peopleOf(stored);
    return { canEditCites: canEditCitesOf(row, access, userId), cites: stored.map((cite) => this.toCite(cite, row.createdAt, people)) };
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
    const { cite, taskCreatedAt } = await this.editableCite(citeId, userId);
    /* JUST FOR DEMO: START · sửa trong kho tạm. Bản thật: sửa dòng TaskCite (bước 9) */
    cite.text = text;
    /* JUST FOR DEMO: END */
    return this.toCite(cite, taskCreatedAt, await this.peopleOf([cite]));
  }

  /**
   * Xóa đoạn trích.
   * @param citeId  id đoạn trích
   * @param userId  người xóa
   * @throws        ApiException 404 · 403 (như editCite)
   */
  async removeCite(citeId: string, userId: string): Promise<void> {
    await this.editableCite(citeId, userId);
    /* JUST FOR DEMO: START · xóa khỏi kho tạm. Bản thật: xóa dòng TaskCite (bước 9) */
    this.citeStore.remove(citeId);
    /* JUST FOR DEMO: END */
  }

  /**
   * Đoạn trích mình sửa được.
   * @param citeId  id đoạn trích
   * @param userId  người sửa
   * @returns       đoạn trích, lúc thêm việc
   * @throws        ApiException 404 không có đoạn trích, việc chứa nó mình không xem được · 403 không sửa được đoạn trích của việc
   */
  private async editableCite(citeId: string, userId: string): Promise<{ cite: StoredCite; taskCreatedAt: Date }> {
    const cite = this.citeStore.find(citeId);
    const visible = cite && (await this.tasksService.findVisibleTask(cite.taskId, userId).catch(() => null));
    if (!cite || !visible) throw new ApiException(404, CITE_MESSAGES.notFound);
    if (!canEditCitesOf(visible.row, visible.access, userId)) throw new ApiException(403, CITE_MESSAGES.forbidden);
    return { cite, taskCreatedAt: visible.row.createdAt };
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
   * Nguồn chứa một tệp (tệp gốc), hoặc tổ hợp chứa nó (tệp riêng).
   * @param fileId  id tệp
   * @returns       nguồn / tổ hợp: id, nhóm sở hữu, các nhóm được chia sẻ, tên tệp, các tệp (tệp gốc / mọi tệp riêng theo thứ tự); tệp không thuộc nguồn, tổ hợp nào: null
   */
  private async ownerOfFile(fileId: string) {
    const select = { id: true, teamId: true, shares: { select: { teamId: true } } } as const;
    const file = await this.prisma.fileObject.findUnique({
      where: { id: fileId },
      select: { name: true, source: { select: { ...select, file: true } }, groupFile: { select: { group: { select: { ...select, files: { orderBy: { position: 'asc' }, select: { file: true } } } } } } },
    });
    const owner = file?.source ?? file?.groupFile?.group;
    if (!file || !owner) return null;
    const files = file.source ? [file.source.file] : file.groupFile!.group.files.map((groupFile) => groupFile.file);
    return { kind: file.source ? ('source' as const) : ('group' as const), id: owner.id, teamId: owner.teamId, shares: owner.shares.map((share) => share.teamId), fileName: file.name, files };
  }

  /**
   * Người thêm của các đoạn trích.
   * @param cites  đoạn trích
   * @returns      người theo id (tài khoản đã xóa: không có)
   */
  private async peopleOf(cites: readonly StoredCite[]): Promise<Map<string, Person>> {
    const userIds = [...new Set(cites.flatMap((cite) => (cite.byId ? [cite.byId] : [])))];
    const users = await this.prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } });
    return new Map(users.map((user) => [user.id, user]));
  }

  /**
   * Đoạn trích theo CiteSchema.
   * @param cite           đoạn trích trong kho
   * @param taskCreatedAt  lúc thêm việc (lúc thêm của đoạn trích mẫu)
   * @param people         người thêm theo id
   * @returns              đoạn trích
   */
  private toCite(cite: StoredCite, taskCreatedAt: Date, people: ReadonlyMap<string, Person>): Cite {
    return {
      id: cite.id,
      fileId: cite.fileId,
      place: cite.place,
      text: cite.text,
      by: (cite.byId && people.get(cite.byId)) || null,
      ai: cite.ai,
      at: toVietnamTime(cite.at ?? taskCreatedAt),
    };
  }
}
