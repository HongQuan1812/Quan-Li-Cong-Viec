/* Nhóm API files: lấy nội dung tệp gốc, tệp riêng của tổ hợp, tệp của trường kiểu Tệp, tệp đính kèm báo cáo tiến độ để xem, tải về (chép từ Cổng xử lí đơn; quyền theo chỗ chứa tệp);
   tải lên tệp cho trường kiểu Tệp; Đã kiểm tra tệp đã sửa (người sửa được nguồn / tổ hợp chứa tệp). */
import { Controller, Get, HttpCode, Param, Post, Put, Res, StreamableFile, UploadedFile as UploadedPart, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { FILE_ENDPOINTS, FILE_MESSAGES, FileCheckStateSchema, INFO_FILE_MAX_MB_LIMIT, SourceFileSchema, canEditSources, type FileCheckState, type SourceFile } from '@qlcv/shared';
import type { Response } from 'express';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import type { Prisma, User } from '../generated/prisma/client';
import { openApiSchemaOf } from '../common/swagger';
import { accessByTeamOf, groupViewById, sourceViewById } from '../sources/source-access';
import { visibleTaskOf } from '../tasks/task-rows';
import { memberInfoAccessOf } from '../teams/member-info-access';
import { contentTypeOf } from './file-content-type';
import { FilesService, type FileContent } from './files.service';

/**
 * Trả nội dung tệp cho trình duyệt (không phải JSON): Content-Type theo đuôi tệp, tên tệp trong Content-Disposition.
 * Dùng cho tệp đã lưu và tệp vừa chọn trên Drive (xem trước ở form).
 * @param response  để đặt header
 * @param fileName  tên tệp
 * @param content   nội dung
 * @returns         StreamableFile
 */
export function sendFile(response: Response, fileName: string, content: FileContent): StreamableFile {
  response.setHeader('Content-Type', contentTypeOf(fileName));
  response.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`);
  if (content.size !== null) response.setHeader('Content-Length', String(content.size));
  return Buffer.isBuffer(content.body) ? new StreamableFile(content.body) : new StreamableFile(content.body);
}

/** Tệp multer đưa vào bộ nhớ (chỉ các trường dùng tới), như sources.controller. */
interface MulterFile {
  originalname: string;
  buffer: Buffer;
}

/** Đọc tệp kèm chỗ chứa tệp, đủ để xét quyền xem. */
const FILE_OWNERS_INCLUDE = {
  source: { select: { id: true } },
  groupFile: { select: { groupId: true } },
  profileValue: { select: { field: { select: { userId: true } }, memberInfos: { select: { teamId: true } } } },
  memberInfo: { select: { teamId: true, userId: true } },
  reportFile: { select: { report: { select: { taskId: true } } } },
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
   * Tải lên tệp cho trường kiểu Tệp (trang Tôi, điền thông tin cho nhóm). Gửi id tệp khi lưu giá trị / câu trả lời.
   * @param viewer  người đang đăng nhập
   * @param part    tệp (phần 'file' của multipart)
   * @returns       tệp vừa lưu (201)
   * @throws        422 không có tệp, sai định dạng, quá 50 MB
   */
  @Post(FILE_ENDPOINTS.infoUpload)
  @HttpCode(201)
  @RequireLogin()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: (INFO_FILE_MAX_MB_LIMIT + 1) * 1048576 } }))
  @ApiCreatedResponse({ schema: openApiSchemaOf(SourceFileSchema) })
  upload(@CurrentUser() viewer: User, @UploadedPart() part: MulterFile | undefined): Promise<SourceFile> {
    if (!part) throw new ApiException(422, FILE_MESSAGES.uploadMissing);
    // Multer đọc tên tệp theo latin1; trình duyệt gửi UTF-8
    return this.filesService.createInfoUpload(viewer.id, { name: Buffer.from(part.originalname, 'latin1').toString('utf8'), content: part.buffer });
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
   * Người xem bấm được Đã kiểm tra không: sửa được nguồn chứa tệp gốc / tổ hợp chứa tệp riêng (Thêm, sửa nguồn ở nhóm sở hữu); tệp kiểu Tệp: không.
   * @param file      tệp kèm chỗ chứa
   * @param viewerId  người xem
   * @returns         true = bấm được
   */
  private async canCheck(file: Prisma.FileObjectGetPayload<{ include: typeof FILE_OWNERS_INCLUDE }>, viewerId: string): Promise<boolean> {
    const view = file.source
      ? await sourceViewById(this.prisma, file.source.id, viewerId)
      : file.groupFile
        ? await groupViewById(this.prisma, file.groupFile.groupId, viewerId)
        : null;
    return !!view?.ownerAccess && canEditSources(view.ownerAccess);
  }

  /**
   * Người xem có xem được tệp không, theo chỗ chứa tệp: nguồn, tổ hợp (xem được nguồn, tổ hợp) · giá trị kiểu Tệp ở trang Tôi, câu tự điền
   * (chính chủ, hoặc xem được thông tin của người đó ở nhóm đang dùng tệp) · tệp đính kèm báo cáo tiến độ (xem được việc) · tệp vừa tải lên chưa lưu (người tải lên).
   * @param file      tệp kèm chỗ chứa
   * @param viewerId  người xem
   * @returns         true = xem được
   */
  private async canView(file: Prisma.FileObjectGetPayload<{ include: typeof FILE_OWNERS_INCLUDE }>, viewerId: string): Promise<boolean> {
    if (file.source) return !!(await sourceViewById(this.prisma, file.source.id, viewerId));
    if (file.groupFile) return !!(await groupViewById(this.prisma, file.groupFile.groupId, viewerId));
    if (file.reportFile) return !!(await visibleTaskOf(this.prisma, file.reportFile.report.taskId, viewerId));

    // Tệp kiểu Tệp: chủ, các nhóm đang dùng tệp
    const owner = file.profileValue?.field.userId ?? file.memberInfo?.userId ?? file.uploadedById;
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
