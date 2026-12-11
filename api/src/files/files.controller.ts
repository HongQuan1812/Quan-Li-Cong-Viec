/* Nhóm API files: lấy nội dung tệp gốc, tệp riêng của tổ hợp / của việc, tệp của trường kiểu Tệp, tệp đính kèm báo cáo tiến độ, tệp của tin để xem, tải về (chép từ Cổng xử lí đơn; quyền theo chỗ chứa tệp);
   Đã kiểm tra tệp đã sửa (người sửa được nguồn / tổ hợp / việc chứa tệp). */
import { Controller, Get, Param, Put, Res, StreamableFile } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { FILE_ENDPOINTS, FILE_MESSAGES, FileCheckStateSchema, SourceFileSchema, canApproveTask, canEditSources, canEditTask, type FileCheckState, type SourceFile } from '@qlcv/shared';
import type { Response } from 'express';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import type { Prisma, User } from '../generated/prisma/client';
import { openApiSchemaOf } from '../common/swagger';
import { accessByTeamOf, groupViewById, sourceViewById } from '../sources/source-access';
import { toTaskSummary, visibleTaskOf } from '../tasks/task-rows';
import { memberInfoAccessOf } from '../teams/member-info-access';
import { contentTypeOf } from './file-content-type';
import { FilesService, type FileContent } from './files.service';

/** Tệp do người dùng gửi có thể chứa mã độc (HTML, SVG có script): trình duyệt không chạy, không đoán kiểu (docs 10, Bảo mật điểm 3). */
const FILE_CONTENT_SECURITY_POLICY = "default-src 'none'; sandbox";

/**
 * Trả nội dung tệp cho trình duyệt (không phải JSON): Content-Type theo đuôi tệp, tên tệp trong Content-Disposition.
 * Dùng cho tệp đã lưu và tệp vừa chọn trên Drive (xem trước ở form). Giao diện đọc tệp bằng fetch rồi tự vẽ,
 * nên tệp luôn trả dạng tải về (attachment), kèm CSP sandbox, nosniff: mở thẳng đường dẫn cũng không chạy được mã trong tệp.
 * @param response  để đặt header
 * @param fileName  tên tệp
 * @param content   nội dung
 * @returns         StreamableFile
 */
