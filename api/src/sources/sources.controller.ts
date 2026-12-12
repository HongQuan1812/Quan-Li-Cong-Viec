/* Nhóm API Nguồn (docs 06): Nguồn của tôi, Kho nguồn của nhóm (kèm thẻ Dung lượng nguồn), trang nguồn, thêm, sửa nguồn (multipart: trường 'source' là JSON, trường 'file' là tệp gốc),
   chia sẻ nguồn, các nhóm chia sẻ được, chủ thể gợi ý.
   GET /sources/mine, /sources/mine/storage, /sources/share-teams, /sources/issuers khai báo trước GET /sources/:sourceId để không bị route có tham số bắt mất. */
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, UploadedFile as UploadedPart, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  CreateSourceRequestSchema,
  EditSourceRequestSchema,
  SOURCE_ENDPOINTS,
  SOURCE_FILE_MAX_MB,
  SOURCE_FORM_PARTS,
  SOURCE_LIST_QUERY_FIELDS,
  SOURCE_MESSAGES,
  SetItemTagsRequestSchema,
  ShareSourceRequestSchema,
  TAG_MESSAGES,
  type SetItemTagsRequest,
  SourceDetailSchema,
  SourceIssuersResponseSchema,
  SourcePageResponseSchema,
  SourcePickResponseSchema,
  SourceShareTeamsResponseSchema,
  SourceStorageResponseSchema,
  TEAM_PERMISSION_MESSAGES,
  TranscriptRequestSchema,
  canSources,
  type ShareSourceRequest,
  type SourceDetail,
  type SourceIssuersResponse,
  type SourcePageResponse,
  type SourcePickResponse,
  type SourceShareTeamsResponse,
  type SourceStorageResponse,
  type TranscriptRequest,
} from '@qlcv/shared';
import type { ZodType } from 'zod';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { ApiException } from '../common/api-exception';
import { readListQuery } from '../common/list-page';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { User } from '../generated/prisma/client';
import type { UploadedFile } from '../files/files.service';
import { CurrentTeam, RequireTeam, type TeamContext } from '../teams/team-access.guard';
import { SourcesService } from './sources.service';

/** Tệp multer đưa vào bộ nhớ (chỉ các trường dùng tới; tránh phụ thuộc @types/multer), như Cổng xử lí đơn. */
interface MulterFile {
  originalname: string;
  buffer: Buffer;
}

/** Nhận tệp gốc tới hơn cỡ tối đa một chút, để tệp quá cỡ được báo bằng câu của shared (422) thay cho lỗi 413 của multer. */
const fileInterceptor = FileInterceptor(SOURCE_FORM_PARTS.file, { limits: { fileSize: (SOURCE_FILE_MAX_MB + 1) * 1048576 } });

/** Cột của Kho nguồn: thêm cột lọc Thuộc, không có cột Nhóm. */
const TEAM_SOURCE_FIELDS = SOURCE_LIST_QUERY_FIELDS.filter((field) => field.key !== 'team');

/** Cột của Nguồn của tôi: thêm cột Nhóm, không có cột lọc Thuộc. */
const MINE_SOURCE_FIELDS = SOURCE_LIST_QUERY_FIELDS.filter((field) => field.key !== 'owner');

/**
 * Đọc phần chữ (chuỗi JSON ở trường 'source') và tệp gốc của body multipart.
 * Multer đọc tên tệp theo latin1; trình duyệt gửi UTF-8, nên đổi lại để chữ có dấu không bị vỡ.
 * @param sourceText  chuỗi JSON
 * @param file        tệp multer; không gửi: undefined
 * @param schema      schema của phần chữ
 * @returns           phần chữ đã kiểm, tệp gốc (không gửi: null)
 * @throws            422 phần chữ thiếu, hỏng hoặc sai dạng
 */
