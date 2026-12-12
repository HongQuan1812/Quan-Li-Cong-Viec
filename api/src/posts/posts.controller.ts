/* Nhóm API Tin tức (docs 11): thẻ Tin tức của nhóm, Tin của tôi (tìm, lọc ở máy chủ, mới nhất ở trên), thả cảm xúc (lưu ngay),
   đăng / sửa tin (multipart: trường 'post' là JSON, các trường 'files' là tệp mới), xóa tin, gỡ tin khỏi nhóm nhận; tin chưa đọc (đánh dấu đã đọc, đếm);
   ghim tin (ghim vào nhóm, ghim riêng; lưu ngay), ngăn Tin đã ghim; lựa chọn của ô Gắn việc, nguồn. */
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  CreatePostRequestSchema,
  EditPostRequestSchema,
  POST_ENDPOINTS,
  POST_FILES_MAX,
  POST_FORM_PARTS,
  POST_LIST_QUERY_FIELDS,
  POST_MESSAGES,
  PostLinkOptionsResponseSchema,
  PostPageResponseSchema,
  PostPinRequestSchema,
  PostSchema,
  SOURCE_FILE_MAX_MB,
  PostReactionRequestSchema,
  PostReactionsSchema,
  PostReadRequestSchema,
  PostUnreadResponseSchema,
  type Post as PostView,
  type PostLinkOptionsResponse,
  type PostPinRequest,
  type PostPageResponse,
  type PostReactionRequest,
  type PostReactions,
  type PostReadRequest,
  type PostUnreadResponse,
} from '@qlcv/shared';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { readListQuery } from '../common/list-page';
import { readMultipartForm, type MulterFile } from '../common/multipart-form';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { User } from '../generated/prisma/client';
import { CurrentTeam, RequireTeam, type TeamContext } from '../teams/team-access.guard';
import { PostsService } from './posts.service';

/** Cột lọc của thẻ Tin tức: không có cột Nhóm. */
const TEAM_POST_FIELDS = POST_LIST_QUERY_FIELDS.filter((field) => field.key !== 'team');

/** Nhận tệp đính kèm tới hơn cỡ tối đa một chút (tệp quá cỡ báo bằng câu của shared, 422), quá số tệp thêm một để báo bằng câu của shared. */
const postFilesInterceptor = FilesInterceptor(POST_FORM_PARTS.files, POST_FILES_MAX + 1, { limits: { fileSize: (SOURCE_FILE_MAX_MB + 1) * 1048576 } });

@ApiTags('posts')
@Controller()
@RequireLogin()
export class PostsController {
  /** @param postsService  đọc, ghi tin, cảm xúc */
  constructor(private readonly postsService: PostsService) {}

