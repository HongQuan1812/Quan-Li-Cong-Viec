/* Nguồn (docs 06): danh sách (Kho nguồn, Nguồn của tôi), thẻ Dung lượng nguồn, trang nguồn, thêm, sửa, xóa, chia sẻ, chủ thể ban hành gợi ý, nguồn chọn được ở form việc.
   Trạng thái trích việc, số việc, Lịch sử (gắn vào việc) chỉ tính việc mình xem được (visibleTasksSql; docs 03).
   Quyền: xem khi có một trong ba quyền nguồn ở nhóm sở hữu hoặc một nhóm được chia sẻ (sourceViewFrom); thêm, sửa khi có Thêm, sửa nguồn,
   chia sẻ khi có Chia sẻ nguồn ở nhóm sở hữu. Xem được tổ hợp thì xem được nguồn trong tổ hợp. Tên nhóm riêng tư mình không ở không trả về.
   Trang nguồn có mục Tổ hợp (tổ hợp mình xem được chứa nguồn), Lịch sử có Đưa vào tổ hợp; thẻ Dung lượng nguồn có phần Tổ hợp (tệp riêng), phần Google Drive.
   Tệp gốc tải lên từ máy, hoặc chọn trên Google Drive (kiểm bằng token của chính người gửi, docs 10); sửa mà không gửi tệp thì giữ tệp cũ. */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  SOURCE_MESSAGES,
  TAG_MESSAGES,
  canEditSources,
  canShareSources,
  canSources,
  sourceFormErrors,
  sourceStorageOf,
  sourceTypeOf,
  taskStatusOf,
  transcriptFor,
  type CreateSourceRequest,
  type EditSourceRequest,
  type SetItemTagsRequest,
  type ShareSourceRequest,
  type ListQuery,
  type SourceDetail,
  type SourceEvent,
  type SourceIssuersResponse,
  type SourcePageResponse,
  type SourcePickResponse,
  type SourceShareTeamsResponse,
  type SourceStorageResponse,
  type SourceSummary,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { countListByField, findListPage, sortByIds } from '../common/list-page';
import { PrismaService } from '../common/prisma.service';
import { fromVietnamTime, toVietnamTime } from '../common/vietnam-time';
import { Prisma } from '../generated/prisma/client';
import { DriveFilesService } from '../drive/drive-files.service';
import { FilesService, newFileChoice, type NewFile, type UploadedFile } from '../files/files.service';
import { ITEM_TAGS_SELECT, itemTagsOf, removedTagIds, tagLayerOf } from '../tags/item-tags';
import { resolveTagInputs } from '../tags/tag-lists';
import { visibleTasksSql } from '../tasks/task-list-source';
import { personalTeamId } from '../teams/personal-team';
import { deleteSources } from './source-removal';
import { accessByTeamOf, groupTeamIdsOf, groupsOfTeams, sourceViewFrom, sourcesOfTeams, type SourceView, type Viewer } from './source-access';
import { sourceListSource } from './source-list-source';
import { TEAM_SELECT, taskTeamIdOf, teamOf, visibleSharedTeams } from './source-teams';

/** Các bảng đọc kèm nguồn: nhóm sở hữu, nhóm được chia sẻ, tệp gốc, người thêm, các tổ hợp chứa nguồn (xem qua tổ hợp, mục Tổ hợp, Lịch sử). */
const SOURCE_INCLUDE = {
  team: { select: TEAM_SELECT },
  shares: { select: { team: { select: TEAM_SELECT } } },
  file: true,
  createdBy: { select: { id: true, name: true } },
  tags: ITEM_TAGS_SELECT,
  groupItems: {
    select: {
      addedAt: true,
      addedBy: { select: { id: true, name: true } },
      group: { select: { id: true, title: true, createdAt: true, teamId: true, shares: { select: { teamId: true } }, _count: { select: { items: true } } } },
    },
  },
  // Số việc gắn nguồn ở mọi nhóm (khóa nút xóa)
  _count: { select: { tasks: true } },
} satisfies Prisma.SourceInclude;

type SourceRow = Prisma.SourceGetPayload<{ include: typeof SOURCE_INCLUDE }>;

