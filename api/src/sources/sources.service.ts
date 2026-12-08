/* Nguồn (docs 06): danh sách (Kho nguồn, Nguồn của tôi), thẻ Dung lượng nguồn, trang nguồn, thêm, sửa, chia sẻ, chủ thể ban hành gợi ý, nguồn chọn được ở form việc.
   Trạng thái trích việc, số việc, Lịch sử (gắn vào việc) chỉ tính việc mình xem được (visibleTasksSql; docs 03).
   Quyền: xem khi có một trong ba quyền nguồn ở nhóm sở hữu hoặc một nhóm được chia sẻ (sourceViewFrom); thêm, sửa khi có Thêm, sửa nguồn,
   chia sẻ khi có Chia sẻ nguồn ở nhóm sở hữu. Tên nhóm riêng tư mình không ở không trả về. */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  SOURCE_MESSAGES,
  canEditSources,
  canShareSources,
  canCreateTask,
  canSources,
  sourceFormErrors,
  sourceStorageOf,
  sourceTypeOf,
  taskCreateMode,
  taskStatusOf,
  transcriptFor,
  type CreateSourceRequest,
  type EditSourceRequest,
  type ShareSourceRequest,
  type ListQuery,
  type SourceDetail,
  type SourceEvent,
  type SourceFile,
  type SourceIssuersResponse,
  type SourcePageResponse,
  type SourcePickResponse,
  type SourceShareTeamsResponse,
  type SourceStorageResponse,
  type SourceSummary,
  type SourceTaskTarget,
  type TaskTeam,
  type TeamAccess,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { findListPage, sortByIds } from '../common/list-page';
import { PrismaService } from '../common/prisma.service';
import { fromVietnamTime, toVietnamTime } from '../common/vietnam-time';
import { Prisma, type FileObject } from '../generated/prisma/client';
import { FilesService, type UploadedFile } from '../files/files.service';
import { visibleTasksSql } from '../tasks/task-list-source';
import { personalTeamId } from '../teams/personal-team';
import { accessByTeamOf, sourceViewFrom, sourcesOfTeams, type SourceView } from './source-access';
import { sourceListSource } from './source-list-source';

/** Một nhóm đọc kèm nguồn: đủ để ghi tên (nhóm cá nhân của người khác: tên chủ), biết mình thấy được không. */
const TEAM_SELECT = { id: true, name: true, personal: true, visibility: true, owner: { select: { name: true } } } satisfies Prisma.TeamSelect;

type TeamRow = Prisma.TeamGetPayload<{ select: typeof TEAM_SELECT }>;

/** Các bảng đọc kèm nguồn: nhóm sở hữu, nhóm được chia sẻ, tệp gốc, người thêm. */
const SOURCE_INCLUDE = {
  team: { select: TEAM_SELECT },
  shares: { select: { team: { select: TEAM_SELECT } } },
  file: true,
  createdBy: { select: { id: true, name: true } },
} satisfies Prisma.SourceInclude;

type SourceRow = Prisma.SourceGetPayload<{ include: typeof SOURCE_INCLUDE }>;

/** Người xem: id, quyền ở mọi nhóm mình ở. */
interface Viewer {
  userId: string;
  accessByTeam: Map<string, TeamAccess>;
}

/**
 * Nhóm thấy được: nhóm mình ở hoặc nhóm công khai (không lộ tên nhóm riêng tư mình không ở), trừ nhóm cá nhân.
 * @param team    nhóm
 * @param viewer  người xem
 * @returns       true nếu ghi tên nhóm được
 */
const isVisibleTeam = (team: Pick<TeamRow, 'id' | 'personal' | 'visibility'>, viewer: Viewer) =>
  !team.personal && (viewer.accessByTeam.has(team.id) || team.visibility === 'public');

@Injectable()
export class SourcesService {
  /**
   * @param prisma        đọc, ghi nguồn
   * @param filesService  lưu, đọc tệp gốc
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly filesService: FilesService,
  ) {}

  /**
   * Tên một nhóm như ở ô Thuộc nhóm: nhóm cá nhân của mình "Cá nhân", của người khác "Cá nhân của <tên>".
   * @param team    nhóm
   * @param viewer  người xem
   * @returns       id, tên, nhóm cá nhân không
   */
  private teamOf(team: TeamRow, viewer: Viewer): TaskTeam {
    if (!team.personal) return { id: team.id, name: team.name, personal: false };
    const name = team.id === personalTeamId(viewer.userId) ? SOURCE_MESSAGES.personalTeam : SOURCE_MESSAGES.personalTeamOf(team.owner.name);
    return { id: team.id, name, personal: true };
  }

