/* Nhóm API Tin tức (docs 11): thẻ Tin tức của nhóm, Tin của tôi (tìm, lọc ở máy chủ, mới nhất ở trên), thả cảm xúc (lưu ngay). */
import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  POST_ENDPOINTS,
  POST_LIST_QUERY_FIELDS,
  POST_MESSAGES,
  PostPageResponseSchema,
  PostReactionRequestSchema,
  PostReactionsSchema,
  type PostPageResponse,
  type PostReactionRequest,
  type PostReactions,
} from '@qlcv/shared';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { readListQuery } from '../common/list-page';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { User } from '../generated/prisma/client';
import { CurrentTeam, RequireTeam, type TeamContext } from '../teams/team-access.guard';
import { PostsService } from './posts.service';

/** Cột lọc của thẻ Tin tức: không có cột Nhóm. */
const TEAM_POST_FIELDS = POST_LIST_QUERY_FIELDS.filter((field) => field.key !== 'team');

@ApiTags('posts')
@Controller()
@RequireLogin()
export class PostsController {
  /** @param postsService  đọc tin, ghi cảm xúc */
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
}