@Injectable()
export class SourcesService {
  /**
   * @param prisma        đọc, ghi nguồn
   * @param filesService  lưu, đọc tệp gốc
   * @param driveFiles    kiểm tệp chọn trên Google Drive
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly filesService: FilesService,
    private readonly driveFiles: DriveFilesService,
  ) {}

  /**
   * Nguồn theo SourceSummarySchema.
   * @param row     dòng nguồn
   * @param view    quyền của người xem ở nhóm sở hữu
   * @param file       tệp gốc đã kiểm (còn không, đã sửa không)
   * @param viewer     người xem
   * @param extracted  có việc mình xem được gắn nguồn (Đã trích việc)
   * @returns          nguồn ở danh sách
   */
  private toSummary(row: SourceRow, view: SourceView, file: SourceSummary['file'], viewer: Viewer, extracted: boolean): SourceSummary {
    return {
      id: row.id,
      team: teamOf(row.team, viewer),
      shared: visibleSharedTeams(row.shares, viewer),
      viaShare: !view.ownerAccess,
      title: row.title,
      type: row.type,
      issuer: row.issuer,
      date: toVietnamTime(row.date),
      file,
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
   * Các việc gắn một trong các nguồn mà mình xem được (việc không xem được thì như không có).
   * @param sourceIds  các nguồn
   * @param viewer     người xem
   * @returns          các cặp id nguồn, id việc
   */
  private async visibleLinks(sourceIds: readonly string[], viewer: Viewer): Promise<{ sourceId: string; taskId: number }[]> {
    if (!sourceIds.length) return [];
    return this.prisma.$queryRaw<{ sourceId: string; taskId: number }[]>`
      SELECT ts."sourceId" AS "sourceId", ts."taskId" AS "taskId" FROM "TaskSource" ts JOIN "Task" t ON t.id = ts."taskId"
      WHERE ts."sourceId" IN (${Prisma.join(sourceIds)}) AND ${visibleTasksSql(viewer.userId, viewer.accessByTeam)}`;
  }

  /**
   * Các dòng nguồn theo SourceSummarySchema (đọc kèm trạng thái trích việc).
   * @param rows    dòng nguồn mình xem được
   * @param viewer  người xem
   * @returns       nguồn ở danh sách, cùng thứ tự
   */
  private async summariesOf(rows: SourceRow[], viewer: Viewer): Promise<SourceSummary[]> {
    const extracted = new Set((await this.visibleLinks(rows.map((row) => row.id), viewer)).map((link) => link.sourceId));
    return rows.map((row) => this.toSummary(row, this.viewOf(row, viewer)!, this.filesService.sourceFileOf(row.file), viewer, extracted.has(row.id)));
  }

  /**
   * Nguồn trong các tổ hợp mình xem được (thẻ tổ hợp, trang tổ hợp): xem được tổ hợp thì xem được nguồn trong tổ hợp.
   * @param sourceIds  các nguồn
   * @param viewer     người xem
   * @returns          nguồn theo SourceSummarySchema, theo id
   */
  async summariesByIds(sourceIds: readonly string[], viewer: Viewer): Promise<Map<string, SourceSummary>> {
    if (!sourceIds.length) return new Map();
    const rows = (await this.prisma.source.findMany({ where: { id: { in: [...sourceIds] } }, include: SOURCE_INCLUDE })).filter((row) => this.viewOf(row, viewer));
    return new Map((await this.summariesOf(rows, viewer)).map((summary) => [summary.id, summary]));
  }

  /**
   * Người xem kèm quyền ở mọi nhóm mình ở.
   * @param userId  người xem
   * @returns       Viewer
   */
  async viewerOf(userId: string): Promise<Viewer> {
    return { userId, accessByTeam: await accessByTeamOf(this.prisma, userId) };
  }

  /**
   * Quyền xem một nguồn: qua nhóm sở hữu, nhóm được chia sẻ, hoặc qua tổ hợp chứa nguồn.
   * @param row     dòng nguồn
   * @param viewer  người xem
   * @returns       SourceView; không xem được: null
   */
  private viewOf(row: SourceRow, viewer: Viewer): SourceView | null {
    const viaGroups = groupTeamIdsOf(row.groupItems.map((item) => item.group));
    return sourceViewFrom(viewer.accessByTeam, row.teamId, row.shares.map((share) => share.team.id), viaGroups);
  }

  /**
   * Một trang nguồn.
   * @param teamIds     các nhóm của danh sách (nguồn của các nhóm và nguồn chia sẻ cho các nhóm)
   * @param viewTeamId  Kho nguồn đang xem; Nguồn của tôi: null
   * @param listQuery   trang, tìm, sắp xếp, lọc
   * @param viewer      người xem
   * @returns           theo SourcePageResponseSchema
   */
  private async page(teamIds: string[], viewTeamId: string | null, listQuery: ListQuery, viewer: Viewer): Promise<SourcePageResponse> {
    await this.checkFiles(teamIds);
    const visibleTasks = visibleTasksSql(viewer.userId, viewer.accessByTeam);
    const { ids, ...pageMeta } = await findListPage<string>(this.prisma, sourceListSource(teamIds, viewTeamId, viewer.userId, visibleTasks), listQuery);
    const rows = await this.prisma.source.findMany({ where: { id: { in: ids } }, include: SOURCE_INCLUDE });
    return { sources: await this.summariesOf(sortByIds(ids, rows, (row) => row.id), viewer), ...pageMeta };
  }

  /**
   * Kiểm tệp gốc của mọi nguồn ở các nhóm còn trên ổ đĩa không (Mất tệp), trước khi lọc cột Tệp gốc, đếm dung lượng.
   * @param teamIds      các nhóm của danh sách
   * @param taskFileIds  tệp riêng của việc cũng kiểm (thẻ Dung lượng); không có: []
   */
  private async checkFiles(teamIds: string[], taskFileIds: readonly string[] = []): Promise<void> {
    await this.filesService.checkMissing(
      await this.prisma.fileObject.findMany({
        where: { OR: [{ source: sourcesOfTeams(teamIds) }, { groupFile: { group: groupsOfTeams(teamIds) } }, { id: { in: [...taskFileIds] } }] },
      }),
    );
  }

  /**
   * Thẻ Dung lượng nguồn: mọi nguồn, tổ hợp ở các nhóm, tệp riêng của việc mình xem được ở các nhóm (không theo tìm, lọc của bảng).
   * Các buổi dùng chung một tệp riêng thì tính một lần.
   * @param teamIds  các nhóm của danh sách
   * @param viewer   người xem
   * @returns        theo SourceStorageResponseSchema
   */
  private async storage(teamIds: string[], viewer: Viewer): Promise<SourceStorageResponse> {
    const taskFiles = await this.prisma.$queryRaw<{ fileId: string }[]>`
      SELECT DISTINCT t."fileId" FROM "Task" t
      WHERE t."fileId" IS NOT NULL AND t."teamId" IN (${Prisma.join(teamIds.length ? teamIds : [''])}) AND ${visibleTasksSql(viewer.userId, viewer.accessByTeam)}`;
    const taskFileIds = taskFiles.map((row) => row.fileId);
    await this.checkFiles(teamIds, taskFileIds);
    const fileSelect = { select: { sizeBytes: true, missingAt: true, driveFileId: true } } as const;
    const rows = await this.prisma.source.findMany({ where: sourcesOfTeams(teamIds), select: { type: true, file: fileSelect } });
    const groups = await this.prisma.sourceGroup.findMany({ where: groupsOfTeams(teamIds), select: { files: { select: { file: fileSelect } } } });
    const taskFileRows = await this.prisma.fileObject.findMany({ where: { id: { in: taskFileIds } }, select: fileSelect.select });
    const itemOf = (file: { sizeBytes: number; missingAt: Date | null; driveFileId: string | null }) => ({
      size: file.sizeBytes,
      missing: !!file.missingAt,
      drive: !!file.driveFileId,
    });
    return sourceStorageOf(
      rows.map((row) => ({ type: row.type, ...itemOf(row.file) })),
      { groupCount: groups.length, files: [...groups.flatMap((group) => group.files.map(({ file }) => itemOf(file))), ...taskFileRows.map(itemOf)] },
    );
  }

  /**
   * Các nhóm mình vào được Kho nguồn (một trong ba quyền nguồn), kể cả nhóm cá nhân: phạm vi của Nguồn của tôi.
   * @param viewer  người xem
   * @returns       id các nhóm
   */
  sourceTeams(viewer: Viewer): string[] {
    return [...viewer.accessByTeam].filter(([, access]) => canSources(access)).map(([teamId]) => teamId);
  }

  /**
   * Kho nguồn của một nhóm (quyền đã kiểm ở TeamAccessGuard): nguồn của nhóm và nguồn nhóm khác chia sẻ cho.
   * @param teamId     nhóm
   * @param userId     người xem
   * @param listQuery  trang, tìm, sắp xếp, lọc
   * @returns          một trang nguồn
   */
  async listTeam(teamId: string, userId: string, listQuery: ListQuery): Promise<SourcePageResponse> {
    return this.page([teamId], teamId, listQuery, await this.viewerOf(userId));
  }

  /**
   * Nguồn của tôi: nguồn ở mọi nhóm mình vào được Kho nguồn (kể cả nhóm cá nhân) và nguồn chia sẻ cho các nhóm đó.
   * @param userId     người xem
   * @param listQuery  trang, tìm, sắp xếp, lọc
   * @returns          một trang nguồn
   */
  async listMine(userId: string, listQuery: ListQuery): Promise<SourcePageResponse> {
    const viewer = await this.viewerOf(userId);
    return this.page(this.sourceTeams(viewer), null, listQuery, viewer);
  }

  /**
   * Số nguồn ở Kho nguồn của một nhóm có từng tag nguồn của nhóm (khung Tag nguồn, thẻ Nguồn); quyền đã kiểm ở TagsService.
   * @param teamId  nhóm
   * @param userId  người xem
   * @returns       số nguồn theo id tag, khóa '' = chưa có tag
   */
  async countTeamByTag(teamId: string, userId: string): Promise<Record<string, number>> {
    const viewer = await this.viewerOf(userId);
    return countListByField(this.prisma, sourceListSource([teamId], teamId, userId, visibleTasksSql(userId, viewer.accessByTeam)), 'tag');
  }

  /**
   * Số nguồn ở Nguồn của tôi có từng tag cá nhân (khung Tag nguồn, thẻ Nguồn).
   * @param userId  người xem
   * @returns       số nguồn theo id tag, khóa '' = chưa có tag
   */
  async countMineByTag(userId: string): Promise<Record<string, number>> {
    const viewer = await this.viewerOf(userId);
    return countListByField(this.prisma, sourceListSource(this.sourceTeams(viewer), null, userId, visibleTasksSql(userId, viewer.accessByTeam)), 'tag');
  }

  /**
   * Thẻ Dung lượng nguồn của Kho nguồn một nhóm (quyền đã kiểm ở TeamAccessGuard).
   * @param teamId  nhóm
   * @param userId  người xem (tệp riêng chỉ tính của việc mình xem được)
   * @returns       dung lượng
   */
  async teamStorage(teamId: string, userId: string): Promise<SourceStorageResponse> {
    return this.storage([teamId], await this.viewerOf(userId));
  }

  /**
   * Thẻ Dung lượng nguồn của Nguồn của tôi.
   * @param userId  người xem
   * @returns       dung lượng
   */
  async mineStorage(userId: string): Promise<SourceStorageResponse> {
    const viewer = await this.viewerOf(userId);
    return this.storage(this.sourceTeams(viewer), viewer);
  }

  /**
   * Ô Nguồn của form việc: nguồn chọn được ở nhóm của việc (nguồn của nhóm và nguồn chia sẻ cho nhóm; việc cá nhân: Nguồn của tôi), ngày ban hành mới trước.
   * @param teamId  nhóm của việc; việc cá nhân: null
   * @param userId  người thêm / sửa việc
   * @returns       theo SourcePickResponseSchema; không có quyền xem nguồn ở nhóm: canView false, không có nguồn
   * @throws        ApiException 404 không ở nhóm
   */
  async pick(teamId: string | null, userId: string): Promise<SourcePickResponse> {
    const viewer = await this.viewerOf(userId);
    const access = viewer.accessByTeam.get(teamId ?? personalTeamId(userId));
    if (!access) throw new ApiException(404, SOURCE_MESSAGES[404]);
    if (!canSources(access)) return { canView: false, canAdd: false, sources: [] };

    const teamIds = access.personal ? this.sourceTeams(viewer) : [teamId!];
    await this.checkFiles(teamIds);
    const rows = await this.prisma.source.findMany({ where: sourcesOfTeams(teamIds), include: SOURCE_INCLUDE, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] });
    return { canView: true, canAdd: canEditSources(access), sources: await this.summariesOf(rows, viewer) };
  }

  /**
   * Chủ thể ban hành gợi ý: các chủ thể đã nhập ở nguồn mình xem được (theo tên).
   * @param userId  người xem
   * @returns       theo SourceIssuersResponseSchema
   */
  async issuers(userId: string): Promise<SourceIssuersResponse> {
    const teamIds = this.sourceTeams(await this.viewerOf(userId));
    const used = await this.prisma.source.findMany({ where: sourcesOfTeams(teamIds), select: { issuer: true }, distinct: ['issuer'], orderBy: { issuer: 'asc' } });
    return { issuers: used.map((source) => source.issuer) };
  }

  /**
   * Các nhóm chia sẻ được (hộp Chia sẻ cho nhóm khác, ô Chia sẻ cho): nhóm mình đang ở, trừ nhóm cá nhân, theo tên.
   * @param userId  người xem
   * @returns       theo SourceShareTeamsResponseSchema
   */
  async shareTeams(userId: string): Promise<SourceShareTeamsResponse> {
    const teams = await this.prisma.team.findMany({
      where: { personal: false, members: { some: { userId } } },
      select: { id: true, name: true },
    });
    return { teams: teams.sort((first, second) => first.name.localeCompare(second.name, 'vi')) };
  }

  /**
   * Danh sách chia sẻ sau khi lưu: các nhóm tích trong số nhóm mình đang ở (trừ nhóm sở hữu), giữ các nhóm đã chia sẻ mà mình không ở.
   * @param ownerTeamId  nhóm sở hữu
   * @param chosen       các nhóm tích
   * @param current      các nhóm đang được chia sẻ
   * @param userId       người lưu
   * @returns            id các nhóm được chia sẻ
   */
  async nextShares(ownerTeamId: string, chosen: readonly string[], current: readonly string[], userId: string): Promise<string[]> {
    const shareable = new Set((await this.shareTeams(userId)).teams.map((team) => team.id));
    shareable.delete(ownerTeamId);
    return [...new Set([...chosen.filter((teamId) => shareable.has(teamId)), ...current.filter((teamId) => !shareable.has(teamId))])];
  }

  /**
   * Đọc một nguồn mình xem được.
   * @param sourceId  id nguồn
   * @param userId    người xem
   * @returns         dòng nguồn, quyền ở nhóm sở hữu, người xem
   * @throws          ApiException 404 không có nguồn, hoặc không xem được
   */
  private async findVisible(sourceId: string, userId: string): Promise<{ row: SourceRow; view: SourceView; viewer: Viewer }> {
    const row = await this.prisma.source.findUnique({ where: { id: sourceId }, include: SOURCE_INCLUDE });
    const viewer = await this.viewerOf(userId);
    const view = row && this.viewOf(row, viewer);
    if (!row || !view) throw new ApiException(404, SOURCE_MESSAGES[404]);
    return { row, view, viewer };
  }

  /**
   * Trang nguồn kèm nội dung tóm tắt; đọc tệp gốc để biết Mất tệp, Tệp đã sửa.
   * @param row     dòng nguồn
   * @param view    quyền của người xem ở nhóm sở hữu
   * @param viewer  người xem
   * @returns       theo SourceDetailSchema
   */
  private async toDetail(row: SourceRow, view: SourceView, viewer: Viewer): Promise<SourceDetail> {
    const file = await this.filesService.inspect(row.file);
    const taskIds = (await this.visibleLinks([row.id], viewer)).map((link) => link.taskId);
    const links = await this.prisma.taskSource.findMany({
      where: { sourceId: row.id, taskId: { in: taskIds } },
      include: { linkedBy: { select: { id: true, name: true } }, task: { select: { id: true, title: true, status: true, due: true, doneAt: true, ai: true } } },
    });

    // Tổ hợp mình xem được chứa nguồn: mục Tổ hợp (mới tạo trước), dòng Đưa vào tổ hợp ở Lịch sử
    const groupItems = row.groupItems.filter(({ group }) => sourceViewFrom(viewer.accessByTeam, group.teamId, group.shares.map((share) => share.teamId)));
    const groups = groupItems
      .map(({ group }) => group)
      .sort((first, second) => second.createdAt.getTime() - first.createdAt.getTime())
      .map((group) => ({ id: group.id, title: group.title, sourceCount: group._count.items }));

    // Lịch sử: tạo nguồn, đưa vào tổ hợp, gắn vào việc (việc mình xem được), cũ nhất trước
    const now = toVietnamTime(new Date());
    const history: SourceEvent[] = [
      { kind: 'create' as const, by: row.createdBy, ai: false, at: toVietnamTime(row.createdAt), task: null, group: null },
      ...groupItems.map(({ group, addedAt, addedBy }) => ({
        kind: 'group' as const,
        by: addedBy,
        ai: false,
        at: toVietnamTime(addedAt),
        task: null,
        group: { id: group.id, title: group.title },
      })),
      ...links.map(({ task, linkedBy, linkedAt }) => ({
        kind: 'link' as const,
        by: linkedBy,
        ai: task.ai && !linkedBy,
        at: toVietnamTime(linkedAt),
        task: { id: task.id, title: task.title, status: taskStatusOf({ status: task.status, due: task.due && toVietnamTime(task.due), doneAt: task.doneAt && toVietnamTime(task.doneAt) }, now) },
        group: null,
      })),
    ].sort((first, second) => first.at.localeCompare(second.at));

    return {
      ...this.toSummary(row, view, file, viewer, taskIds.length > 0),
      summary: row.summary as unknown as SourceDetail['summary'],
      transcript: row.transcript,
      taskCount: taskIds.length,
      history,
      groups,
      taskTeamId: taskTeamIdOf(row.team, row.shares, viewer),
    };
  }

  /**
   * Trang nguồn.
   * @param sourceId  id nguồn
   * @param userId    người xem
   * @returns         nguồn kèm tóm tắt
   * @throws          ApiException 404 (findVisible)
   */
  async get(sourceId: string, userId: string): Promise<SourceDetail> {
    const { row, view, viewer } = await this.findVisible(sourceId, userId);
    return this.toDetail(row, view, viewer);
  }

  /**
   * Lưu danh sách nhóm được chia sẻ (hộp Chia sẻ cho nhóm khác).
   * @param sourceId    id nguồn
   * @param shareInput  các nhóm tích
   * @param userId      người lưu
   * @returns           nguồn sau khi lưu
   * @throws            ApiException 404 không xem được · 403 không có Chia sẻ nguồn ở nhóm sở hữu
   */
  async share(sourceId: string, shareInput: ShareSourceRequest, userId: string): Promise<SourceDetail> {
    const { row, view } = await this.findVisible(sourceId, userId);
    if (!view.ownerAccess || !canShareSources(view.ownerAccess)) throw new ApiException(403, SOURCE_MESSAGES.shareForbidden);

    const teamIds = await this.nextShares(row.teamId, shareInput.teamIds, row.shares.map((share) => share.team.id), userId);
    const unshared = row.shares.map((share) => share.team.id).filter((teamId) => !teamIds.includes(teamId));
    await this.prisma.$transaction([
      this.prisma.sourceShare.deleteMany({ where: { sourceId } }),
      this.prisma.sourceShare.createMany({ data: teamIds.map((teamId) => ({ sourceId, teamId })) }),
      // Nhóm thôi được chia sẻ: bỏ các tag của nhóm đó gắn cho nguồn
      this.prisma.sourceTag.deleteMany({ where: { sourceId, tag: { teamId: { in: unshared } } } }),
    ]);
    return this.get(sourceId, userId);
  }

  /**
   * Thay các tag của một nhóm (nguồn ở Kho nguồn của nhóm, mình có Thêm, sửa nguồn ở đó) hoặc của tôi cho nguồn (mục Tag ở trang nguồn; đã chờ 10 giây ở giao diện).
   * Không đụng tag của nhóm khác, tag cá nhân của người khác. Tên mới thì tạo tag trong danh sách đó.
   * @param sourceId   id nguồn
   * @param tagsInput  nhóm (null: tag cá nhân), các tag mới
   * @param userId     người đặt
   * @returns          nguồn sau khi đổi
   * @throws           ApiException 404 không xem được · 422 nhóm không có nguồn trong Kho nguồn, tag không thuộc danh sách · 403 không có Thêm, sửa nguồn ở nhóm
   */
  async setTags(sourceId: string, tagsInput: SetItemTagsRequest, userId: string): Promise<SourceDetail> {
    const { row, viewer } = await this.findVisible(sourceId, userId);
    const tagTeamId = tagLayerOf(tagsInput.teamId, row.teamId, row.shares.map((share) => share.team.id), viewer);
    const tagIds = await resolveTagInputs(this.prisma, tagTeamId, 'source', tagsInput.tags, true, TAG_MESSAGES.editForbidden.source);
    await this.prisma.$transaction([
      this.prisma.sourceTag.deleteMany({ where: { sourceId, tagId: { in: removedTagIds(row.tags, tagTeamId, tagIds) } } }),
      this.prisma.sourceTag.createMany({ data: tagIds.map((tagId) => ({ sourceId, tagId })), skipDuplicates: true }),
    ]);
    return this.get(sourceId, userId);
  }

  /**
   * Thêm / sửa hoặc xóa transcript của ghi âm (trình xem tệp); lưu ngay, không chờ 10 giây (docs 09).
   * @param sourceId    id nguồn
   * @param transcript  transcript mới; xóa: null
   * @param userId      người lưu
   * @returns           nguồn sau khi lưu
   * @throws            ApiException 404 không xem được · 403 không có Thêm, sửa nguồn ở nhóm sở hữu · 422 tệp gốc không phải ghi âm
   */
  async setTranscript(sourceId: string, transcript: string | null, userId: string): Promise<SourceDetail> {
    const { row, view } = await this.findVisible(sourceId, userId);
    if (!view.ownerAccess || !canEditSources(view.ownerAccess)) throw new ApiException(403, SOURCE_MESSAGES[403]);
    if (row.type !== 'audio') throw new ApiException(422, SOURCE_MESSAGES.transcriptNotAudio);
    await this.prisma.source.update({ where: { id: sourceId }, data: { transcript: transcript?.trim() ?? null } });
    return this.get(sourceId, userId);
  }

  /**
   * Tệp gốc mới gửi kèm: tệp chọn trên Drive (kiểm bằng token của chính người gửi; tên, cỡ lấy từ Google), hoặc tệp tải lên.
   * @param sourceInput  các ô (source.drive)
   * @param upload       tệp tải lên; không gửi: null
   * @param userId       người gửi
   * @returns            tệp mới; giữ tệp cũ: null
   * @throws             ApiException 422 gửi cả hai, tài khoản Drive không phải của mình, không đọc được tệp · 502 Google lỗi
   */
  private async newFileOf(sourceInput: EditSourceRequest, upload: UploadedFile | null, userId: string): Promise<NewFile | null> {
    if (!sourceInput.drive) return upload && { upload };
    if (upload) throw new ApiException(422, SOURCE_MESSAGES[422]);
    return { drive: await this.driveFiles.choose(userId, sourceInput.drive) };
  }

  /**
   * Kiểm các ô như form, và tệp gốc.
   * @param sourceInput  các ô
   * @param newFile      tệp gốc mới; không đổi: null
   * @param fileRequired thêm nguồn
   * @throws             ApiException 422 kèm câu báo của ô đầu tiên sai
   */
  private check(sourceInput: EditSourceRequest, newFile: NewFile | null, fileRequired: boolean): void {
    const errors = sourceFormErrors(sourceInput, newFile && newFileChoice(newFile), fileRequired);
    const first = Object.values(errors).find(Boolean);
    if (first) throw new ApiException(422, first);
  }

  /**
   * Thêm nguồn vào nhóm ở Thuộc nhóm (null: nhóm cá nhân).
   * @param sourceInput  các ô (tệp từ Drive: source.drive)
   * @param upload       tệp gốc tải lên
   * @param userId       người thêm
   * @returns            nguồn vừa thêm
   * @throws             ApiException 422 ô sai, tệp Drive không đọc được · 403 không có Thêm, sửa nguồn ở nhóm, hoặc chọn Chia sẻ cho mà không có Chia sẻ nguồn (không ở nhóm: 404)
   */
  async create(sourceInput: CreateSourceRequest, upload: UploadedFile | null, userId: string): Promise<SourceDetail> {
    this.check(sourceInput, upload && { upload }, !sourceInput.drive);
    const teamId = sourceInput.teamId ?? personalTeamId(userId);
    const access = (await this.viewerOf(userId)).accessByTeam.get(teamId);
    if (!access || !canSources(access)) throw new ApiException(404, SOURCE_MESSAGES[404]);
    if (!canEditSources(access)) throw new ApiException(403, SOURCE_MESSAGES[403]);
    if (sourceInput.sharedTeamIds.length && !canShareSources(access)) throw new ApiException(403, SOURCE_MESSAGES.shareForbidden);
    const sharedTeamIds = await this.nextShares(teamId, sourceInput.sharedTeamIds, [], userId);
    const newFile = (await this.newFileOf(sourceInput, upload, userId))!;
    this.check(sourceInput, newFile, true);
    const tagIds = await resolveTagInputs(this.prisma, teamId, 'source', sourceInput.tags, true, TAG_MESSAGES.editForbidden.source);

    const sourceId = await this.filesService.withNewFile(newFile, async (transaction, file) => {
      const created = await transaction.source.create({
        data: {
          id: randomUUID(),
          teamId,
          title: sourceInput.title.trim(),
          type: sourceTypeOf(file.name)!,
          issuer: sourceInput.issuer.trim(),
          date: fromVietnamTime(sourceInput.date),
          summary: sourceInput.summary as unknown as Prisma.InputJsonValue,
          transcript: transcriptFor(file.name, sourceInput.transcript),
          fileId: file.id,
          createdById: userId,
          shares: { create: sharedTeamIds.map((sharedTeamId) => ({ teamId: sharedTeamId })) },
          tags: { create: tagIds.map((tagId) => ({ tagId })) },
        },
      });
      return created.id;
    });
    return this.get(sourceId, userId);
  }

  /**
   * Sửa nguồn; gửi tệp gốc mới (tải lên hoặc từ Drive) thì thay tệp (xóa tệp cũ), loại nguồn tính lại theo tệp mới.
   * Không gửi tệp thì giữ tệp cũ, kể cả tài khoản Drive cũ (docs 10, Bảo mật điểm 1).
   * @param sourceId     id nguồn
   * @param sourceInput  các ô (tệp từ Drive: source.drive)
   * @param upload       tệp gốc tải lên; giữ tệp cũ: null
   * @param userId       người sửa
   * @returns            nguồn sau khi sửa
   * @throws             ApiException 404 không xem được · 403 không có Thêm, sửa nguồn · 422 ô sai, tệp Drive không đọc được
   */
  async update(sourceId: string, sourceInput: EditSourceRequest, upload: UploadedFile | null, userId: string): Promise<SourceDetail> {
    const { row, view } = await this.findVisible(sourceId, userId);
    if (!view.ownerAccess || !canEditSources(view.ownerAccess)) throw new ApiException(403, SOURCE_MESSAGES[403]);
    this.check(sourceInput, upload && { upload }, false);
    const newFile = await this.newFileOf(sourceInput, upload, userId);
    this.check(sourceInput, newFile, false);
    const tagIds = await resolveTagInputs(this.prisma, row.teamId, 'source', sourceInput.tags, true, TAG_MESSAGES.editForbidden.source);

    // Ô Tag: thay các tag của nhóm sở hữu (nguồn cá nhân: tag cá nhân), không đụng tag của nhóm khác, của người khác
    const fields = {
      title: sourceInput.title.trim(),
      issuer: sourceInput.issuer.trim(),
      date: fromVietnamTime(sourceInput.date),
      summary: sourceInput.summary as unknown as Prisma.InputJsonValue,
      tags: { deleteMany: { tagId: { in: removedTagIds(row.tags, row.teamId, tagIds) } }, createMany: { data: tagIds.map((tagId) => ({ tagId })), skipDuplicates: true } },
    };
    if (!newFile) {
      await this.prisma.source.update({ where: { id: sourceId }, data: { ...fields, transcript: transcriptFor(row.file.name, sourceInput.transcript) } });
      return this.get(sourceId, userId);
    }

    // Thay tệp: nguồn trỏ sang tệp mới, xóa dòng tệp cũ rồi xóa tệp cũ trên ổ đĩa (tệp Drive cũ: không có gì trên ổ đĩa)
    await this.filesService.withNewFile(newFile, async (transaction, file) => {
      await transaction.source.update({ where: { id: sourceId }, data: { ...fields, type: sourceTypeOf(file.name)!, transcript: transcriptFor(file.name, sourceInput.transcript), fileId: file.id } });
      await transaction.fileObject.delete({ where: { id: row.fileId } });
      return sourceId;
    });
    await this.filesService.removeStored(row.file);
    return this.get(sourceId, userId);
  }

  /**
   * Xóa nguồn: bỏ khỏi mọi tổ hợp, xóa tệp gốc (dòng tệp, tệp trên ổ đĩa).
   * @param sourceId  id nguồn
   * @param userId    người xóa
   * @throws          ApiException 404 không xem được · 403 không có Thêm, sửa nguồn ở nhóm sở hữu · 409 còn việc gắn nguồn (mọi nhóm)
   */
  async remove(sourceId: string, userId: string): Promise<void> {
    const { row, view } = await this.findVisible(sourceId, userId);
    if (!view.ownerAccess || !canEditSources(view.ownerAccess)) throw new ApiException(403, SOURCE_MESSAGES[403]);

    // Kiểm lại trong giao dịch: có việc vừa gắn thì chặn
    const files = await this.prisma.$transaction(async (transaction) => {
      if (await transaction.taskSource.count({ where: { sourceId } })) throw new ApiException(409, SOURCE_MESSAGES.inUse);
      return deleteSources(transaction, [row.id]);
    });
    await Promise.all(files.map((file) => this.filesService.removeStored(file)));
  }
}