function readSourceForm<Input>(sourceText: unknown, file: MulterFile | undefined, schema: ZodType<Input>): { sourceInput: Input; upload: UploadedFile | null } {
  let json: unknown = null;
  try {
    json = typeof sourceText === 'string' ? JSON.parse(sourceText) : null;
  } catch {
    json = null;
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ApiException(422, SOURCE_MESSAGES[422]);
  return { sourceInput: parsed.data, upload: file ? { name: Buffer.from(file.originalname, 'latin1').toString('utf8'), content: file.buffer } : null };
}

@ApiTags('sources')
@Controller()
@RequireLogin()
export class SourcesController {
  /** @param sourcesService  đọc, ghi nguồn */
  constructor(private readonly sourcesService: SourcesService) {}

  /**
   * Nguồn của tôi: nguồn ở mọi nhóm mình vào được Kho nguồn, kể cả nhóm cá nhân.
   * @returns  một trang nguồn
   * @throws   422 tham số trang sai
   */
  @Get(SOURCE_ENDPOINTS.mine)
  @ApiOkResponse({ schema: openApiSchemaOf(SourcePageResponseSchema) })
  listMine(@CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<SourcePageResponse> {
    return this.sourcesService.listMine(user.id, readListQuery(queryParams, MINE_SOURCE_FIELDS));
  }

  /** @returns  thẻ Dung lượng nguồn của Nguồn của tôi */
  @Get(SOURCE_ENDPOINTS.mineStorage)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceStorageResponseSchema) })
  mineStorage(@CurrentUser() user: User): Promise<SourceStorageResponse> {
    return this.sourcesService.mineStorage(user.id);
  }

  /** @returns  các nhóm chia sẻ được: nhóm mình ở và nhóm công khai, trừ nhóm cá nhân */
  @Get(SOURCE_ENDPOINTS.shareTeams)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceShareTeamsResponseSchema) })
  shareTeams(@CurrentUser() user: User): Promise<SourceShareTeamsResponse> {
    return this.sourcesService.shareTeams(user.id);
  }

  /**
   * Ô Nguồn của form việc: nguồn chọn được ở nhóm của việc.
   * @returns  có xem / thêm nguồn được không, các nguồn
   * @throws   404 không ở nhóm
   */
  @Get(SOURCE_ENDPOINTS.pick)
  @ApiOkResponse({ schema: openApiSchemaOf(SourcePickResponseSchema) })
  pick(@CurrentUser() user: User, @Query('teamId') teamId: string | undefined): Promise<SourcePickResponse> {
    return this.sourcesService.pick(teamId || null, user.id);
  }

  /** @returns  chủ thể ban hành gợi ý */
  @Get(SOURCE_ENDPOINTS.issuers)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceIssuersResponseSchema) })
  issuers(@CurrentUser() user: User): Promise<SourceIssuersResponse> {
    return this.sourcesService.issuers(user.id);
  }

  /**
   * Kho nguồn của nhóm.
   * @returns  một trang nguồn
   * @throws   403 không có quyền nguồn nào · 422 tham số trang sai
   */
  @Get(SOURCE_ENDPOINTS.team)
  @RequireTeam(canSources, TEAM_PERMISSION_MESSAGES.sources)
  @ApiOkResponse({ schema: openApiSchemaOf(SourcePageResponseSchema) })
  listTeam(@CurrentUser() user: User, @CurrentTeam() { team }: TeamContext, @Query() queryParams: Record<string, string | undefined>): Promise<SourcePageResponse> {
    return this.sourcesService.listTeam(team.id, user.id, readListQuery(queryParams, TEAM_SOURCE_FIELDS));
  }

  /**
   * Thẻ Dung lượng nguồn của Kho nguồn.
   * @returns  dung lượng
   * @throws   403 không có quyền nguồn nào
   */
  @Get(SOURCE_ENDPOINTS.teamStorage)
  @RequireTeam(canSources, TEAM_PERMISSION_MESSAGES.sources)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceStorageResponseSchema) })
  teamStorage(@CurrentTeam() { team }: TeamContext, @CurrentUser() user: User): Promise<SourceStorageResponse> {
    return this.sourcesService.teamStorage(team.id, user.id);
  }

  /**
   * Trang nguồn.
   * @returns  nguồn kèm tóm tắt
   * @throws   404 không có nguồn, hoặc không xem được
   */
  @Get(SOURCE_ENDPOINTS.source)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceDetailSchema) })
  get(@CurrentUser() user: User, @Param('sourceId') sourceId: string): Promise<SourceDetail> {
    return this.sourcesService.get(sourceId, user.id);
  }

  /**
   * Thêm nguồn.
   * @returns  nguồn vừa thêm (201)
   * @throws   422 ô sai, thiếu tệp gốc · 403 không có Thêm, sửa nguồn ở nhóm, hoặc Chia sẻ cho mà không có Chia sẻ nguồn · 404 không ở nhóm
   */
  @Post(SOURCE_ENDPOINTS.create)
  @UseInterceptors(fileInterceptor)
  @ApiCreatedResponse({ schema: openApiSchemaOf(SourceDetailSchema) })
  create(@CurrentUser() user: User, @Body() body: Record<string, unknown>, @UploadedPart() file: MulterFile | undefined): Promise<SourceDetail> {
    const { sourceInput, upload } = readSourceForm(body[SOURCE_FORM_PARTS.source], file, CreateSourceRequestSchema);
    return this.sourcesService.create(sourceInput, upload, user.id);
  }

  /**
   * Sửa nguồn; gửi tệp thì thay tệp gốc.
   * @returns  nguồn sau khi sửa
   * @throws   404 không xem được · 403 không có Thêm, sửa nguồn · 422 ô sai
   */
  @Put(SOURCE_ENDPOINTS.source)
  @UseInterceptors(fileInterceptor)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceDetailSchema) })
  update(
    @CurrentUser() user: User,
    @Param('sourceId') sourceId: string,
    @Body() body: Record<string, unknown>,
    @UploadedPart() file: MulterFile | undefined,
  ): Promise<SourceDetail> {
    const { sourceInput, upload } = readSourceForm(body[SOURCE_FORM_PARTS.source], file, EditSourceRequestSchema);
    return this.sourcesService.update(sourceId, sourceInput, upload, user.id);
  }

  /**
   * Lưu danh sách nhóm được chia sẻ.
   * @returns  nguồn sau khi lưu
   * @throws   404 không xem được · 403 không có Chia sẻ nguồn ở nhóm sở hữu · 422 body sai
   */
  @Put(SOURCE_ENDPOINTS.shares)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceDetailSchema) })
  share(
    @CurrentUser() user: User,
    @Param('sourceId') sourceId: string,
    @Body(new ZodValidationPipe(ShareSourceRequestSchema, SOURCE_MESSAGES[422])) shareInput: ShareSourceRequest,
  ): Promise<SourceDetail> {
    return this.sourcesService.share(sourceId, shareInput, user.id);
  }

  /**
   * Thay các tag của một nhóm hoặc của tôi cho nguồn (mục Tag ở trang nguồn).
   * @returns  nguồn sau khi đổi
   * @throws   404 không xem được · 403 không có Thêm, sửa nguồn ở nhóm · 422 body sai, nhóm không có nguồn trong Kho nguồn, tag không thuộc danh sách
   */
  @Put(SOURCE_ENDPOINTS.tags)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceDetailSchema) })
  setTags(
    @CurrentUser() user: User,
    @Param('sourceId') sourceId: string,
    @Body(new ZodValidationPipe(SetItemTagsRequestSchema, TAG_MESSAGES[422])) tagsInput: SetItemTagsRequest,
  ): Promise<SourceDetail> {
    return this.sourcesService.setTags(sourceId, tagsInput, user.id);
  }

  /**
   * Xóa nguồn (bỏ khỏi mọi tổ hợp, xóa tệp gốc).
   * @throws  404 không xem được · 403 không có Thêm, sửa nguồn · 409 còn việc gắn nguồn
   */
  @Delete(SOURCE_ENDPOINTS.source)
  @HttpCode(204)
  @ApiNoContentResponse()
  async remove(@CurrentUser() user: User, @Param('sourceId') sourceId: string): Promise<void> {
    await this.sourcesService.remove(sourceId, user.id);
  }

  /**
   * Thêm / sửa transcript của ghi âm, video.
   * @returns  nguồn sau khi lưu
   * @throws   404 không xem được · 403 không có Thêm, sửa nguồn · 422 transcript trống hoặc tệp không phải ghi âm, video
   */
  @Put(SOURCE_ENDPOINTS.transcript)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceDetailSchema) })
  saveTranscript(
    @CurrentUser() user: User,
    @Param('sourceId') sourceId: string,
    @Body(new ZodValidationPipe(TranscriptRequestSchema, SOURCE_MESSAGES.transcriptEmpty)) transcriptInput: TranscriptRequest,
  ): Promise<SourceDetail> {
    return this.sourcesService.setTranscript(sourceId, transcriptInput.transcript, user.id);
  }

  /**
   * Xóa transcript của ghi âm, video.
   * @returns  nguồn sau khi xóa
   * @throws   404 không xem được · 403 không có Thêm, sửa nguồn · 422 tệp không phải ghi âm
   */
  @Delete(SOURCE_ENDPOINTS.transcript)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceDetailSchema) })
  removeTranscript(@CurrentUser() user: User, @Param('sourceId') sourceId: string): Promise<SourceDetail> {
    return this.sourcesService.setTranscript(sourceId, null, user.id);
  }
}