export function sendFile(response: Response, fileName: string, content: FileContent): StreamableFile {
  response.setHeader('Content-Type', contentTypeOf(fileName));
  response.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`);
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Security-Policy', FILE_CONTENT_SECURITY_POLICY);
  if (content.size !== null) response.setHeader('Content-Length', String(content.size));
  return Buffer.isBuffer(content.body) ? new StreamableFile(content.body) : new StreamableFile(content.body);
}

/** Đọc tệp kèm chỗ chứa tệp, đủ để xét quyền xem. */
const FILE_OWNERS_INCLUDE = {
  source: { select: { id: true } },
  groupFile: { select: { groupId: true } },
  tasks: { select: { id: true } },
  profileValue: { select: { field: { select: { userId: true } }, memberInfos: { select: { teamId: true } } } },
  memberInfo: { select: { teamId: true, userId: true } },
  reportFile: { select: { report: { select: { taskId: true } } } },
  postFile: { select: { post: { select: { teamId: true, shares: { select: { teamId: true } } } } } },
} as const;

@ApiTags('files')
@Controller()
export class FilesController {
  /**
   * @param prisma        đọc tệp kèm nguồn chứa tệp
   * @param filesService  đọc tệp, phát hiện Tệp đã sửa
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly filesService: FilesService,
  ) {}

  /**
   * Trả nội dung một tệp (không phải JSON).
   * @param viewer    người đang đăng nhập
   * @param fileId    id tệp
   * @param response  để đặt Content-Type và Content-Disposition
   * @returns         nội dung tệp
   * @throws          404 không có tệp, không được xem (không nói rõ để không lộ tệp của người khác), hoặc mất tệp (tệp Drive: kèm lí do) ·
   *                  422 tệp Google quá cỡ export · 502 Google Drive lỗi
   */
  @Get(FILE_ENDPOINTS.content)
  @RequireLogin()
  @ApiOkResponse({ description: 'Nội dung tệp', content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } } })
  async content(@CurrentUser() viewer: User, @Param('fileId') fileId: string, @Res({ passthrough: true }) response: Response): Promise<StreamableFile> {
    const file = await this.viewableFile(fileId, viewer.id);
    return sendFile(response, file.name, await this.filesService.open(file));
  }

  /**
   * Người xem bấm được Đã kiểm tra tệp đã sửa không.
   * @param viewer  người đang đăng nhập
   * @param fileId  id tệp
   * @returns       { canCheck }
   * @throws        404 không có tệp, không được xem
   */
  @Get(FILE_ENDPOINTS.check)
  @RequireLogin()
  @ApiOkResponse({ schema: openApiSchemaOf(FileCheckStateSchema) })
  async checkState(@CurrentUser() viewer: User, @Param('fileId') fileId: string): Promise<FileCheckState> {
    const file = await this.viewableFile(fileId, viewer.id);
    return { canCheck: await this.canCheck(file, viewer.id) };
  }

  /**
   * Đã kiểm tra tệp đã sửa: bỏ cảnh báo Tệp đã sửa (lưu ngay, docs 09).
   * @param viewer  người đang đăng nhập
   * @param fileId  id tệp
   * @returns       tệp sau khi bỏ cảnh báo
   * @throws        404 không có tệp, không được xem, mất tệp (tệp Drive: kèm lí do) · 403 không sửa được nguồn / tổ hợp chứa tệp · 502 Google lỗi
   */
  @Put(FILE_ENDPOINTS.check)
  @RequireLogin()
  @ApiOkResponse({ schema: openApiSchemaOf(SourceFileSchema) })
  async check(@CurrentUser() viewer: User, @Param('fileId') fileId: string): Promise<SourceFile> {
    const file = await this.viewableFile(fileId, viewer.id);
    if (!(await this.canCheck(file, viewer.id))) throw new ApiException(403, FILE_MESSAGES.checkForbidden);
    return this.filesService.markChecked(file);
  }

  /**
   * Tệp kèm chỗ chứa, người xem xem được.
   * @param fileId    id tệp
   * @param viewerId  người xem
   * @returns         tệp kèm chỗ chứa
   * @throws          404 không có tệp, không được xem
   */
  private async viewableFile(fileId: string, viewerId: string) {
    const file = await this.prisma.fileObject.findUnique({ where: { id: fileId }, include: FILE_OWNERS_INCLUDE });
    if (!file || !(await this.canView(file, viewerId))) throw new ApiException(404, FILE_MESSAGES.notFound);
    return file;
  }

  /**
   * Người xem bấm được Đã kiểm tra không: sửa được nguồn chứa tệp gốc / tổ hợp chứa tệp riêng (Thêm, sửa nguồn ở nhóm sở hữu), sửa được một việc dùng tệp riêng;
   * tệp kiểu Tệp: không.
   * @param file      tệp kèm chỗ chứa
   * @param viewerId  người xem
   * @returns         true = bấm được
   */
  private async canCheck(file: Prisma.FileObjectGetPayload<{ include: typeof FILE_OWNERS_INCLUDE }>, viewerId: string): Promise<boolean> {
    // Tệp riêng của việc: sửa được một việc dùng tệp
    for (const { id } of file.tasks) {
      const visible = await visibleTaskOf(this.prisma, id, viewerId);
      if (visible && canEditTask(canApproveTask(visible.access), toTaskSummary(visible.row, visible.access, viewerId), viewerId)) return true;
    }
    if (file.tasks.length) return false;
    const view = file.source
      ? await sourceViewById(this.prisma, file.source.id, viewerId)
      : file.groupFile
        ? await groupViewById(this.prisma, file.groupFile.groupId, viewerId)
        : null;
    return !!view?.ownerAccess && canEditSources(view.ownerAccess);
  }

  /**
   * Người xem có xem được tệp không, theo chỗ chứa tệp: nguồn, tổ hợp (xem được nguồn, tổ hợp) · giá trị kiểu Tệp ở trang Tôi, câu tự điền
   * (chính chủ, hoặc xem được thông tin của người đó ở nhóm đang dùng tệp) · tệp đính kèm báo cáo tiến độ (xem được việc) · tệp riêng của việc (xem được một việc dùng tệp) ·
   * tệp của tin (ở nhóm sở hữu hoặc một nhóm được chia sẻ, docs 11).
   * @param file      tệp kèm chỗ chứa
   * @param viewerId  người xem
   * @returns         true = xem được
   */
  private async canView(file: Prisma.FileObjectGetPayload<{ include: typeof FILE_OWNERS_INCLUDE }>, viewerId: string): Promise<boolean> {
    if (file.source) return !!(await sourceViewById(this.prisma, file.source.id, viewerId));
    if (file.groupFile) return !!(await groupViewById(this.prisma, file.groupFile.groupId, viewerId));
    if (file.reportFile) return !!(await visibleTaskOf(this.prisma, file.reportFile.report.taskId, viewerId));
    for (const { id } of file.tasks) if (await visibleTaskOf(this.prisma, id, viewerId)) return true;
    if (file.tasks.length) return false;
    if (file.postFile) {
      const { post } = file.postFile;
      return !!(await this.prisma.member.count({ where: { userId: viewerId, teamId: { in: [post.teamId, ...post.shares.map((share) => share.teamId)] } } }));
    }

    // Tệp kiểu Tệp: chủ, các nhóm đang dùng tệp
    const owner = file.profileValue?.field.userId ?? file.memberInfo?.userId;
    if (!owner) return false;
    if (owner === viewerId) return true;
    const teamIds = file.profileValue ? file.profileValue.memberInfos.map((use) => use.teamId) : file.memberInfo ? [file.memberInfo.teamId] : [];
    const accessByTeam = await accessByTeamOf(this.prisma, viewerId);
    for (const teamId of teamIds) {
      const access = accessByTeam.get(teamId);
      if (access && (await memberInfoAccessOf(this.prisma, teamId, access, viewerId, owner)) === 'ok') return true;
    }
    return false;
  }
}