  /**
   * Nguồn theo SourceSummarySchema.
   * @param row     dòng nguồn
   * @param view    quyền của người xem ở nhóm sở hữu
   * @param file       tệp gốc đã kiểm (còn không, đã sửa không)
   * @param viewer     người xem
   * @param extracted  có việc mình xem được gắn nguồn (Đã trích việc)
   * @returns          nguồn ở danh sách
   */
  private toSummary(row: SourceRow, view: SourceView, file: SourceFile, viewer: Viewer, extracted: boolean): SourceSummary {
    const shared = row.shares
      .map((share) => share.team)
      .filter((team) => isVisibleTeam(team, viewer))
      .map((team) => this.teamOf(team, viewer))
      .sort((first, second) => first.name.localeCompare(second.name, 'vi'));
    return {
      id: row.id,
      team: this.teamOf(row.team, viewer),
      shared,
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
      extract: extracted ? 'done' : 'new',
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
   * Người xem kèm quyền ở mọi nhóm mình ở.
   * @param userId  người xem
   * @returns       Viewer
   */
  private async viewerOf(userId: string): Promise<Viewer> {
    return { userId, accessByTeam: await accessByTeamOf(this.prisma, userId) };
  }

  /**
   * Quyền xem một nguồn.
   * @param row     dòng nguồn
   * @param viewer  người xem
   * @returns       SourceView; không xem được: null
   */
  private viewOf(row: SourceRow, viewer: Viewer): SourceView | null {
    return sourceViewFrom(viewer.accessByTeam, row.teamId, row.shares.map((share) => share.team.id));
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
   * @param teamIds  các nhóm của danh sách
   */
  private async checkFiles(teamIds: string[]): Promise<void> {
    await this.filesService.checkMissing(await this.prisma.fileObject.findMany({ where: { source: sourcesOfTeams(teamIds) } }));
  }

  /**
   * Thẻ Dung lượng nguồn: mọi nguồn ở các nhóm (không theo tìm, lọc của bảng).
   * @param teamIds  các nhóm của danh sách
   * @returns        theo SourceStorageResponseSchema
   */
  private async storage(teamIds: string[]): Promise<SourceStorageResponse> {
    await this.checkFiles(teamIds);
    const rows = await this.prisma.source.findMany({ where: sourcesOfTeams(teamIds), select: { type: true, file: { select: { sizeBytes: true, missingAt: true } } } });
    return sourceStorageOf(rows.map((row) => ({ type: row.type, size: row.file.sizeBytes, missing: !!row.file.missingAt })));
  }

  /**
   * Các nhóm mình vào được Kho nguồn (một trong ba quyền nguồn), kể cả nhóm cá nhân: phạm vi của Nguồn của tôi.
   * @param viewer  người xem
   * @returns       id các nhóm
   */
  private sourceTeams(viewer: Viewer): string[] {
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
   * Thẻ Dung lượng nguồn của Kho nguồn một nhóm (quyền đã kiểm ở TeamAccessGuard).
   * @param teamId  nhóm
   * @returns       dung lượng
   */
  teamStorage(teamId: string): Promise<SourceStorageResponse> {
    return this.storage([teamId]);
  }

  /**
   * Thẻ Dung lượng nguồn của Nguồn của tôi.
   * @param userId  người xem
   * @returns       dung lượng
   */
  async mineStorage(userId: string): Promise<SourceStorageResponse> {
    return this.storage(this.sourceTeams(await this.viewerOf(userId)));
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
   * Các nhóm chia sẻ được (hộp Chia sẻ cho nhóm khác, ô Chia sẻ cho): nhóm mình ở và nhóm công khai, trừ nhóm cá nhân, theo tên.
   * @param userId  người xem
   * @returns       theo SourceShareTeamsResponseSchema
   */
  async shareTeams(userId: string): Promise<SourceShareTeamsResponse> {
    const teams = await this.prisma.team.findMany({
      where: { personal: false, OR: [{ members: { some: { userId } } }, { visibility: 'public' }] },
      select: { id: true, name: true },
    });
    return { teams: teams.sort((first, second) => first.name.localeCompare(second.name, 'vi')) };
  }

  /**
   * Danh sách chia sẻ sau khi lưu: các nhóm tích trong số nhóm mình thấy (trừ nhóm sở hữu), giữ các nhóm đã chia sẻ mà mình không thấy.
   * @param ownerTeamId  nhóm sở hữu
   * @param chosen       các nhóm tích
   * @param current      các nhóm đang được chia sẻ
   * @param userId       người lưu
   * @returns            id các nhóm được chia sẻ
   */
  private async nextShares(ownerTeamId: string, chosen: readonly string[], current: readonly string[], userId: string): Promise<string[]> {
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
    const { file } = await this.filesService.read(row.file);
    const taskIds = (await this.visibleLinks([row.id], viewer)).map((link) => link.taskId);
    const links = await this.prisma.taskSource.findMany({
      where: { sourceId: row.id, taskId: { in: taskIds } },
      include: { linkedBy: { select: { id: true, name: true } }, task: { select: { id: true, title: true, status: true, due: true, doneAt: true, ai: true } } },
    });

    // Lịch sử: tạo nguồn, gắn vào việc (việc mình xem được), cũ nhất trước
    const now = toVietnamTime(new Date());
    const history: SourceEvent[] = [
      { kind: 'create' as const, by: row.createdBy, ai: false, at: toVietnamTime(row.createdAt), task: null },
      ...links.map(({ task, linkedBy, linkedAt }) => ({
        kind: 'link' as const,
        by: linkedBy,
        ai: task.ai && !linkedBy,
        at: toVietnamTime(linkedAt),
        task: { id: task.id, title: task.title, status: taskStatusOf({ status: task.status, due: task.due && toVietnamTime(task.due), doneAt: task.doneAt && toVietnamTime(task.doneAt) }, now) },
      })),
    ].sort((first, second) => first.at.localeCompare(second.at));

    return {
      ...this.toSummary(row, view, file, viewer, taskIds.length > 0),
      summary: row.summary as unknown as SourceDetail['summary'],
      transcript: row.transcript,
      taskCount: taskIds.length,
      history,
      taskTarget: this.taskTargetOf(row, viewer),
    };
  }

  /**
   * Nút + Thêm việc ở Công việc gắn nguồn này: nguồn cá nhân của mình → việc cá nhân; còn lại nhóm sở hữu, rồi các nhóm được chia sẻ (theo tên),
   * nhóm đầu tiên mình có Thêm việc và xem được nguồn.
   * @param row     dòng nguồn
   * @param viewer  người xem
   * @returns       nhóm, cách thêm; không thêm được: null
   */
  private taskTargetOf(row: SourceRow, viewer: Viewer): SourceTaskTarget | null {
    if (row.teamId === personalTeamId(viewer.userId)) return { teamId: null, mode: 'personal' };
    const sharedTeams = row.shares.map((share) => share.team).sort((first, second) => first.name.localeCompare(second.name, 'vi'));
    for (const team of [row.team, ...sharedTeams]) {
      const access = viewer.accessByTeam.get(team.id);
      if (team.personal || !access || !canSources(access) || !canCreateTask(access)) continue;
      return { teamId: team.id, mode: taskCreateMode(access) === 'assign' ? 'assign' : 'propose' };
    }
    return null;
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
    await this.prisma.$transaction([
      this.prisma.sourceShare.deleteMany({ where: { sourceId } }),
      this.prisma.sourceShare.createMany({ data: teamIds.map((teamId) => ({ sourceId, teamId })) }),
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
   * Kiểm các ô như form, và tệp gốc.
   * @param sourceInput  các ô
   * @param upload       tệp gốc mới; không đổi: null
   * @param fileRequired thêm nguồn
   * @throws             ApiException 422 kèm câu báo của ô đầu tiên sai
   */
  private check(sourceInput: EditSourceRequest, upload: UploadedFile | null, fileRequired: boolean): void {
    const errors = sourceFormErrors(sourceInput, upload && { name: upload.name, size: upload.content.byteLength }, fileRequired);
    const first = Object.values(errors).find(Boolean);
    if (first) throw new ApiException(422, first);
  }

  /**
   * Ghi tệp gốc mới rồi ghi nguồn trong một giao dịch; giao dịch không thành thì xóa tệp vừa ghi trên ổ đĩa.
   * @param upload  tệp gốc
   * @param write   ghi nguồn, nhận dòng tệp vừa ghi
   * @returns       id nguồn
   */
  private async withNewFile(upload: UploadedFile, write: (transaction: Prisma.TransactionClient, file: FileObject) => Promise<string>): Promise<string> {
    let stored: FileObject | null = null;
    try {
      return await this.prisma.$transaction(async (transaction) => {
        stored = await this.filesService.create(transaction, upload);
        return write(transaction, stored);
      });
    } catch (error) {
      if (stored) await this.filesService.removeStored(stored);
      throw error;
    }
  }

  /**
   * Thêm nguồn vào nhóm ở Thuộc nhóm (null: nhóm cá nhân).
   * @param sourceInput  các ô
   * @param upload       tệp gốc
   * @param userId       người thêm
   * @returns            nguồn vừa thêm
   * @throws             ApiException 422 ô sai · 403 không có Thêm, sửa nguồn ở nhóm, hoặc chọn Chia sẻ cho mà không có Chia sẻ nguồn (không ở nhóm: 404)
   */
  async create(sourceInput: CreateSourceRequest, upload: UploadedFile | null, userId: string): Promise<SourceDetail> {
    this.check(sourceInput, upload, true);
    const teamId = sourceInput.teamId ?? personalTeamId(userId);
    const access = (await this.viewerOf(userId)).accessByTeam.get(teamId);
    if (!access || !canSources(access)) throw new ApiException(404, SOURCE_MESSAGES[404]);
    if (!canEditSources(access)) throw new ApiException(403, SOURCE_MESSAGES[403]);
    if (sourceInput.sharedTeamIds.length && !canShareSources(access)) throw new ApiException(403, SOURCE_MESSAGES.shareForbidden);
    const sharedTeamIds = await this.nextShares(teamId, sourceInput.sharedTeamIds, [], userId);

    const sourceId = await this.withNewFile(upload!, async (transaction, file) => {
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
        },
      });
      return created.id;
    });
    return this.get(sourceId, userId);
  }

  /**
   * Sửa nguồn; gửi tệp gốc mới thì thay tệp (xóa tệp cũ), loại nguồn tính lại theo tệp mới.
   * @param sourceId     id nguồn
   * @param sourceInput  các ô
   * @param upload       tệp gốc mới; giữ tệp cũ: null
   * @param userId       người sửa
   * @returns            nguồn sau khi sửa
   * @throws             ApiException 404 không xem được · 403 không có Thêm, sửa nguồn · 422 ô sai
   */
  async update(sourceId: string, sourceInput: EditSourceRequest, upload: UploadedFile | null, userId: string): Promise<SourceDetail> {
    const { row, view } = await this.findVisible(sourceId, userId);
    if (!view.ownerAccess || !canEditSources(view.ownerAccess)) throw new ApiException(403, SOURCE_MESSAGES[403]);
    this.check(sourceInput, upload, false);

    const fields = {
      title: sourceInput.title.trim(),
      issuer: sourceInput.issuer.trim(),
      date: fromVietnamTime(sourceInput.date),
      summary: sourceInput.summary as unknown as Prisma.InputJsonValue,
    };
    if (!upload) {
      await this.prisma.source.update({ where: { id: sourceId }, data: { ...fields, transcript: transcriptFor(row.file.name, sourceInput.transcript) } });
      return this.get(sourceId, userId);
    }

    // Thay tệp: nguồn trỏ sang tệp mới, xóa dòng tệp cũ rồi xóa tệp cũ trên ổ đĩa
    await this.withNewFile(upload, async (transaction, file) => {
      await transaction.source.update({ where: { id: sourceId }, data: { ...fields, type: sourceTypeOf(file.name)!, transcript: transcriptFor(file.name, sourceInput.transcript), fileId: file.id } });
      await transaction.fileObject.delete({ where: { id: row.fileId } });
      return sourceId;
    });
    await this.filesService.removeStored(row.file);
    return this.get(sourceId, userId);
  }
}
