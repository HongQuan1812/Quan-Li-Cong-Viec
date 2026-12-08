/* Nguồn (docs 06): danh sách (Kho nguồn, Nguồn của tôi), thẻ Dung lượng nguồn, trang nguồn, thêm, sửa, chủ thể ban hành gợi ý.
   Quyền: xem khi có một trong ba quyền nguồn ở nhóm sở hữu; thêm, sửa khi có Thêm, sửa nguồn ở nhóm đó (sourceAccessOf, canEditSources). */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  DEFAULT_SOURCE_ISSUERS,
  SOURCE_MESSAGES,
  canEditSources,
  canSources,
  sourceFormErrors,
  sourceStorageOf,
  sourceTypeOf,
  type CreateSourceRequest,
  type EditSourceRequest,
  type ListQuery,
  type SourceDetail,
  type SourceFile,
  type SourceIssuersResponse,
  type SourcePageResponse,
  type SourceStorageResponse,
  type SourceSummary,
  type TeamAccess,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { findListPage, sortByIds } from '../common/list-page';
import { PrismaService } from '../common/prisma.service';
import { fromVietnamTime, toVietnamTime } from '../common/vietnam-time';
import type { FileObject, Prisma } from '../generated/prisma/client';
import { FilesService, type UploadedFile } from '../files/files.service';
import { teamAccessOfMember } from '../tasks/task-rows';
import { personalTeamId } from '../teams/personal-team';
import { sourceAccessOf } from './source-access';
import { sourceListSource } from './source-list-source';

/** Các bảng đọc kèm nguồn: nhóm sở hữu, tệp gốc, người thêm. */
const SOURCE_INCLUDE = {
  team: { select: { id: true, name: true, personal: true } },
  file: true,
  createdBy: { select: { id: true, name: true } },
} satisfies Prisma.SourceInclude;

