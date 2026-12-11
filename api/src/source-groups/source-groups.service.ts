/* Tổ hợp nguồn (docs 06, mục Tổ hợp): danh sách (Kho nguồn, Nguồn của tôi), trang tổ hợp, thêm, sửa (nguồn, tệp riêng), xóa, chia sẻ.
   Quyền như nguồn (sourceViewFrom): xem khi có một trong ba quyền nguồn ở nhóm sở hữu hoặc một nhóm được chia sẻ; thêm, sửa khi có Thêm, sửa nguồn,
   chia sẻ khi có Chia sẻ nguồn ở nhóm sở hữu. Nguồn của tổ hợp: nguồn nhóm sở hữu dùng được (Cá nhân: Nguồn của tôi); sửa thì giữ được nguồn đang có.
   Việc thuộc tổ hợp: nguồn của việc (TaskSource) luôn là các nguồn của tổ hợp; sửa nguồn của tổ hợp thì đổi theo.
   Trạng thái trích việc, số việc, Lịch sử chỉ tính việc mình xem được (visibleTasksSql; docs 03). */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  SOURCE_GROUP_MESSAGES,
  SOURCE_MESSAGES,
  TAG_MESSAGES,
  canEditSources,
  canShareSources,
  canSources,
  sourceGroupFormErrors,
  taskStatusOf,
  type CreateSourceGroupRequest,
  type EditSourceGroupRequest,
  type ListQuery,
  type SetItemTagsRequest,
  type ShareSourceRequest,
  type SourceGroupDetail,
  type SourceGroupEvent,
  type SourceGroupPageResponse,
  type SourceGroupPickResponse,
  type SourceGroupSummary,
  type SourceSummary,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { countListByField, findListPage, sortByIds } from '../common/list-page';
import { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import { Prisma } from '../generated/prisma/client';
import { DriveFilesService } from '../drive/drive-files.service';
import { FilesService, newFileChoice, type NewFile, type UploadedFile } from '../files/files.service';
import { groupsOfTeams, sourceViewFrom, sourcesOfTeams, type SourceView, type Viewer } from '../sources/source-access';
import { deleteGroups } from '../sources/source-removal';
import { TEAM_SELECT, taskTeamIdOf, teamOf, visibleSharedTeams } from '../sources/source-teams';
import { SourcesService } from '../sources/sources.service';
import { ITEM_TAGS_SELECT, itemTagsOf, removedTagIds, tagLayerOf } from '../tags/item-tags';
import { resolveTagInputs } from '../tags/tag-lists';
import { visibleTasksSql } from '../tasks/task-list-source';
import { removeStrayCites } from '../tasks/task-sources';
import { personalTeamId } from '../teams/personal-team';
import { sourceGroupListSource } from './source-group-list-source';

/** Người đọc kèm (tạo, đưa vào, tải lên). */
const PERSON_SELECT = { select: { id: true, name: true } } as const;

/** Các bảng đọc kèm tổ hợp: nhóm sở hữu, nhóm được chia sẻ, nguồn (theo thứ tự), tệp riêng (theo thứ tự), người thêm. */
const GROUP_INCLUDE = {
  team: { select: TEAM_SELECT },
  shares: { select: { team: { select: TEAM_SELECT } } },
  items: { orderBy: { position: 'asc' }, include: { addedBy: PERSON_SELECT, source: { select: { id: true, title: true } } } },
  files: { orderBy: { position: 'asc' }, include: { file: true, addedBy: PERSON_SELECT } },
  createdBy: PERSON_SELECT,
  tags: ITEM_TAGS_SELECT,
  // Số việc thuộc tổ hợp ở mọi nhóm (khóa nút xóa)
  _count: { select: { tasks: true } },
} satisfies Prisma.SourceGroupInclude;

type GroupRow = Prisma.SourceGroupGetPayload<{ include: typeof GROUP_INCLUDE }>;

@Injectable()
export class SourceGroupsService {
  /**
   * @param prisma          đọc, ghi tổ hợp
   * @param filesService    lưu, đọc, xóa tệp riêng
   * @param sourcesService  nguồn trong tổ hợp (theo SourceSummarySchema), nhóm chia sẻ được, phạm vi Nguồn của tôi
   * @param driveFiles      kiểm tệp riêng chọn trên Drive bằng token của người gửi
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly filesService: FilesService,
    private readonly sourcesService: SourcesService,
    private readonly driveFiles: DriveFilesService,
  ) {}

  /**
   * Quyền xem một tổ hợp.
   * @param row     dòng tổ hợp
   * @param viewer  người xem
   * @returns       SourceView; không xem được: null
   */
  private viewOf(row: Pick<GroupRow, 'teamId' | 'shares'>, viewer: Viewer): SourceView | null {
    return sourceViewFrom(viewer.accessByTeam, row.teamId, row.shares.map((share) => share.team.id));
  }

  /**
   * Các tổ hợp có việc mình xem được thuộc tổ hợp (Đã trích việc), kèm số việc.
   * @param groupIds  các tổ hợp
   * @param viewer    người xem
   * @returns         các cặp id tổ hợp, id việc
   */
  private async visibleTasks(groupIds: readonly string[], viewer: Viewer): Promise<{ groupId: string; taskId: number }[]> {
    if (!groupIds.length) return [];
    return this.prisma.$queryRaw<{ groupId: string; taskId: number }[]>`
      SELECT t."groupId" AS "groupId", t.id AS "taskId" FROM "Task" t
      WHERE t."groupId" IN (${Prisma.join(groupIds)}) AND ${visibleTasksSql(viewer.userId, viewer.accessByTeam)}`;
  }

  /**
   * Các dòng tổ hợp theo SourceGroupSummarySchema (đọc kèm nguồn, trạng thái trích việc).
   * @param rows    dòng tổ hợp mình xem được
   * @param viewer  người xem
   * @returns       tổ hợp ở danh sách, cùng thứ tự
   */
  private async summariesOf(rows: GroupRow[], viewer: Viewer): Promise<SourceGroupSummary[]> {
    const sources = await this.sourcesService.summariesByIds([...new Set(rows.flatMap((row) => row.items.map((item) => item.sourceId)))], viewer);
    const extracted = new Set((await this.visibleTasks(rows.map((row) => row.id), viewer)).map((task) => task.groupId));
    return rows.map((row) => this.toSummary(row, this.viewOf(row, viewer)!, viewer, sources, extracted.has(row.id)));
  }

  /**
   * Tổ hợp theo SourceGroupSummarySchema.
   * @param row        dòng tổ hợp
   * @param view       quyền của người xem ở nhóm sở hữu
   * @param viewer     người xem
   * @param sources    nguồn trong các tổ hợp, theo id
   * @param extracted  có việc mình xem được thuộc tổ hợp
   * @returns          tổ hợp ở danh sách
   */
  private toSummary(row: GroupRow, view: SourceView, viewer: Viewer, sources: ReadonlyMap<string, SourceSummary>, extracted: boolean): SourceGroupSummary {
    return {
      id: row.id,
      team: teamOf(row.team, viewer),
      shared: visibleSharedTeams(row.shares, viewer),
      viaShare: !view.ownerAccess,
      title: row.title,
      description: row.description as unknown as SourceGroupSummary['description'],
      sources: row.items.flatMap((item) => sources.get(item.sourceId) ?? []),
      files: row.files.map(({ file }) => this.filesService.sourceFileOf(file)),
      createdBy: row.createdBy,
      createdAt: toVietnamTime(row.createdAt),
      canEdit: !!view.ownerAccess && canEditSources(view.ownerAccess),
      canShare: !!view.ownerAccess && canShareSources(view.ownerAccess),
      inUse: row._count.tasks > 0,
      extract: extracted ? 'done' : 'new',
      ...itemTagsOf(row.tags, row.team, row.shares, viewer),
    };
  }

  /**
   * Một trang tổ hợp.
   * @param teamIds     các nhóm của danh sách (tổ hợp của các nhóm và tổ hợp chia sẻ cho các nhóm)
   * @param viewTeamId  Kho nguồn đang xem; Nguồn của tôi: null
   * @param listQuery   trang, tìm, sắp xếp, lọc
   * @param viewer      người xem
   * @returns           theo SourceGroupPageResponseSchema
   */
  private async page(teamIds: string[], viewTeamId: string | null, listQuery: ListQuery, viewer: Viewer): Promise<SourceGroupPageResponse> {
    await this.filesService.checkMissing(await this.prisma.fileObject.findMany({ where: { groupFile: { group: groupsOfTeams(teamIds) } } }));
    const visibleTasks = visibleTasksSql(viewer.userId, viewer.accessByTeam);
    const { ids, ...pageMeta } = await findListPage<string>(this.prisma, sourceGroupListSource(teamIds, viewTeamId, viewer.userId, visibleTasks), listQuery);
    const rows = await this.prisma.sourceGroup.findMany({ where: { id: { in: ids } }, include: GROUP_INCLUDE });
    return { groups: await this.summariesOf(sortByIds(ids, rows, (row) => row.id), viewer), ...pageMeta };
  }

  /**
   * Tổ hợp nguồn ở Kho nguồn của một nhóm (quyền đã kiểm ở TeamAccessGuard): tổ hợp của nhóm và tổ hợp nhóm khác chia sẻ cho.
   * @param teamId     nhóm
   * @param userId     người xem
   * @param listQuery  trang, tìm, sắp xếp, lọc
   * @returns          một trang tổ hợp
   */
  async listTeam(teamId: string, userId: string, listQuery: ListQuery): Promise<SourceGroupPageResponse> {
    return this.page([teamId], teamId, listQuery, await this.sourcesService.viewerOf(userId));
  }

  /**
   * Tổ hợp nguồn ở Nguồn của tôi: tổ hợp ở mọi nhóm mình vào được Kho nguồn (kể cả nhóm cá nhân) và tổ hợp chia sẻ cho các nhóm đó.
   * @param userId     người xem
   * @param listQuery  trang, tìm, sắp xếp, lọc
   * @returns          một trang tổ hợp
   */
  async listMine(userId: string, listQuery: ListQuery): Promise<SourceGroupPageResponse> {
    const viewer = await this.sourcesService.viewerOf(userId);
    return this.page(this.sourcesService.sourceTeams(viewer), null, listQuery, viewer);
  }

  /**
   * Số tổ hợp ở Kho nguồn của một nhóm có từng tag nguồn của nhóm (khung Tag nguồn, thẻ Tổ hợp nguồn); quyền đã kiểm ở TagsService.
   * @param teamId  nhóm
   * @param userId  người xem
   * @returns       số tổ hợp theo id tag, khóa '' = chưa có tag
   */
  async countTeamByTag(teamId: string, userId: string): Promise<Record<string, number>> {
    const viewer = await this.sourcesService.viewerOf(userId);
    return countListByField(this.prisma, sourceGroupListSource([teamId], teamId, userId, visibleTasksSql(userId, viewer.accessByTeam)), 'tag');
  }

  /**
   * Số tổ hợp ở Nguồn của tôi có từng tag cá nhân (khung Tag nguồn, thẻ Tổ hợp nguồn).
   * @param userId  người xem
   * @returns       số tổ hợp theo id tag, khóa '' = chưa có tag
   */
  async countMineByTag(userId: string): Promise<Record<string, number>> {
    const viewer = await this.sourcesService.viewerOf(userId);
    return countListByField(this.prisma, sourceGroupListSource(this.sourcesService.sourceTeams(viewer), null, userId, visibleTasksSql(userId, viewer.accessByTeam)), 'tag');
  }

  /**
   * Ô Nguồn của form việc, Tổ hợp nguồn: tổ hợp của nhóm của việc và tổ hợp chia sẻ cho nhóm (việc cá nhân: tổ hợp ở Nguồn của tôi), mới tạo trước.
   * @param teamId  nhóm của việc; việc cá nhân: null
   * @param userId  người xem
   * @returns       theo SourceGroupPickResponseSchema; không có quyền xem nguồn ở nhóm: rỗng
   * @throws        ApiException 404 không ở nhóm
   */
  async pick(teamId: string | null, userId: string): Promise<SourceGroupPickResponse> {
    const viewer = await this.sourcesService.viewerOf(userId);
    const access = viewer.accessByTeam.get(teamId ?? personalTeamId(userId));
    if (!access) throw new ApiException(404, SOURCE_GROUP_MESSAGES[404]);
    if (!canSources(access)) return { canAdd: false, groups: [] };

    const teamIds = access.personal ? this.sourcesService.sourceTeams(viewer) : [teamId!];
    await this.filesService.checkMissing(await this.prisma.fileObject.findMany({ where: { groupFile: { group: groupsOfTeams(teamIds) } } }));
    const rows = await this.prisma.sourceGroup.findMany({ where: groupsOfTeams(teamIds), include: GROUP_INCLUDE, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }] });
    return { canAdd: canEditSources(access), groups: await this.summariesOf(rows, viewer) };
  }

  /**
   * Đọc một tổ hợp mình xem được.
   * @param groupId  id tổ hợp
   * @param userId   người xem
   * @returns        dòng tổ hợp, quyền ở nhóm sở hữu, người xem
   * @throws         ApiException 404 không có tổ hợp, hoặc không xem được
   */
  private async findVisible(groupId: string, userId: string): Promise<{ row: GroupRow; view: SourceView; viewer: Viewer }> {
    const row = await this.prisma.sourceGroup.findUnique({ where: { id: groupId }, include: GROUP_INCLUDE });
    const viewer = await this.sourcesService.viewerOf(userId);
    const view = row && this.viewOf(row, viewer);
    if (!row || !view) throw new ApiException(404, SOURCE_GROUP_MESSAGES[404]);
    return { row, view, viewer };
  }

  /**
   * Đọc một tổ hợp mình sửa được.
   * @param groupId  id tổ hợp
   * @param userId   người sửa
   * @returns        dòng tổ hợp, người xem
   * @throws         ApiException 404 không xem được · 403 không có Thêm, sửa nguồn ở nhóm sở hữu
   */
  private async findEditable(groupId: string, userId: string): Promise<{ row: GroupRow; viewer: Viewer }> {
    const { row, view, viewer } = await this.findVisible(groupId, userId);
    if (!view.ownerAccess || !canEditSources(view.ownerAccess)) throw new ApiException(403, SOURCE_GROUP_MESSAGES[403]);
    return { row, viewer };
  }

  /**
   * Trang tổ hợp: kiểm tệp riêng (Mất tệp, Tệp đã sửa), số việc, Lịch sử.
   * @param groupId  id tổ hợp
   * @param userId   người xem
   * @returns        theo SourceGroupDetailSchema
   * @throws         ApiException 404 (findVisible)
   */
  async get(groupId: string, userId: string): Promise<SourceGroupDetail> {
    // Kiểm tệp riêng trước rồi đọc lại, để tệp riêng theo lần kiểm này
    const unchecked = await this.findVisible(groupId, userId);
    await this.filesService.checkMissing(unchecked.row.files.map(({ file }) => file));
    const { row, viewer } = await this.findVisible(groupId, userId);
    const taskIds = (await this.visibleTasks([row.id], viewer)).map((task) => task.taskId);
    const tasks = await this.prisma.task.findMany({
      where: { id: { in: taskIds } },
      select: { id: true, title: true, status: true, due: true, doneAt: true, ai: true, groupLinkedAt: true, createdAt: true, groupLinkedBy: PERSON_SELECT },
    });
    const [summary] = await this.summariesOf([row], viewer);

    // Lịch sử: tạo tổ hợp, thêm nguồn, tải lên tệp riêng (mỗi lần lưu một dòng), gắn vào việc (việc mình xem được), cũ nhất trước
    const now = toVietnamTime(new Date());
    const event = (fields: Partial<SourceGroupEvent> & Pick<SourceGroupEvent, 'kind' | 'by' | 'at'>): SourceGroupEvent => ({ ai: false, source: null, fileCount: 0, task: null, ...fields });
    const uploads = new Map<string, SourceGroupEvent>();
    for (const { addedAt, addedBy } of row.files) {
      const key = `${addedAt.getTime()}:${addedBy?.id ?? ''}`;
      const upload = uploads.get(key) ?? event({ kind: 'addFiles', by: addedBy, at: toVietnamTime(addedAt) });
      uploads.set(key, { ...upload, fileCount: upload.fileCount + 1 });
    }
    const history: SourceGroupEvent[] = [
      event({ kind: 'create', by: row.createdBy, at: toVietnamTime(row.createdAt) }),
      ...row.items.map((item) => event({ kind: 'addSource', by: item.addedBy, at: toVietnamTime(item.addedAt), source: item.source })),
      ...uploads.values(),
      ...tasks.map((task) =>
        event({
          kind: 'link',
          by: task.groupLinkedBy,
          ai: task.ai && !task.groupLinkedBy,
          at: toVietnamTime(task.groupLinkedAt ?? task.createdAt),
          task: { id: task.id, title: task.title, status: taskStatusOf({ status: task.status, due: task.due && toVietnamTime(task.due), doneAt: task.doneAt && toVietnamTime(task.doneAt) }, now) },
        }),
      ),
    ].sort((first, second) => first.at.localeCompare(second.at));

    return { ...summary!, taskCount: taskIds.length, history, taskTeamId: taskTeamIdOf(row.team, row.shares, viewer) };
  }

  /**
   * Kiểm nguồn chọn ở form: nguồn nhóm sở hữu dùng được (nguồn của nhóm, nhóm khác chia sẻ cho; Cá nhân: Nguồn của tôi); nguồn đang có thì giữ được.
   * @param teamId     nhóm sở hữu
   * @param sourceIds  các nguồn chọn ở form
   * @param viewer     người thêm / sửa
   * @param kept       sửa: các nguồn đang có
   * @returns          id các nguồn, bỏ trùng, giữ thứ tự
   * @throws           ApiException 422 có nguồn không dùng được
   */
  private async checkSources(teamId: string, sourceIds: readonly string[], viewer: Viewer, kept: readonly string[] = []): Promise<string[]> {
    const chosen = [...new Set(sourceIds)];
    const fresh = chosen.filter((sourceId) => !kept.includes(sourceId));
    if (!fresh.length) return chosen;
    const teamIds = viewer.accessByTeam.get(teamId)?.personal ? this.sourcesService.sourceTeams(viewer) : [teamId];
    const usable = await this.prisma.source.count({ where: { id: { in: fresh }, ...sourcesOfTeams(teamIds) } });
    if (usable !== fresh.length) throw new ApiException(422, SOURCE_GROUP_MESSAGES.sourceNotAllowed);
    return chosen;
  }

  /**
   * Kiểm các ô như form, và tệp riêng.
   * @param groupInput  các ô
   * @param kept        số tệp riêng giữ lại
   * @param newFiles    tệp riêng mới
   * @throws            ApiException 422 kèm câu báo của ô đầu tiên sai
   */
  private check(groupInput: Pick<EditSourceGroupRequest, 'title' | 'tags'>, kept: number, newFiles: readonly NewFile[]): void {
    const errors = sourceGroupFormErrors(groupInput, { kept, added: newFiles.map(newFileChoice) });
    const first = Object.values(errors).find(Boolean);
    if (first) throw new ApiException(422, first);
  }

  /**
   * Tệp riêng mới: tệp tải lên, rồi tệp chọn trên Drive (kiểm bằng token của người gửi: chỉ tài khoản Drive của chính mình; tên, cỡ lấy từ Google).
   * Kiểm trước các ô và tệp tải lên (số tệp tính cả tệp Drive) để không gọi Google khi form sai.
   * @param groupInput  các ô (driveFiles)
   * @param kept        số tệp riêng giữ lại
   * @param uploads     tệp tải lên
   * @param userId      người gửi
   * @returns           tệp riêng mới theo thứ tự lưu
   * @throws            ApiException 422 ô sai, tệp Drive không đọc được
   */
  private async newFilesOf(groupInput: CreateSourceGroupRequest | EditSourceGroupRequest, kept: number, uploads: readonly UploadedFile[], userId: string): Promise<NewFile[]> {
    this.check(groupInput, kept + groupInput.driveFiles.length, uploads.map((upload) => ({ upload })));
    const chosen: NewFile[] = [];
    for (const choice of groupInput.driveFiles) chosen.push({ drive: await this.driveFiles.choose(userId, choice) });
    const newFiles: NewFile[] = [...uploads.map((upload) => ({ upload })), ...chosen];
    this.check(groupInput, kept, newFiles);
    return newFiles;
  }

  /**
   * Thêm tổ hợp vào nhóm ở Thuộc nhóm (null: nhóm cá nhân); nguồn, tệp riêng đưa vào bởi người thêm.
   * @param groupInput  các ô
   * @param uploads     tệp riêng
   * @param userId      người thêm
   * @returns           tổ hợp vừa thêm
   * @throws            ApiException 422 ô sai, nguồn không dùng được · 403 không có Thêm, sửa nguồn ở nhóm, hoặc chọn Chia sẻ cho mà không có Chia sẻ nguồn (không ở nhóm: 404)
   */
  async create(groupInput: CreateSourceGroupRequest, uploads: readonly UploadedFile[], userId: string): Promise<SourceGroupDetail> {
    const teamId = groupInput.teamId ?? personalTeamId(userId);
    const viewer = await this.sourcesService.viewerOf(userId);
    const access = viewer.accessByTeam.get(teamId);
    if (!access || !canSources(access)) throw new ApiException(404, SOURCE_MESSAGES[404]);
    if (!canEditSources(access)) throw new ApiException(403, SOURCE_GROUP_MESSAGES[403]);
    if (groupInput.sharedTeamIds.length && !canShareSources(access)) throw new ApiException(403, SOURCE_MESSAGES.shareForbidden);
    const sharedTeamIds = await this.sourcesService.nextShares(teamId, groupInput.sharedTeamIds, [], userId);
    const sourceIds = await this.checkSources(teamId, groupInput.sourceIds, viewer);
    const newFiles = await this.newFilesOf(groupInput, 0, uploads, userId);
    const tagIds = await resolveTagInputs(this.prisma, teamId, 'source', groupInput.tags, true, TAG_MESSAGES.editForbidden.source);

    const now = new Date();
    const groupId = await this.filesService.withNewFiles(newFiles, async (transaction, files) => {
      const created = await transaction.sourceGroup.create({
        data: {
          id: randomUUID(),
          teamId,
          title: groupInput.title.trim(),
          description: groupInput.description as unknown as Prisma.InputJsonValue,
          createdById: userId,
          createdAt: now,
          items: { create: sourceIds.map((sourceId, position) => ({ sourceId, position, addedAt: now, addedById: userId })) },
          files: { create: files.map((file, position) => ({ fileId: file.id, position, addedAt: now, addedById: userId })) },
          shares: { create: sharedTeamIds.map((sharedTeamId) => ({ teamId: sharedTeamId })) },
          tags: { create: tagIds.map((tagId) => ({ tagId })) },
        },
      });
      return created.id;
    });
    return this.get(groupId, userId);
  }

  /**
   * Sửa tổ hợp: tên, mô tả, nguồn (nguồn mới đưa vào cuối, bởi người sửa; việc thuộc tổ hợp đổi nguồn theo), tệp riêng (bỏ thì xóa tệp, tệp mới thêm vào cuối).
   * @param groupId     id tổ hợp
   * @param groupInput  các ô
   * @param uploads     tệp riêng mới
   * @param userId      người sửa
   * @returns           tổ hợp sau khi sửa
   * @throws            ApiException 404 không xem được · 403 không có Thêm, sửa nguồn · 422 ô sai, nguồn không dùng được, tệp giữ lại không thuộc tổ hợp
   */
  async update(groupId: string, groupInput: EditSourceGroupRequest, uploads: readonly UploadedFile[], userId: string): Promise<SourceGroupDetail> {
    const { row, viewer } = await this.findEditable(groupId, userId);
    const currentFileIds = row.files.map(({ fileId }) => fileId);
    const keepFileIds = [...new Set(groupInput.keepFileIds)];
    if (keepFileIds.some((fileId) => !currentFileIds.includes(fileId))) throw new ApiException(422, SOURCE_GROUP_MESSAGES.fileNotInGroup);
    const currentSourceIds = row.items.map((item) => item.sourceId);
    const sourceIds = await this.checkSources(row.teamId, groupInput.sourceIds, viewer, currentSourceIds);
    const newFiles = await this.newFilesOf(groupInput, keepFileIds.length, uploads, userId);
    const removedFiles = row.files.filter(({ fileId }) => !keepFileIds.includes(fileId)).map(({ file }) => file);
    const tagIds = await resolveTagInputs(this.prisma, row.teamId, 'source', groupInput.tags, true, TAG_MESSAGES.editForbidden.source);

    const now = new Date();
    await this.filesService.withNewFiles(newFiles, async (transaction, files) => {
      // Ô Tag: thay các tag của nhóm sở hữu (tổ hợp cá nhân: tag cá nhân), không đụng tag của nhóm khác, của người khác
      await transaction.sourceGroup.update({
        where: { id: groupId },
        data: {
          title: groupInput.title.trim(),
          description: groupInput.description as unknown as Prisma.InputJsonValue,
          tags: { deleteMany: { tagId: { in: removedTagIds(row.tags, row.teamId, tagIds) } }, createMany: { data: tagIds.map((tagId) => ({ tagId })), skipDuplicates: true } },
        },
      });

      // Nguồn: bỏ nguồn không còn chọn, đưa nguồn mới vào, xếp lại thứ tự theo form
      await transaction.sourceGroupItem.deleteMany({ where: { groupId, sourceId: { notIn: sourceIds } } });
      for (const [position, sourceId] of sourceIds.entries()) {
        await transaction.sourceGroupItem.upsert({
          where: { groupId_sourceId: { groupId, sourceId } },
          create: { groupId, sourceId, position, addedAt: now, addedById: userId },
          update: { position },
        });
      }

      // Việc thuộc tổ hợp: nguồn của việc đổi theo nguồn của tổ hợp
      const tasks = await transaction.task.findMany({ where: { groupId }, select: { id: true } });
      await transaction.taskSource.deleteMany({ where: { taskId: { in: tasks.map((task) => task.id) }, sourceId: { notIn: sourceIds } } });
      await transaction.taskSource.createMany({
        data: tasks.flatMap((task) => sourceIds.map((sourceId, index) => ({ taskId: task.id, sourceId, linkedById: userId, linkedAt: new Date(now.getTime() + index) }))),
        skipDuplicates: true,
      });
      await removeStrayCites(transaction, tasks.map((task) => task.id));

      // Tệp riêng: xóa tệp bỏ khỏi danh sách, xếp lại tệp giữ lại, thêm tệp mới vào cuối
      await transaction.fileObject.deleteMany({ where: { id: { in: removedFiles.map((file) => file.id) } } });
      for (const [position, fileId] of keepFileIds.entries()) await transaction.sourceGroupFile.update({ where: { fileId }, data: { position } });
      await transaction.sourceGroupFile.createMany({
        data: files.map((file, index) => ({ fileId: file.id, groupId, position: keepFileIds.length + index, addedAt: now, addedById: userId })),
      });
    });
    await Promise.all(removedFiles.map((file) => this.filesService.removeStored(file)));
    return this.get(groupId, userId);
  }

  /**
   * Xóa tổ hợp: bỏ nguồn trong tổ hợp (nguồn vẫn còn), xóa tệp riêng (dòng tệp, tệp trên ổ đĩa).
   * @param groupId  id tổ hợp
   * @param userId   người xóa
   * @throws         ApiException 404 không xem được · 403 không có Thêm, sửa nguồn ở nhóm sở hữu · 409 còn việc thuộc tổ hợp (mọi nhóm)
   */
  async remove(groupId: string, userId: string): Promise<void> {
    await this.findEditable(groupId, userId);

    // Kiểm lại trong giao dịch: có việc vừa chọn tổ hợp thì chặn
    const files = await this.prisma.$transaction(async (transaction) => {
      if (await transaction.task.count({ where: { groupId } })) throw new ApiException(409, SOURCE_GROUP_MESSAGES.inUse);
      return deleteGroups(transaction, [groupId]);
    });
    await Promise.all(files.map((file) => this.filesService.removeStored(file)));
  }

  /**
   * Lưu danh sách nhóm được chia sẻ (hộp Chia sẻ cho nhóm khác).
   * @param groupId     id tổ hợp
   * @param shareInput  các nhóm tích
   * @param userId      người lưu
   * @returns           tổ hợp sau khi lưu
   * @throws            ApiException 404 không xem được · 403 không có Chia sẻ nguồn ở nhóm sở hữu
   */
  async share(groupId: string, shareInput: ShareSourceRequest, userId: string): Promise<SourceGroupDetail> {
    const { row, view } = await this.findVisible(groupId, userId);
    if (!view.ownerAccess || !canShareSources(view.ownerAccess)) throw new ApiException(403, SOURCE_MESSAGES.shareForbidden);

    const teamIds = await this.sourcesService.nextShares(row.teamId, shareInput.teamIds, row.shares.map((share) => share.team.id), userId);
    const unshared = row.shares.map((share) => share.team.id).filter((teamId) => !teamIds.includes(teamId));
    await this.prisma.$transaction([
      this.prisma.sourceGroupShare.deleteMany({ where: { groupId } }),
      this.prisma.sourceGroupShare.createMany({ data: teamIds.map((teamId) => ({ groupId, teamId })) }),
      // Nhóm thôi được chia sẻ: bỏ các tag của nhóm đó gắn cho tổ hợp
      this.prisma.sourceGroupTag.deleteMany({ where: { groupId, tag: { teamId: { in: unshared } } } }),
    ]);
    return this.get(groupId, userId);
  }

  /**
   * Thay các tag của một nhóm hoặc của tôi cho tổ hợp (mục Tag ở trang tổ hợp; đã chờ 10 giây ở giao diện), như SourcesService.setTags.
   * @param groupId    id tổ hợp
   * @param tagsInput  nhóm (null: tag cá nhân), các tag mới
   * @param userId     người đặt
   * @returns          tổ hợp sau khi đổi
   * @throws           ApiException 404 không xem được · 422 nhóm không có tổ hợp trong Kho nguồn, tag không thuộc danh sách · 403 không có Thêm, sửa nguồn ở nhóm
   */
  async setTags(groupId: string, tagsInput: SetItemTagsRequest, userId: string): Promise<SourceGroupDetail> {
    const { row, viewer } = await this.findVisible(groupId, userId);
    const tagTeamId = tagLayerOf(tagsInput.teamId, row.teamId, row.shares.map((share) => share.team.id), viewer);
    const tagIds = await resolveTagInputs(this.prisma, tagTeamId, 'source', tagsInput.tags, true, TAG_MESSAGES.editForbidden.source);
    await this.prisma.$transaction([
      this.prisma.sourceGroupTag.deleteMany({ where: { groupId, tagId: { in: removedTagIds(row.tags, tagTeamId, tagIds) } } }),
      this.prisma.sourceGroupTag.createMany({ data: tagIds.map((tagId) => ({ groupId, tagId })), skipDuplicates: true }),
    ]);
    return this.get(groupId, userId);
  }
}
