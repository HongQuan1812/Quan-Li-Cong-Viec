/* Nhóm API Tag (docs 04, mục Tag công việc): tag của nhóm (mọi thành viên xem; tạo, đổi tên, xóa theo quyền của loại) ·
   tag của tôi (danh sách của nhóm cá nhân, luôn sửa được). Đặt tag của tôi cho một việc: PUT /tasks/:taskId/my-tags. */
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  ALL_TEAM_PERMISSIONS,
  SOURCE_TAG_ITEMS,
  SetMyTagsRequestSchema,
  TAG_ENDPOINTS,
  TAG_KINDS,
  TAG_MESSAGES,
  TASK_ENDPOINTS,
  TagListResponseSchema,
  TagRequestSchema,
  TagSchema,
  TaskDetailSchema,
  type SetMyTagsRequest,
  type SourceTagItems,
  type Tag,
  type TagKind,
  type TagListResponse,
  type TagRequest,
  type TaskDetail,
  type TeamAccess,
} from '@qlcv/shared';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { ApiException } from '../common/api-exception';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { User } from '../generated/prisma/client';
import { parseTaskId } from '../tasks/tasks.controller';
import { CurrentTeam, RequireTeam, type TeamContext } from '../teams/team-access.guard';
import { personalTeamId } from '../teams/personal-team';
import { TagsService } from './tags.service';

/** Kiểm body tạo, đổi tên (tên kiểm ở tag-lists). */
const tagBody = new ZodValidationPipe(TagRequestSchema, TAG_MESSAGES[422]);

/** Kiểm body đặt tag của tôi của một việc. */
const setMyTagsBody = new ZodValidationPipe(SetMyTagsRequestSchema, TAG_MESSAGES[422]);

/** Quyền ở nhóm cá nhân: đủ mọi quyền (tag của tôi luôn sửa được). */
const PERSONAL_ACCESS: TeamAccess = { isOwner: true, personal: true, permissions: [...ALL_TEAM_PERMISSIONS] };

/**
 * Đọc loại tag trên đường dẫn.
 * @param text  giá trị trên đường dẫn
 * @returns     loại tag
 * @throws      ApiException 404 loại không có
 */
function parseTagKind(text: string): TagKind {
  if (!(TAG_KINDS as readonly string[]).includes(text)) throw new ApiException(404, TAG_MESSAGES[404]);
  return text as TagKind;
}

/**
 * Đọc ?items= của danh sách tag loại source (đếm nguồn hay tổ hợp).
 * @param text  giá trị gửi lên; không gửi: nguồn
 * @returns     loại mục đếm
 * @throws      ApiException 422 giá trị lạ
 */
function parseTagItems(text: string | undefined): SourceTagItems {
  if (text === undefined) return 'sources';
  if (!(SOURCE_TAG_ITEMS as readonly string[]).includes(text)) throw new ApiException(422, TAG_MESSAGES[422]);
  return text as SourceTagItems;
}

@ApiTags('tags')
@Controller()
@RequireLogin()
export class TagsController {
  /** @param tagsService  đọc, tạo, đổi tên, xóa tag; tag của tôi của một việc */
  constructor(private readonly tagsService: TagsService) {}

  /** @throws  404 không ở nhóm, loại không có */
  @Get(TAG_ENDPOINTS.teamTags)
  @RequireTeam()
  @ApiOkResponse({ schema: openApiSchemaOf(TagListResponseSchema) })
  listTeam(@CurrentTeam() { team, access }: TeamContext, @Param('kind') kind: string, @Query('items') items: string | undefined, @CurrentUser() user: User): Promise<TagListResponse> {
    return this.tagsService.listTeam(team.id, parseTagKind(kind), access, user.id, parseTagItems(items));
  }