  /**
   * Tin của tôi.
   * @returns  một trang tin
   * @throws   422 tham số trang sai
   */
  @Get(POST_ENDPOINTS.mine)
  @ApiOkResponse({ schema: openApiSchemaOf(PostPageResponseSchema) })
  listMine(@CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<PostPageResponse> {
    return this.postsService.listMine(user.id, readListQuery(queryParams, POST_LIST_QUERY_FIELDS));
  }

  /**
   * Thẻ Tin tức của nhóm (mọi thành viên, không cần quyền).
   * @returns  một trang tin
   * @throws   404 không ở nhóm, nhóm cá nhân · 422 tham số trang sai
   */
  @Get(POST_ENDPOINTS.team)
  @RequireTeam()
  @ApiOkResponse({ schema: openApiSchemaOf(PostPageResponseSchema) })
  listTeam(@CurrentUser() user: User, @CurrentTeam() { team }: TeamContext, @Query() queryParams: Record<string, string | undefined>): Promise<PostPageResponse> {
    return this.postsService.listTeam(team.id, user.id, readListQuery(queryParams, TEAM_POST_FIELDS));
  }

  /**
   * Ngăn Tin đã ghim của Tin của tôi: tin mình ghim riêng; tìm, lọc như Tin của tôi.
   * @returns  một trang tin, ghim sau ở trên
   */
  @Get(POST_ENDPOINTS.minePinned)
  @ApiOkResponse({ schema: openApiSchemaOf(PostPageResponseSchema) })
  listMinePinned(@CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<PostPageResponse> {
    return this.postsService.listMinePinned(user.id, readListQuery(queryParams, POST_LIST_QUERY_FIELDS));
  }

  /**
   * Ngăn Tin đã ghim của thẻ Tin tức: tin ghim vào nhóm (mọi thành viên, không cần quyền); tìm, lọc như thẻ Tin tức.
   * @returns  một trang tin, ghim sau ở trên
   * @throws   404 không ở nhóm, nhóm cá nhân
   */
  @Get(POST_ENDPOINTS.teamPinned)
  @RequireTeam()
  @ApiOkResponse({ schema: openApiSchemaOf(PostPageResponseSchema) })
  listTeamPinned(@CurrentUser() user: User, @CurrentTeam() { team }: TeamContext, @Query() queryParams: Record<string, string | undefined>): Promise<PostPageResponse> {
    return this.postsService.listTeamPinned(team.id, user.id, readListQuery(queryParams, TEAM_POST_FIELDS));
  }

  /**
   * Ghim / bỏ ghim: vào nhóm hoặc riêng.
   * @throws  404 không xem được tin, tin không hiện ở nhóm · 403 không có Quản lí tin ở nhóm · 422 body sai
   */
  @Put(POST_ENDPOINTS.pin)
  @HttpCode(204)
  @ApiNoContentResponse()
  async pin(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
    @Body(new ZodValidationPipe(PostPinRequestSchema, POST_MESSAGES[422])) pinInput: PostPinRequest,
  ): Promise<void> {
    await this.postsService.pin(postId, pinInput, user.id);
  }

  /**
   * Số tin chưa đọc theo nhóm và tổng.
   * @returns  PostUnreadResponse
   */
  @Get(POST_ENDPOINTS.unread)
  @ApiOkResponse({ schema: openApiSchemaOf(PostUnreadResponseSchema) })
  unread(@CurrentUser() user: User): Promise<PostUnreadResponse> {
    return this.postsService.unreadCounts(user.id);
  }

  /**
   * Lựa chọn của ô Gắn việc, nguồn: việc, nguồn mình xem được.
   * @returns  PostLinkOptionsResponse
   */
  @Get(POST_ENDPOINTS.linkOptions)
  @ApiOkResponse({ schema: openApiSchemaOf(PostLinkOptionsResponseSchema) })
  linkOptions(@CurrentUser() user: User): Promise<PostLinkOptionsResponse> {
    return this.postsService.linkOptions(user.id);
  }

  /**
   * Đánh dấu đã đọc các tin vừa hiện trên màn hình; tin không xem được thì bỏ qua.
   * @throws  422 body sai
   */
  @Post(POST_ENDPOINTS.read)
  @HttpCode(204)
  @ApiNoContentResponse()
  async read(@CurrentUser() user: User, @Body(new ZodValidationPipe(PostReadRequestSchema, POST_MESSAGES[422])) readInput: PostReadRequest): Promise<void> {
    await this.postsService.markRead(readInput.postIds, user.id);
  }

  /**
   * Thả, đổi, bỏ cảm xúc của mình.
   * @returns  cảm xúc của tin sau khi lưu
   * @throws   404 không có tin, không xem được · 422 body sai
   */
  @Put(POST_ENDPOINTS.reaction)
  @ApiOkResponse({ schema: openApiSchemaOf(PostReactionsSchema) })
  react(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
    @Body(new ZodValidationPipe(PostReactionRequestSchema, POST_MESSAGES[422])) reactionInput: PostReactionRequest,
  ): Promise<PostReactions> {
    return this.postsService.react(postId, reactionInput.kind, user.id);
  }
  /**
   * Đăng tin.
   * @returns  tin vừa đăng (201)
   * @throws   404 không ở nhóm · 403 không có Đăng tin ở nhóm · 422 phần chữ sai, không có nội dung lẫn tệp, tệp sai định dạng, quá cỡ, quá số tệp
   */
  @Post(POST_ENDPOINTS.create)
  @UseInterceptors(postFilesInterceptor)
  @ApiCreatedResponse({ schema: openApiSchemaOf(PostSchema) })
  create(@CurrentUser() user: User, @Body() body: Record<string, unknown> | undefined, @UploadedFiles() files: MulterFile[] | undefined): Promise<PostView> {
    const { input, uploads } = readMultipartForm(body?.[POST_FORM_PARTS.post], files, CreatePostRequestSchema, POST_MESSAGES[422]);
    return this.postsService.create(input, uploads, user.id);
  }

  /**
   * Sửa tin.
   * @returns  tin sau khi sửa
   * @throws   404 không xem được · 403 không phải người đăng, hết Đăng tin · 422 phần chữ sai, tệp sai, tệp giữ lại không thuộc tin
   */
  @Put(POST_ENDPOINTS.post)
  @UseInterceptors(postFilesInterceptor)
  @ApiOkResponse({ schema: openApiSchemaOf(PostSchema) })
  update(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
    @Body() body: Record<string, unknown> | undefined,
    @UploadedFiles() files: MulterFile[] | undefined,
  ): Promise<PostView> {
    const { input, uploads } = readMultipartForm(body?.[POST_FORM_PARTS.post], files, EditPostRequestSchema, POST_MESSAGES[422]);
    return this.postsService.update(postId, input, uploads, user.id);
  }

  /**
   * Xóa tin.
   * @throws  404 không xem được · 403 không phải người đăng còn Đăng tin, không có Quản lí tin
   */
  @Delete(POST_ENDPOINTS.post)
  @HttpCode(204)
  @ApiNoContentResponse()
  async remove(@CurrentUser() user: User, @Param('postId') postId: string): Promise<void> {
    await this.postsService.remove(postId, user.id);
  }

  /**
   * Gỡ tin khỏi nhóm nhận.
   * @throws  404 không xem được, tin không chia sẻ cho nhóm · 403 không có Quản lí tin ở nhóm nhận
   */
  @Delete(POST_ENDPOINTS.share)
  @HttpCode(204)
  @ApiNoContentResponse()
  async unshare(@CurrentUser() user: User, @Param('postId') postId: string, @Param('teamId') teamId: string): Promise<void> {
    await this.postsService.unshare(postId, teamId, user.id);
  }
}
