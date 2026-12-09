/* Nhóm API files: lấy nội dung tệp gốc, tệp riêng của tổ hợp để xem, tải về (chép từ Cổng xử lí đơn; quyền theo nguồn / tổ hợp chứa tệp). */
import { Controller, Get, Param, Res, StreamableFile } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { FILE_ENDPOINTS, FILE_MESSAGES } from '@qlcv/shared';
import type { Response } from 'express';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import type { User } from '../generated/prisma/client';
import { groupViewById, sourceViewById } from '../sources/source-access';
import { contentTypeOf } from './file-content-type';
import { FilesService } from './files.service';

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
   * @throws          404 không có tệp, không được xem (không nói rõ để không lộ tệp của người khác), hoặc mất tệp trên máy chủ
   */
  @Get(FILE_ENDPOINTS.content)
  @RequireLogin()
  @ApiOkResponse({ description: 'Nội dung tệp', content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } } })
  async content(@CurrentUser() viewer: User, @Param('fileId') fileId: string, @Res({ passthrough: true }) response: Response): Promise<StreamableFile> {
    const file = await this.prisma.fileObject.findUnique({ where: { id: fileId }, include: { source: { select: { id: true } }, groupFile: { select: { groupId: true } } } });
    const view = file?.source
      ? await sourceViewById(this.prisma, file.source.id, viewer.id)
      : file?.groupFile && (await groupViewById(this.prisma, file.groupFile.groupId, viewer.id));
    if (!file || !view) throw new ApiException(404, FILE_MESSAGES.notFound);

    const { content } = await this.filesService.read(file);
    if (!content) throw new ApiException(404, FILE_MESSAGES.missing);
    response.setHeader('Content-Type', contentTypeOf(file.name));
    response.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`);
    return new StreamableFile(content);
  }
}