  /** @throws  404 không ở nhóm · 403 không có quyền sửa tag của loại này · 422 tên sai */
  @Post(TAG_ENDPOINTS.teamTags)
  @RequireTeam()
  @ApiCreatedResponse({ schema: openApiSchemaOf(TagSchema) })
  createTeam(@CurrentTeam() { team, access }: TeamContext, @Param('kind') kind: string, @Body(tagBody) tagInput: TagRequest): Promise<Tag> {
    return this.tagsService.create(team.id, parseTagKind(kind), access, tagInput.name);
  }

  /** @throws  404 không ở nhóm, tag không có · 403 không có quyền · 422 tên sai */
  @Put(TAG_ENDPOINTS.teamTag)
  @RequireTeam()
  @ApiOkResponse({ schema: openApiSchemaOf(TagSchema) })
  renameTeam(@CurrentTeam() { team, access }: TeamContext, @Param('kind') kind: string, @Param('tagId') tagId: string, @Body(tagBody) tagInput: TagRequest): Promise<Tag> {
    return this.tagsService.rename(team.id, parseTagKind(kind), access, tagId, tagInput.name);
  }

  /** @throws  404 không ở nhóm, tag không có · 403 không có quyền */
  @Delete(TAG_ENDPOINTS.teamTag)
  @RequireTeam()
  @HttpCode(204)
  @ApiNoContentResponse()
  removeTeam(@CurrentTeam() { team, access }: TeamContext, @Param('kind') kind: string, @Param('tagId') tagId: string): Promise<void> {
    return this.tagsService.remove(team.id, parseTagKind(kind), access, tagId);
  }

  /** @throws  404 loại không có */
  @Get(TAG_ENDPOINTS.myTags)
  @ApiOkResponse({ schema: openApiSchemaOf(TagListResponseSchema) })
  listMine(@CurrentUser() user: User, @Param('kind') kind: string, @Query('items') items: string | undefined): Promise<TagListResponse> {
    return this.tagsService.listMine(parseTagKind(kind), user.id, parseTagItems(items));
  }

  /** @throws  422 tên sai */
  @Post(TAG_ENDPOINTS.myTags)
  @ApiCreatedResponse({ schema: openApiSchemaOf(TagSchema) })
  createMine(@CurrentUser() user: User, @Param('kind') kind: string, @Body(tagBody) tagInput: TagRequest): Promise<Tag> {
    return this.tagsService.create(personalTeamId(user.id), parseTagKind(kind), PERSONAL_ACCESS, tagInput.name);
  }

  /** @throws  404 tag không có (hoặc của người khác) · 422 tên sai */
  @Put(TAG_ENDPOINTS.myTag)
  @ApiOkResponse({ schema: openApiSchemaOf(TagSchema) })
  renameMine(@CurrentUser() user: User, @Param('kind') kind: string, @Param('tagId') tagId: string, @Body(tagBody) tagInput: TagRequest): Promise<Tag> {
    return this.tagsService.rename(personalTeamId(user.id), parseTagKind(kind), PERSONAL_ACCESS, tagId, tagInput.name);
  }

  /** @throws  404 tag không có (hoặc của người khác) */
  @Delete(TAG_ENDPOINTS.myTag)
  @HttpCode(204)
  @ApiNoContentResponse()
  removeMine(@CurrentUser() user: User, @Param('kind') kind: string, @Param('tagId') tagId: string): Promise<void> {
    return this.tagsService.remove(personalTeamId(user.id), parseTagKind(kind), PERSONAL_ACCESS, tagId);
  }

  /** @throws  404 không thấy việc · 422 tag không phải của mình, tên sai, quá nhiều tag */
  @Put(TASK_ENDPOINTS.taskMyTags)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskDetailSchema) })
  setMyTaskTags(@Param('taskId') taskId: string, @CurrentUser() user: User, @Body(setMyTagsBody) { tags }: SetMyTagsRequest): Promise<TaskDetail> {
    return this.tagsService.setMyTaskTags(parseTaskId(taskId), user.id, tags);
  }
}
