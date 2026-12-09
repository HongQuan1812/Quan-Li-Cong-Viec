/* Tin tức (docs 11): thẻ Tin tức của nhóm, Tin của tôi, cảm xúc.
   Xem được tin khi ở nhóm sở hữu (tin Cá nhân: chính người đăng) hoặc một nhóm được chia sẻ; không cần quyền. Không xem được thì như không có (404).
   Sửa / xóa theo quyền ở nhóm sở hữu (Đăng tin, Quản lí tin); gỡ tin chia sẻ vào theo Quản lí tin ở nhóm nhận. */
import { Injectable } from '@nestjs/common';
import {
  POST_MESSAGES,
  POST_REACTIONS,
  canManageNews,
  canPostNews,
  type ListQuery,
  type Post,
  type PostPageResponse,
  type PostReactionKind,
  type PostReactions,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { findListPage, sortByIds } from '../common/list-page';
import { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import { FilesService } from '../files/files.service';
import type { Prisma } from '../generated/prisma/client';
import { accessByTeamOf, type Viewer } from '../sources/source-access';
import { TEAM_SELECT, teamOf, visibleSharedTeams } from '../sources/source-teams';
import { postListSource } from './post-list-source';

/** Người đọc kèm (người đăng, người thả cảm xúc). */
const PERSON_SELECT = { select: { id: true, name: true } } as const;

/** Cảm xúc đọc kèm tin, theo lúc thả. */
const REACTIONS_INCLUDE = { orderBy: [{ at: 'asc' }, { userId: 'asc' }], include: { user: PERSON_SELECT } } satisfies Prisma.Post$reactionsArgs;

/** Các bảng đọc kèm tin: nhóm sở hữu, nhóm được chia sẻ, người đăng, tệp (theo thứ tự), cảm xúc. */
const POST_INCLUDE = {
  team: { select: TEAM_SELECT },
  shares: { select: { team: { select: TEAM_SELECT } } },
  by: PERSON_SELECT,
  files: { orderBy: { position: 'asc' }, include: { file: true } },
  reactions: REACTIONS_INCLUDE,
} satisfies Prisma.PostInclude;

type PostRow = Prisma.PostGetPayload<{ include: typeof POST_INCLUDE }>;

/**
 * Cảm xúc của một tin theo PostReactionsSchema.
 * @param reactions  dòng cảm xúc kèm người thả, theo lúc thả
 * @param viewerId   người xem
 * @returns          người đã thả theo cảm xúc, cảm xúc của mình
 */
function reactionsOf(reactions: readonly { kind: PostReactionKind; user: { id: string; name: string } }[], viewerId: string): PostReactions {
  const people = (kind: PostReactionKind) => reactions.filter((reaction) => reaction.kind === kind).map((reaction) => reaction.user);
  return {
    reactions: { like: people('like'), love: people('love'), haha: people('haha') },
    myReaction: reactions.find((reaction) => reaction.user.id === viewerId)?.kind ?? null,
  };
}

/**
 * Điều kiện Prisma: tin của các nhóm, hoặc chia sẻ cho một trong các nhóm đó.
 * @param teamIds  các nhóm
 * @returns        điều kiện where của Post
 */
const postsOfTeams = (teamIds: readonly string[]): Prisma.PostWhereInput => ({
  OR: [{ teamId: { in: [...teamIds] } }, { shares: { some: { teamId: { in: [...teamIds] } } } }],
});

@Injectable()
export class PostsService {
  /**
   * @param prisma        đọc, ghi tin
   * @param filesService  tệp đính kèm theo SourceFileSchema, kiểm Mất tệp
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly filesService: FilesService,
  ) {}

  /**
   * Tin theo PostSchema.
   * @param row         dòng tin mình xem được
   * @param viewer      người xem
   * @param viewTeamId  thẻ Tin tức của nhóm đang xem (Gỡ khỏi nhóm này); Tin của tôi: null
   * @returns           tin
   */
  private toPost(row: PostRow, viewer: Viewer, viewTeamId: string | null): Post {
    const ownerAccess = viewer.accessByTeam.get(row.teamId);
    const viewAccess = viewTeamId === null ? undefined : viewer.accessByTeam.get(viewTeamId);
    const canEdit = row.byId === viewer.userId && !!ownerAccess && canPostNews(ownerAccess);
    return {
      id: row.id,
      team: teamOf(row.team, viewer),
      shared: visibleSharedTeams(row.shares, viewer),
      by: row.by,
      at: toVietnamTime(row.at),
      editedAt: row.editedAt ? toVietnamTime(row.editedAt) : null,
      text: row.text,
      files: row.files.map(({ file }) => this.filesService.sourceFileOf(file)),
      ...reactionsOf(row.reactions, viewer.userId),
      canEdit,
      canDelete: canEdit || (!!ownerAccess && canManageNews(ownerAccess)),
      canUnshare: row.teamId !== viewTeamId && row.shares.some((share) => share.team.id === viewTeamId) && !!viewAccess && canManageNews(viewAccess),
    };
  }

  /**
   * Một trang tin, mới nhất ở trên.
   * @param teamIds     các nhóm của bảng tin (tin của các nhóm và tin chia sẻ cho các nhóm)
   * @param viewTeamId  thẻ Tin tức của nhóm đang xem; Tin của tôi: null
   * @param listQuery   trang, tìm, lọc
   * @param viewer      người xem
   * @returns           theo PostPageResponseSchema
   */
  private async page(teamIds: string[], viewTeamId: string | null, listQuery: ListQuery, viewer: Viewer): Promise<PostPageResponse> {
    await this.filesService.checkMissing(await this.prisma.fileObject.findMany({ where: { postFile: { post: postsOfTeams(teamIds) } } }));
    const { ids, ...pageMeta } = await findListPage<string>(this.prisma, postListSource(teamIds, viewTeamId, viewer.userId), listQuery);
    const rows = await this.prisma.post.findMany({ where: { id: { in: ids } }, include: POST_INCLUDE });
    return { posts: sortByIds(ids, rows, (row) => row.id).map((row) => this.toPost(row, viewer, viewTeamId)), ...pageMeta };
  }

  /**
   * Thẻ Tin tức của một nhóm (là thành viên, không phải nhóm cá nhân: TeamAccessGuard đã kiểm): tin của nhóm và tin nhóm khác / cá nhân chia sẻ cho.
   * @param teamId     nhóm
   * @param userId     người xem
   * @param listQuery  trang, tìm, lọc
   * @returns          một trang tin
   */
  async listTeam(teamId: string, userId: string, listQuery: ListQuery): Promise<PostPageResponse> {
    return this.page([teamId], teamId, listQuery, { userId, accessByTeam: await accessByTeamOf(this.prisma, userId) });
  }

  /**
   * Tin của tôi: tin của mọi nhóm mình ở (cả tin chia sẻ cho các nhóm đó) và tin Cá nhân của mình (nhóm cá nhân).
   * @param userId     người xem
   * @param listQuery  trang, tìm, lọc
   * @returns          một trang tin
   */
  async listMine(userId: string, listQuery: ListQuery): Promise<PostPageResponse> {
    const viewer = { userId, accessByTeam: await accessByTeamOf(this.prisma, userId) };
    return this.page([...viewer.accessByTeam.keys()], null, listQuery, viewer);
  }

  /**
   * Thả, đổi, bỏ cảm xúc của mình ở một tin (lưu ngay).
   * @param postId  id tin
   * @param kind    cảm xúc mới; null là bỏ
   * @param userId  người thả
   * @returns       cảm xúc của tin sau khi lưu
   * @throws        ApiException 404 không có tin, hoặc không xem được
   */
  async react(postId: string, kind: PostReactionKind | null, userId: string): Promise<PostReactions> {
    const teamIds = [...(await accessByTeamOf(this.prisma, userId)).keys()];
    const post = await this.prisma.post.findFirst({ where: { id: postId, ...postsOfTeams(teamIds) }, select: { id: true } });
    if (!post) throw new ApiException(404, POST_MESSAGES[404]);

    // Đổi cảm xúc thì ghi lại lúc thả (tên người thả xếp theo lúc thả)
    if (kind && POST_REACTIONS.includes(kind)) {
      await this.prisma.postReaction.upsert({
        where: { postId_userId: { postId, userId } },
        create: { postId, userId, kind },
        update: { kind, at: new Date() },
      });
    } else {
      await this.prisma.postReaction.deleteMany({ where: { postId, userId } });
    }
    return reactionsOf(await this.prisma.postReaction.findMany({ where: { postId }, ...REACTIONS_INCLUDE }), userId);
  }
}