type SourceRow = Prisma.SourceGetPayload<{ include: typeof SOURCE_INCLUDE }>;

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
   * Nguồn theo SourceSummarySchema.
   * @param row     dòng nguồn
   * @param access  quyền của người xem ở nhóm sở hữu
   * @param file    tệp gốc đã kiểm (còn không, đã sửa không)
   * @returns       nguồn ở danh sách
   */
  private toSummary(row: SourceRow, access: TeamAccess, file: SourceFile): SourceSummary {
    return {
      id: row.id,
      team: { id: row.team.id, name: row.team.personal ? SOURCE_MESSAGES.personalTeam : row.team.name, personal: row.team.personal },
      title: row.title,
      type: row.type,
      issuer: row.issuer,
      date: toVietnamTime(row.date),
      file,
      createdBy: row.createdBy,
      createdAt: toVietnamTime(row.createdAt),
      canEdit: canEditSources(access),
    };
  }

  /**
   * Quyền của mình ở mọi nhóm mình đang ở (kể cả nhóm cá nhân).
   * @param userId  người xem
   * @returns       quyền theo id nhóm
   */
  private async accessByTeam(userId: string): Promise<Map<string, TeamAccess>> {
    const members = await this.prisma.member.findMany({ where: { userId }, include: { team: true, role: true } });
    return new Map(members.map((member) => [member.teamId, teamAccessOfMember(member, userId)]));
  }

  /**
   * Một trang nguồn.
   * @param teamIds    các nhóm của danh sách
   * @param mine       Nguồn của tôi
   * @param listQuery  trang, tìm, sắp xếp, lọc
   * @param accessOf   quyền của mình ở một nhóm của danh sách
   * @returns          theo SourcePageResponseSchema
   */
  private async page(teamIds: string[], mine: boolean, listQuery: ListQuery, accessOf: (teamId: string) => TeamAccess): Promise<SourcePageResponse> {
    await this.checkFiles(teamIds);
    const { ids, ...pageMeta } = await findListPage<string>(this.prisma, sourceListSource(teamIds, mine), listQuery);
    const rows = await this.prisma.source.findMany({ where: { id: { in: ids } }, include: SOURCE_INCLUDE });
    const sources = sortByIds(ids, rows, (row) => row.id).map((row) => this.toSummary(row, accessOf(row.teamId), this.filesService.sourceFileOf(row.file)));
    return { sources, ...pageMeta };
  }

  /**
   * Kiểm tệp gốc của mọi nguồn ở các nhóm còn trên ổ đĩa không (Mất tệp), trước khi lọc cột Tệp gốc, đếm dung lượng.
   * @param teamIds  các nhóm của danh sách
   */
  private async checkFiles(teamIds: string[]): Promise<void> {
    await this.filesService.checkMissing(await this.prisma.fileObject.findMany({ where: { source: { teamId: { in: teamIds } } } }));
  }

  /**
   * Thẻ Dung lượng nguồn: mọi nguồn ở các nhóm (không theo tìm, lọc của bảng).
   * @param teamIds  các nhóm của danh sách
   * @returns        theo SourceStorageResponseSchema
   */
  private async storage(teamIds: string[]): Promise<SourceStorageResponse> {
    await this.checkFiles(teamIds);
    const rows = await this.prisma.source.findMany({ where: { teamId: { in: teamIds } }, select: { type: true, file: { select: { sizeBytes: true, missingAt: true } } } });
    return sourceStorageOf(rows.map((row) => ({ type: row.type, size: row.file.sizeBytes, missing: !!row.file.missingAt })));
  }

  /**
   * Các nhóm mình vào được Kho nguồn (một trong ba quyền nguồn), kể cả nhóm cá nhân: phạm vi của Nguồn của tôi.
   * @param userId  người xem
   * @returns       quyền theo id nhóm (mọi nhóm mình ở), id các nhóm vào được Kho nguồn
   */
  private async sourceTeams(userId: string): Promise<{ accessByTeam: Map<string, TeamAccess>; teamIds: string[] }> {
    const accessByTeam = await this.accessByTeam(userId);
    return { accessByTeam, teamIds: [...accessByTeam].filter(([, access]) => canSources(access)).map(([teamId]) => teamId) };
  }

  /**
   * Kho nguồn của một nhóm (quyền đã kiểm ở TeamAccessGuard).
   * @param teamId     nhóm
   * @param access     quyền của mình ở nhóm
   * @param listQuery  trang, tìm, sắp xếp, lọc
   * @returns          một trang nguồn
   */
  listTeam(teamId: string, access: TeamAccess, listQuery: ListQuery): Promise<SourcePageResponse> {
    return this.page([teamId], false, listQuery, () => access);
  }

  /**
   * Nguồn của tôi: nguồn ở mọi nhóm mình vào được Kho nguồn, kể cả nhóm cá nhân.
   * @param userId     người xem
   * @param listQuery  trang, tìm, sắp xếp, lọc
   * @returns          một trang nguồn
   */
  async listMine(userId: string, listQuery: ListQuery): Promise<SourcePageResponse> {
    const { accessByTeam, teamIds } = await this.sourceTeams(userId);
    return this.page(teamIds, true, listQuery, (teamId) => accessByTeam.get(teamId)!);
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
    return this.storage((await this.sourceTeams(userId)).teamIds);
  }

  /**
   * Chủ thể ban hành gợi ý: có sẵn, rồi các chủ thể đã nhập ở nguồn mình xem được (theo tên).
   * @param userId  người xem
   * @returns       theo SourceIssuersResponseSchema
   */
  async issuers(userId: string): Promise<SourceIssuersResponse> {
    const { teamIds } = await this.sourceTeams(userId);
    const used = await this.prisma.source.findMany({ where: { teamId: { in: teamIds } }, select: { issuer: true }, distinct: ['issuer'], orderBy: { issuer: 'asc' } });
    return { issuers: [...new Set([...DEFAULT_SOURCE_ISSUERS, ...used.map((source) => source.issuer)])] };
  }

  /**
   * Đọc một nguồn mình xem được.
   * @param sourceId  id nguồn
   * @param userId    người xem
   * @returns         dòng nguồn, quyền ở nhóm sở hữu
   * @throws          ApiException 404 không có nguồn, hoặc không xem được
   */
  private async findVisible(sourceId: string, userId: string): Promise<{ row: SourceRow; access: TeamAccess }> {
    const row = await this.prisma.source.findUnique({ where: { id: sourceId }, include: SOURCE_INCLUDE });
    const access = row && (await sourceAccessOf(this.prisma, row.teamId, userId));
    if (!row || !access) throw new ApiException(404, SOURCE_MESSAGES[404]);
    return { row, access };
  }

  /**
   * Trang nguồn kèm nội dung tóm tắt; đọc tệp gốc để biết Mất tệp, Tệp đã sửa.
   * @param row     dòng nguồn
   * @param access  quyền của người xem
   * @returns       theo SourceDetailSchema
   */
  private async toDetail(row: SourceRow, access: TeamAccess): Promise<SourceDetail> {
    const { file } = await this.filesService.read(row.file);
    return { ...this.toSummary(row, access, file), summary: row.summary as unknown as SourceDetail['summary'] };
  }

  /**
   * Trang nguồn.
   * @param sourceId  id nguồn
   * @param userId    người xem
   * @returns         nguồn kèm tóm tắt
   * @throws          ApiException 404 (findVisible)
   */
  async get(sourceId: string, userId: string): Promise<SourceDetail> {
    const { row, access } = await this.findVisible(sourceId, userId);
    return this.toDetail(row, access);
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
   * @throws             ApiException 422 ô sai · 403 không có Thêm, sửa nguồn ở nhóm (không ở nhóm: 404)
   */
  async create(sourceInput: CreateSourceRequest, upload: UploadedFile | null, userId: string): Promise<SourceDetail> {
    this.check(sourceInput, upload, true);
    const teamId = sourceInput.teamId ?? personalTeamId(userId);
    const access = await sourceAccessOf(this.prisma, teamId, userId);
    if (!access) throw new ApiException(404, SOURCE_MESSAGES[404]);
    if (!canEditSources(access)) throw new ApiException(403, SOURCE_MESSAGES[403]);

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
          fileId: file.id,
          createdById: userId,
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
    const { row, access } = await this.findVisible(sourceId, userId);
    if (!canEditSources(access)) throw new ApiException(403, SOURCE_MESSAGES[403]);
    this.check(sourceInput, upload, false);

    const fields = {
      title: sourceInput.title.trim(),
      issuer: sourceInput.issuer.trim(),
      date: fromVietnamTime(sourceInput.date),
      summary: sourceInput.summary as unknown as Prisma.InputJsonValue,
    };
    if (!upload) {
      await this.prisma.source.update({ where: { id: sourceId }, data: fields });
      return this.get(sourceId, userId);
    }

    // Thay tệp: nguồn trỏ sang tệp mới, xóa dòng tệp cũ rồi xóa tệp cũ trên ổ đĩa
    await this.withNewFile(upload, async (transaction, file) => {
      await transaction.source.update({ where: { id: sourceId }, data: { ...fields, type: sourceTypeOf(file.name)!, fileId: file.id } });
      await transaction.fileObject.delete({ where: { id: row.fileId } });
      return sourceId;
    });
    await this.filesService.removeStored(row.file);
    return this.get(sourceId, userId);
  }
}
