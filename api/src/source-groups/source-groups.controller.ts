/* Nhóm API Tổ hợp nguồn (docs 06, mục Tổ hợp): Tổ hợp nguồn của Nguồn của tôi, của Kho nguồn, trang tổ hợp, thêm, sửa (multipart: trường 'group' là JSON,
   các trường 'files' là tệp riêng mới), xóa, chia sẻ tổ hợp.
   Ô Nguồn của form việc: tổ hợp chọn được (pick). GET /source-groups/mine, /source-groups/pick khai báo trước GET /source-groups/:groupId để không bị route có tham số bắt mất. */
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  CreateSourceGroupRequestSchema,
  EditSourceGroupRequestSchema,
  SOURCE_FILE_MAX_MB,
  SOURCE_GROUP_ENDPOINTS,
  SOURCE_GROUP_FILES_MAX,
  SOURCE_GROUP_FORM_PARTS,
  SOURCE_GROUP_LIST_QUERY_FIELDS,
  SOURCE_GROUP_MESSAGES,
  SOURCE_MESSAGES,
  SetItemTagsRequestSchema,
  ShareSourceRequestSchema,
  TAG_MESSAGES,
  type SetItemTagsRequest,
  SourceGroupDetailSchema,
  SourceGroupPageResponseSchema,
  SourceGroupPickResponseSchema,
  TEAM_PERMISSION_MESSAGES,
  canSources,
  type ShareSourceRequest,
  type SourceGroupDetail,
  type SourceGroupPageResponse,
  type SourceGroupPickResponse,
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
import { SourceGroupsService } from './source-groups.service';

/** Tệp multer đưa vào bộ nhớ (chỉ các trường dùng tới), như SourcesController. */
interface MulterFile {
  originalname: string;
  buffer: Buffer;
}

/** Nhận tệp riêng tới hơn cỡ tối đa một chút (tệp quá cỡ báo bằng câu của shared, 422), quá số tệp thêm một để báo bằng câu của shared. */
const filesInterceptor = FilesInterceptor(SOURCE_GROUP_FORM_PARTS.files, SOURCE_GROUP_FILES_MAX + 1, { limits: { fileSize: (SOURCE_FILE_MAX_MB + 1) * 1048576 } });

/** Cột của Tổ hợp nguồn ở Kho nguồn: thêm cột lọc Thuộc, không có cột Nhóm. */
const TEAM_GROUP_FIELDS = SOURCE_GROUP_LIST_QUERY_FIELDS.filter((field) => field.key !== 'team');

/** Cột của Tổ hợp nguồn ở Nguồn của tôi: thêm cột Nhóm, không có cột lọc Thuộc. */
const MINE_GROUP_FIELDS = SOURCE_GROUP_LIST_QUERY_FIELDS.filter((field) => field.key !== 'owner');

/**
 * Đọc phần chữ (chuỗi JSON ở trường 'group') và tệp riêng của body multipart. Tên tệp multer đọc theo latin1, đổi lại UTF-8.
 * @param groupText  chuỗi JSON
 * @param files      tệp multer; không gửi: undefined
 * @param schema     schema của phần chữ
 * @returns          phần chữ đã kiểm, tệp riêng mới
 * @throws           422 phần chữ thiếu, hỏng hoặc sai dạng
 */
function readGroupForm<Input>(groupText: unknown, files: MulterFile[] | undefined, schema: ZodType<Input>): { groupInput: Input; uploads: UploadedFile[] } {
  let json: unknown = null;
  try {
    json = typeof groupText === 'string' ? JSON.parse(groupText) : null;
  } catch {
    json = null;
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ApiException(422, SOURCE_GROUP_MESSAGES[422]);
  return { groupInput: parsed.data, uploads: (files ?? []).map((file) => ({ name: Buffer.from(file.originalname, 'latin1').toString('utf8'), content: file.buffer })) };
}

@ApiTags('source-groups')
@Controller()
@RequireLogin()
export class SourceGroupsController {
  /** @param sourceGroupsService  đọc, ghi tổ hợp */
  constructor(private readonly sourceGroupsService: SourceGroupsService) {}

  /**
   * Tổ hợp nguồn của Nguồn của tôi.
   * @returns  một trang tổ hợp
   * @throws   422 tham số trang sai
   */
  @Get(SOURCE_GROUP_ENDPOINTS.mine)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceGroupPageResponseSchema) })
  listMine(@CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<SourceGroupPageResponse> {
    return this.sourceGroupsService.listMine(user.id, readListQuery(queryParams, MINE_GROUP_FIELDS));
  }

  /**
   * Ô Nguồn của form việc, Tổ hợp nguồn: tổ hợp chọn được ở nhóm của việc.
   * @returns  có tạo tổ hợp được không, các tổ hợp
   * @throws   404 không ở nhóm
   */
  @Get(SOURCE_GROUP_ENDPOINTS.pick)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceGroupPickResponseSchema) })
  pick(@CurrentUser() user: User, @Query('teamId') teamId: string | undefined): Promise<SourceGroupPickResponse> {
    return this.sourceGroupsService.pick(teamId || null, user.id);
  }

  /**
   * Tổ hợp nguồn ở Kho nguồn của nhóm.
   * @returns  một trang tổ hợp
   * @throws   403 không có quyền nguồn nào · 422 tham số trang sai
   */
  @Get(SOURCE_GROUP_ENDPOINTS.team)
  @RequireTeam(canSources, TEAM_PERMISSION_MESSAGES.sources)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceGroupPageResponseSchema) })
  listTeam(@CurrentUser() user: User, @CurrentTeam() { team }: TeamContext, @Query() queryParams: Record<string, string | undefined>): Promise<SourceGroupPageResponse> {
    return this.sourceGroupsService.listTeam(team.id, user.id, readListQuery(queryParams, TEAM_GROUP_FIELDS));
  }

  /**
   * Trang tổ hợp.
   * @returns  tổ hợp kèm Lịch sử
   * @throws   404 không có tổ hợp, hoặc không xem được
   */
  @Get(SOURCE_GROUP_ENDPOINTS.group)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceGroupDetailSchema) })
  get(@CurrentUser() user: User, @Param('groupId') groupId: string): Promise<SourceGroupDetail> {
    return this.sourceGroupsService.get(groupId, user.id);
  }

  /**
   * Thêm tổ hợp.
   * @returns  tổ hợp vừa thêm (201)
   * @throws   422 ô sai, nguồn không dùng được · 403 không có Thêm, sửa nguồn ở nhóm, hoặc Chia sẻ cho mà không có Chia sẻ nguồn · 404 không ở nhóm
   */
  @Post(SOURCE_GROUP_ENDPOINTS.create)
  @UseInterceptors(filesInterceptor)
  @ApiCreatedResponse({ schema: openApiSchemaOf(SourceGroupDetailSchema) })
  create(@CurrentUser() user: User, @Body() body: Record<string, unknown>, @UploadedFiles() files: MulterFile[] | undefined): Promise<SourceGroupDetail> {
    const { groupInput, uploads } = readGroupForm(body[SOURCE_GROUP_FORM_PARTS.group], files, CreateSourceGroupRequestSchema);
    return this.sourceGroupsService.create(groupInput, uploads, user.id);
  }

  /**
   * Sửa tổ hợp.
   * @returns  tổ hợp sau khi sửa
   * @throws   404 không xem được · 403 không có Thêm, sửa nguồn · 422 ô sai, nguồn không dùng được
   */
  @Put(SOURCE_GROUP_ENDPOINTS.group)
  @UseInterceptors(filesInterceptor)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceGroupDetailSchema) })
  update(
    @CurrentUser() user: User,
    @Param('groupId') groupId: string,
    @Body() body: Record<string, unknown>,
    @UploadedFiles() files: MulterFile[] | undefined,
  ): Promise<SourceGroupDetail> {
    const { groupInput, uploads } = readGroupForm(body[SOURCE_GROUP_FORM_PARTS.group], files, EditSourceGroupRequestSchema);
    return this.sourceGroupsService.update(groupId, groupInput, uploads, user.id);
  }

  /**
   * Xóa tổ hợp (xóa tệp riêng; nguồn trong tổ hợp vẫn còn).
   * @throws  404 không xem được · 403 không có Thêm, sửa nguồn · 409 còn việc thuộc tổ hợp
   */
  @Delete(SOURCE_GROUP_ENDPOINTS.group)
  @HttpCode(204)
  @ApiNoContentResponse()
  async remove(@CurrentUser() user: User, @Param('groupId') groupId: string): Promise<void> {
    await this.sourceGroupsService.remove(groupId, user.id);
  }

  /**
   * Lưu danh sách nhóm được chia sẻ.
   * @returns  tổ hợp sau khi lưu
   * @throws   404 không xem được · 403 không có Chia sẻ nguồn ở nhóm sở hữu · 422 body sai
   */
  @Put(SOURCE_GROUP_ENDPOINTS.shares)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceGroupDetailSchema) })
  share(
    @CurrentUser() user: User,
    @Param('groupId') groupId: string,
    @Body(new ZodValidationPipe(ShareSourceRequestSchema, SOURCE_MESSAGES[422])) shareInput: ShareSourceRequest,
  ): Promise<SourceGroupDetail> {
    return this.sourceGroupsService.share(groupId, shareInput, user.id);
  }

  /**
   * Thay các tag của một nhóm hoặc của tôi cho tổ hợp (mục Tag ở trang tổ hợp).
   * @returns  tổ hợp sau khi đổi
   * @throws   404 không xem được · 403 không có Thêm, sửa nguồn ở nhóm · 422 body sai, nhóm không có tổ hợp trong Kho nguồn, tag không thuộc danh sách
   */
  @Put(SOURCE_GROUP_ENDPOINTS.tags)
  @ApiOkResponse({ schema: openApiSchemaOf(SourceGroupDetailSchema) })
  setTags(
    @CurrentUser() user: User,
    @Param('groupId') groupId: string,
    @Body(new ZodValidationPipe(SetItemTagsRequestSchema, TAG_MESSAGES[422])) tagsInput: SetItemTagsRequest,
  ): Promise<SourceGroupDetail> {
    return this.sourceGroupsService.setTags(groupId, tagsInput, user.id);
  }
}
