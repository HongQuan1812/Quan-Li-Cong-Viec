/* Tin tức (docs 11): thẻ Tin tức của nhóm, Tin của tôi, cảm xúc, đăng / sửa / xóa tin, gỡ tin khỏi nhóm nhận.
   Xem được tin khi ở nhóm sở hữu (tin Cá nhân: chính người đăng) hoặc một nhóm được chia sẻ; không cần quyền. Không xem được thì như không có (404).
   Sửa / xóa theo quyền ở nhóm sở hữu (Đăng tin, Quản lí tin); gỡ tin chia sẻ vào theo Quản lí tin ở nhóm nhận.
   Đăng tin thì báo Tin mới trong nhóm cho người thấy tin (PostNotices, docs 12). Tin chưa đọc: nhãn Mới, đánh dấu đã đọc, đếm (post-unread.ts).
   Ghim tin: ghim vào nhóm (Quản lí tin ở nhóm, tin hiện ở nhóm), ghim riêng (ai xem được tin); ngăn Tin đã ghim chỉ gồm tin còn xem được.
   Gắn việc, nguồn: mỗi người chỉ nhận việc, nguồn mình vốn xem được (post-links.ts). */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  POST_MESSAGES,
  POST_REACTIONS,
  TEAM_MESSAGES,
  canManageNews,
  canPostNews,
  hasNews,
  postFormErrors,
  reactionsByKind,
  type CreatePostRequest,
  type EditPostRequest,
  type ListQuery,
  type Post,
  type PostPageResponse,
  type PostLinkOptionsResponse,
  type PostPinRequest,
  type PostReactionKind,
  type PostReactions,
  type PostUnreadResponse,
  type TeamAccess,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { findListPage, sortByIds } from '../common/list-page';
import { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import { DriveFilesService } from '../drive/drive-files.service';
import { PostNotices } from '../notify/post-notices';
import { FilesService, newFileChoice, type NewFile, type UploadedFile } from '../files/files.service';
import type { Prisma } from '../generated/prisma/client';
import { accessByTeamOf, type Viewer } from '../sources/source-access';
import { TEAM_SELECT, teamOf, visibleSharedTeams } from '../sources/source-teams';
import { personalTeamId } from '../teams/personal-team';
import { POST_LINKS_INCLUDE, checkPostLinks, linkedTaskIds, postLinkData, postLinkOptions, postLinksOf, visibleTaskIds } from './post-links';
import { postListSource } from './post-list-source';
import { countUnreadPosts, unreadPostIds } from './post-unread';

/** Người đọc kèm (người đăng, người thả cảm xúc). */
const PERSON_SELECT = { select: { id: true, name: true } } as const;

/** Cảm xúc đọc kèm tin, theo lúc thả. */
const REACTIONS_INCLUDE = { orderBy: [{ at: 'asc' }, { userId: 'asc' }], include: { user: PERSON_SELECT } } satisfies Prisma.Post$reactionsArgs;

/** Các bảng đọc kèm tin: nhóm sở hữu, nhóm được chia sẻ, người đăng, tệp (theo thứ tự), việc, nguồn đã gắn, cảm xúc, người đã xem (theo lúc xem), ghim vào nhóm, ghim riêng. */
const POST_INCLUDE = {
  ...POST_LINKS_INCLUDE,
  team: { select: TEAM_SELECT },
  shares: { select: { team: { select: TEAM_SELECT } } },
  by: PERSON_SELECT,
  files: { orderBy: { position: 'asc' }, include: { file: true } },
  reactions: REACTIONS_INCLUDE,
  reads: { orderBy: [{ at: 'asc' }, { userId: 'asc' }], include: { user: PERSON_SELECT } },
  teamPins: { select: { teamId: true } },
  userPins: { select: { userId: true } },
} satisfies Prisma.PostInclude;

type PostRow = Prisma.PostGetPayload<{ include: typeof POST_INCLUDE }>;

/**
 * Cảm xúc của một tin theo PostReactionsSchema.
 * @param reactions  dòng cảm xúc kèm người thả, theo lúc thả
 * @param viewerId   người xem
 * @returns          người đã thả theo cảm xúc, cảm xúc của mình
 */
function reactionsOf(reactions: readonly { kind: PostReactionKind; user: { id: string; name: string } }[], viewerId: string): PostReactions {
  return {
    reactions: reactionsByKind((kind) => reactions.filter((reaction) => reaction.kind === kind).map((reaction) => reaction.user)),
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

/**
 * Danh sách chia sẻ sau khi lưu: các nhóm tích mà mình có Đăng tin (trừ nhóm sở hữu, nhóm cá nhân), giữ các nhóm đã chia sẻ mà mình không còn Đăng tin
 * (không hiện trong ô nên không bỏ được).
 * @param ownerTeamId   nhóm sở hữu
 * @param chosen        các nhóm tích
 * @param current       các nhóm đang được chia sẻ
 * @param accessByTeam  quyền của mình theo nhóm
 * @returns             id các nhóm được chia sẻ
 */
function nextShares(ownerTeamId: string, chosen: readonly string[], current: readonly string[], accessByTeam: ReadonlyMap<string, TeamAccess>): string[] {
  const canShareTo = (teamId: string) => {
    const access = accessByTeam.get(teamId);
    return teamId !== ownerTeamId && !!access && hasNews(access) && canPostNews(access);
  };
  return [...new Set([...chosen.filter(canShareTo), ...current.filter((teamId) => teamId !== ownerTeamId && !canShareTo(teamId))])];
}

/**
 * Kiểm nội dung, tệp như hộp Đăng tin.
 * @param text      nội dung
 * @param kept      số tệp giữ lại
 * @param newFiles  tệp mới
 * @throws          ApiException 422 không có nội dung lẫn tệp, tệp sai định dạng, quá cỡ, quá số tệp
 */
function checkPostForm(text: string, kept: number, newFiles: readonly NewFile[]): void {
  const error = Object.values(postFormErrors(text, { kept, added: newFiles.map(newFileChoice) }))[0];
  if (error) throw new ApiException(422, error);
}

@Injectable()
export class PostsService {
  /**
   * @param prisma        đọc, ghi tin
   * @param filesService  tệp đính kèm theo SourceFileSchema, kiểm Mất tệp
   * @param driveFiles    kiểm tệp chọn trên Drive bằng token của người gửi
   * @param postNotices   báo tin mới cho người thấy tin
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly filesService: FilesService,
    private readonly driveFiles: DriveFilesService,
    private readonly postNotices: PostNotices,
  ) {}

  /**
   * Tệp mới của tin: tệp tải lên, rồi tệp chọn trên Drive (kiểm bằng token của người gửi: chỉ tài khoản Drive của chính mình; tên, cỡ lấy từ Google).
   * Kiểm trước nội dung và tệp tải lên (số tệp tính cả tệp Drive) để không gọi Google khi form sai.
   * @param postInput  các ô (text, driveFiles)
   * @param kept       số tệp giữ lại
   * @param uploads    tệp tải lên
   * @param userId     người gửi
   * @returns          tệp mới theo thứ tự lưu
   * @throws           ApiException 422 ô sai, tệp Drive không đọc được
   */
  private async newFilesOf(postInput: CreatePostRequest | EditPostRequest, kept: number, uploads: readonly UploadedFile[], userId: string): Promise<NewFile[]> {
    const uploaded: NewFile[] = uploads.map((upload) => ({ upload }));
    checkPostForm(postInput.text, kept + postInput.driveFiles.length, uploaded);
    const chosen: NewFile[] = [];
    for (const choice of postInput.driveFiles) chosen.push({ drive: await this.driveFiles.choose(userId, choice) });
    const newFiles = [...uploaded, ...chosen];
    checkPostForm(postInput.text, kept, newFiles);
    return newFiles;
  }

  /**
   * Tin theo PostSchema.
   * @param row         dòng tin mình xem được
   * @param viewer      người xem
   * @param viewTeamId  thẻ Tin tức của nhóm đang xem (Gỡ khỏi nhóm này); Tin của tôi: null
   * @param seenTasks   id các việc mình thấy được (visibleTaskIds): việc gắn vào tin chỉ trả những việc này; chỉ cần quyền sửa, xóa: bỏ trống
   * @param unread      tin chưa đọc với mình (unreadPostIds); sau khi đăng / sửa: false
   * @returns           tin
   */
  private toPost(row: PostRow, viewer: Viewer, viewTeamId: string | null, seenTasks: ReadonlySet<number> = new Set(), unread = false): Post {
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
      ...postLinksOf(row, viewer, seenTasks),
      ...reactionsOf(row.reactions, viewer.userId),
      canEdit,
      canDelete: canEdit || (!!ownerAccess && canManageNews(ownerAccess)),
      canUnshare: row.teamId !== viewTeamId && row.shares.some((share) => share.team.id === viewTeamId) && !!viewAccess && canManageNews(viewAccess),
      unread,
      viewed: row.byId === viewer.userId || row.reads.some((read) => read.userId === viewer.userId),
      readers: row.reads.map((read) => read.user),
      pinnedTeam: viewTeamId !== null && row.teamPins.some((pin) => pin.teamId === viewTeamId),
      pinnedMine: row.userPins.some((pin) => pin.userId === viewer.userId),
      canPinTeam: !!viewAccess && canManageNews(viewAccess),
    };
  }

  /**
   * Một trang tin, mới nhất ở trên.
   * @param teamIds     các nhóm của bảng tin (tin của các nhóm và tin chia sẻ cho các nhóm)
   * @param viewTeamId  thẻ Tin tức của nhóm đang xem; Tin của tôi: null
   * @param listQuery   trang, tìm, lọc
   * @param viewer      người xem
   * @param pinned      ngăn Tin đã ghim: chỉ tin đã ghim (vào nhóm đang xem, hoặc ghim riêng ở Tin của tôi), ghim sau ở trên
   * @returns           theo PostPageResponseSchema
   */
  private async page(teamIds: string[], viewTeamId: string | null, listQuery: ListQuery, viewer: Viewer, pinned = false): Promise<PostPageResponse> {
    await this.filesService.checkMissing(await this.prisma.fileObject.findMany({ where: { postFile: { post: postsOfTeams(teamIds) } } }));
    const { ids, ...pageMeta } = await findListPage<string>(this.prisma, postListSource(teamIds, viewTeamId, viewer.userId, pinned), listQuery);
    const rows = await this.prisma.post.findMany({ where: { id: { in: ids } }, include: POST_INCLUDE });
    const unreadIds = await unreadPostIds(this.prisma, ids, teamIds, viewer.userId);
    const seenTasks = await visibleTaskIds(this.prisma, linkedTaskIds(rows), viewer);
    return { posts: sortByIds(ids, rows, (row) => row.id).map((row) => this.toPost(row, viewer, viewTeamId, seenTasks, unreadIds.has(row.id))), ...pageMeta };
  }

  /**
   * Ngăn Tin đã ghim của thẻ Tin tức (là thành viên, không phải nhóm cá nhân: TeamAccessGuard đã kiểm): tin ghim vào nhóm còn hiện ở nhóm, ghim sau ở trên.
   * @param teamId     nhóm
   * @param userId     người xem
   * @param listQuery  trang, tìm, lọc
   * @returns          một trang tin
   */
  async listTeamPinned(teamId: string, userId: string, listQuery: ListQuery): Promise<PostPageResponse> {
    return this.page([teamId], teamId, listQuery, await this.viewerOf(userId), true);
  }

  /**
   * Ngăn Tin đã ghim của Tin của tôi: tin mình ghim riêng mà còn xem được, ghim sau ở trên.
   * @param userId     người xem
   * @param listQuery  trang, tìm, lọc
   * @returns          một trang tin
   */
  async listMinePinned(userId: string, listQuery: ListQuery): Promise<PostPageResponse> {
    const viewer = await this.viewerOf(userId);
    return this.page([...viewer.accessByTeam.keys()], null, listQuery, viewer, true);
  }

  /**
   * Ghim / bỏ ghim (lưu ngay): ghim vào nhóm (tin hiện ở nhóm đó, mình có Quản lí tin ở nhóm) hoặc ghim riêng (xem được tin là được).
   * @param postId    id tin
   * @param pinInput  nhóm (null: ghim riêng), ghim hay bỏ ghim
   * @param userId    người ghim
   * @throws          ApiException 404 không xem được tin, tin không hiện ở nhóm · 403 không có Quản lí tin ở nhóm
   */
  async pin(postId: string, pinInput: PostPinRequest, userId: string): Promise<void> {
    const viewer = await this.viewerOf(userId);
    const row = await this.findVisible(postId, viewer);
    const at = new Date();

    // Ghim riêng
    const teamId = pinInput.teamId;
    if (teamId === null) {
      if (pinInput.pinned) await this.prisma.postUserPin.upsert({ where: { postId_userId: { postId, userId } }, create: { postId, userId, at }, update: {} });
      else await this.prisma.postUserPin.deleteMany({ where: { postId, userId } });
      return;
    }

    // Ghim vào nhóm: tin phải hiện ở nhóm (nhóm sở hữu hoặc được chia sẻ), nhóm có thẻ Tin tức, mình có Quản lí tin
    const access = viewer.accessByTeam.get(teamId);
    const inTeam = row.teamId === teamId || row.shares.some((share) => share.team.id === teamId);
    if (!access || !hasNews(access) || !inTeam) throw new ApiException(404, POST_MESSAGES.notInTeam);
    if (!canManageNews(access)) throw new ApiException(403, POST_MESSAGES[403]);
    if (pinInput.pinned) await this.prisma.postTeamPin.upsert({ where: { postId_teamId: { postId, teamId } }, create: { postId, teamId, byId: userId, at }, update: {} });
    else await this.prisma.postTeamPin.deleteMany({ where: { postId, teamId } });
  }

  /**
   * Thẻ Tin tức của một nhóm (là thành viên, không phải nhóm cá nhân: TeamAccessGuard đã kiểm): tin của nhóm và tin nhóm khác / cá nhân chia sẻ cho.
   * @param teamId     nhóm
   * @param userId     người xem
   * @param listQuery  trang, tìm, lọc
   * @returns          một trang tin
   */
  async listTeam(teamId: string, userId: string, listQuery: ListQuery): Promise<PostPageResponse> {
    return this.page([teamId], teamId, listQuery, await this.viewerOf(userId));
  }

  /**
   * Tin của tôi: tin của mọi nhóm mình ở (cả tin chia sẻ cho các nhóm đó) và tin Cá nhân của mình (nhóm cá nhân).
   * @param userId     người xem
   * @param listQuery  trang, tìm, lọc
   * @returns          một trang tin
   */
  async listMine(userId: string, listQuery: ListQuery): Promise<PostPageResponse> {
    const viewer = await this.viewerOf(userId);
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

    // Đổi cảm xúc thì ghi lại lúc thả (tên người thả xếp theo lúc thả); thả cảm xúc là đã xem, kể cả người đăng
    if (kind && POST_REACTIONS.includes(kind)) {
      await this.prisma.postReaction.upsert({
        where: { postId_userId: { postId, userId } },
        create: { postId, userId, kind },
        update: { kind, at: new Date() },
      });
      await this.prisma.postRead.createMany({ data: [{ postId, userId, at: new Date() }], skipDuplicates: true });
    } else {
      await this.prisma.postReaction.deleteMany({ where: { postId, userId } });
    }
    return reactionsOf(await this.prisma.postReaction.findMany({ where: { postId }, ...REACTIONS_INCLUDE }), userId);
  }

  /**
   * Đánh dấu đã đọc các tin vừa hiện trên màn hình (lưu ngay), cũng là ghi lượt xem; tin không xem được, tin của mình, đã đọc thì bỏ qua.
   * @param postIds  các tin
   * @param userId   người đọc
   */
  async markRead(postIds: readonly string[], userId: string): Promise<void> {
    const teamIds = [...(await accessByTeamOf(this.prisma, userId)).keys()];
    const visible = await this.prisma.post.findMany({ where: { id: { in: [...new Set(postIds)] }, AND: [postsOfTeams(teamIds), { OR: [{ byId: null }, { byId: { not: userId } }] }] }, select: { id: true } });
    const at = new Date();
    await this.prisma.postRead.createMany({ data: visible.map((post) => ({ postId: post.id, userId, at })), skipDuplicates: true });
  }

  /**
   * Số tin chưa đọc theo nhóm (thẻ Tin tức) và tổng (Tin của tôi).
   * @param userId  người xem
   * @returns       theo PostUnreadResponseSchema
   */
  unreadCounts(userId: string): Promise<PostUnreadResponse> {
    return countUnreadPosts(this.prisma, userId);
  }
  /**
   * Người xem kèm quyền ở mọi nhóm mình ở.
   * @param userId  người xem
   * @returns       Viewer
   */
  private async viewerOf(userId: string): Promise<Viewer> {
    return { userId, accessByTeam: await accessByTeamOf(this.prisma, userId) };
  }

  /**
   * Đọc một tin mình xem được.
   * @param postId  id tin
   * @param viewer  người xem
   * @returns       dòng tin
   * @throws        ApiException 404 không có tin, hoặc không xem được
   */
  private async findVisible(postId: string, viewer: Viewer): Promise<PostRow> {
    const row = await this.prisma.post.findFirst({ where: { id: postId, ...postsOfTeams([...viewer.accessByTeam.keys()]) }, include: POST_INCLUDE });
    if (!row) throw new ApiException(404, POST_MESSAGES[404]);
    return row;
  }

  /**
   * Một tin theo PostSchema (như ở Tin của tôi), sau khi đăng / sửa.
   * @param postId  id tin
   * @param viewer  người xem
   * @returns       tin
   */
  private async getOne(postId: string, viewer: Viewer): Promise<Post> {
    const row = await this.findVisible(postId, viewer);
    return this.toPost(row, viewer, null, await visibleTaskIds(this.prisma, linkedTaskIds([row]), viewer));
  }

  /**
   * Lựa chọn của ô Gắn việc, nguồn ở hộp Đăng tin / Sửa tin.
   * @param userId  người đăng
   * @returns       việc, nguồn mình xem được
   */
  async linkOptions(userId: string): Promise<PostLinkOptionsResponse> {
    return postLinkOptions(this.prisma, await this.viewerOf(userId));
  }

  /**
   * Đăng tin vào nhóm ở Thuộc nhóm (null: Cá nhân), chia sẻ cho các nhóm tích; tệp theo thứ tự chọn.
   * @param postInput  các ô
   * @param uploads    tệp đính kèm tải lên (tệp Drive ở postInput.driveFiles)
   * @param userId     người đăng
   * @returns          tin vừa đăng
   * @throws           ApiException 404 không ở nhóm · 403 không có Đăng tin ở nhóm · 422 không có nội dung lẫn tệp, tệp sai, việc / nguồn không xem được
   */
  async create(postInput: CreatePostRequest, uploads: readonly UploadedFile[], userId: string): Promise<Post> {
    const viewer = await this.viewerOf(userId);
    const teamId = postInput.teamId ?? personalTeamId(userId);
    const access = viewer.accessByTeam.get(teamId);
    if (!access) throw new ApiException(404, TEAM_MESSAGES[404]);
    if (!canPostNews(access)) throw new ApiException(403, POST_MESSAGES[403]);
    const sharedTeamIds = nextShares(teamId, postInput.sharedTeamIds, [], viewer.accessByTeam);
    const links = postLinkData(await checkPostLinks(this.prisma, viewer, postInput));
    const newFiles = await this.newFilesOf(postInput, 0, uploads, userId);

    const postId = await this.filesService.withNewFiles(newFiles, async (transaction, files) => {
      const created = await transaction.post.create({
        data: {
          id: randomUUID(),
          teamId,
          byId: userId,
          at: new Date(),
          text: postInput.text.trim(),
          files: { create: files.map((file, position) => ({ fileId: file.id, position })) },
          shares: { create: sharedTeamIds.map((sharedTeamId) => ({ teamId: sharedTeamId })) },
          tasks: { create: links.tasks },
          sources: { create: links.sources },
          groups: { create: links.groups },
        },
      });
      return created.id;
    });
    this.postNotices.posted(postId, userId);
    return this.getOne(postId, viewer);
  }

  /**
   * Sửa tin: nội dung, Chia sẻ cho, việc, nguồn đã gắn, tệp (bỏ thì xóa tệp, tệp mới thêm vào cuối); ghi lúc sửa. Không đổi nhóm sở hữu.
   * @param postId     id tin
   * @param postInput  các ô
   * @param uploads    tệp mới tải lên (tệp Drive mới ở postInput.driveFiles)
   * @param userId     người sửa
   * @returns          tin sau khi sửa
   * @throws           ApiException 404 không xem được · 403 không phải người đăng, hết Đăng tin · 422 ô sai, tệp giữ lại không thuộc tin, việc / nguồn / tổ hợp mới không xem được
   */
  async update(postId: string, postInput: EditPostRequest, uploads: readonly UploadedFile[], userId: string): Promise<Post> {
    const viewer = await this.viewerOf(userId);
    const row = await this.findVisible(postId, viewer);
    if (!this.toPost(row, viewer, null).canEdit) throw new ApiException(403, POST_MESSAGES[403]);
    const keepFileIds = [...new Set(postInput.keepFileIds)];
    if (keepFileIds.some((fileId) => !row.files.some((postFile) => postFile.fileId === fileId))) throw new ApiException(422, POST_MESSAGES.fileNotInPost);
    const links = postLinkData(await checkPostLinks(this.prisma, viewer, postInput, row));
    const newFiles = await this.newFilesOf(postInput, keepFileIds.length, uploads, userId);
    const sharedTeamIds = nextShares(row.teamId, postInput.sharedTeamIds, row.shares.map((share) => share.team.id), viewer.accessByTeam);
    const removedFiles = row.files.filter(({ fileId }) => !keepFileIds.includes(fileId)).map(({ file }) => file);

    await this.filesService.withNewFiles(newFiles, async (transaction, files) => {
      await transaction.post.update({ where: { id: postId }, data: { text: postInput.text.trim(), editedAt: new Date() } });

      // Chia sẻ: ghi lại cả danh sách; nhóm thôi được chia sẻ thì bỏ ghim của nhóm đó
      await transaction.postShare.deleteMany({ where: { postId } });
      await transaction.postShare.createMany({ data: sharedTeamIds.map((teamId) => ({ postId, teamId })) });
      await transaction.postTeamPin.deleteMany({ where: { postId, teamId: { notIn: [row.teamId, ...sharedTeamIds] } } });

      // Việc, nguồn, tổ hợp: ghi lại cả danh sách theo thứ tự
      await transaction.postTask.deleteMany({ where: { postId } });
      await transaction.postTask.createMany({ data: links.tasks.map((link) => ({ postId, ...link })) });
      await transaction.postSource.deleteMany({ where: { postId } });
      await transaction.postSource.createMany({ data: links.sources.map((link) => ({ postId, ...link })) });
      await transaction.postSourceGroup.deleteMany({ where: { postId } });
      await transaction.postSourceGroup.createMany({ data: links.groups.map((link) => ({ postId, ...link })) });

      // Tệp: xóa tệp bỏ khỏi danh sách, xếp lại tệp giữ lại, thêm tệp mới vào cuối
      await transaction.fileObject.deleteMany({ where: { id: { in: removedFiles.map((file) => file.id) } } });
      for (const [position, fileId] of keepFileIds.entries()) await transaction.postFile.update({ where: { fileId }, data: { position } });
      await transaction.postFile.createMany({ data: files.map((file, index) => ({ fileId: file.id, postId, position: keepFileIds.length + index })) });
    });
    await Promise.all(removedFiles.map((file) => this.filesService.removeStored(file)));
    return this.getOne(postId, viewer);
  }

  /**
   * Xóa tin (cả tệp, cảm xúc, chia sẻ).
   * @param postId  id tin
   * @param userId  người xóa
   * @throws        ApiException 404 không xem được · 403 không phải người đăng còn Đăng tin, không có Quản lí tin ở nhóm sở hữu
   */
  async remove(postId: string, userId: string): Promise<void> {
    const viewer = await this.viewerOf(userId);
    const row = await this.findVisible(postId, viewer);
    if (!this.toPost(row, viewer, null).canDelete) throw new ApiException(403, POST_MESSAGES[403]);
    await this.prisma.post.delete({ where: { id: postId } });
    await this.filesService.removeUnused();
  }

  /**
   * Gỡ khỏi nhóm này: bỏ nhóm nhận khỏi danh sách chia sẻ và ghim của nhóm đó; tin vẫn còn ở nhóm sở hữu và các nhóm khác.
   * @param postId  id tin
   * @param teamId  nhóm nhận
   * @param userId  người gỡ
   * @throws        ApiException 404 không xem được, tin không chia sẻ cho nhóm này · 403 không có Quản lí tin ở nhóm nhận
   */
  async unshare(postId: string, teamId: string, userId: string): Promise<void> {
    const viewer = await this.viewerOf(userId);
    const row = await this.findVisible(postId, viewer);
    const access = viewer.accessByTeam.get(teamId);
    if (!access || !row.shares.some((share) => share.team.id === teamId)) throw new ApiException(404, POST_MESSAGES[404]);
    if (!this.toPost(row, viewer, teamId).canUnshare) throw new ApiException(403, POST_MESSAGES[403]);
    await this.prisma.$transaction([
      this.prisma.postShare.delete({ where: { postId_teamId: { postId, teamId } } }),
      this.prisma.postTeamPin.deleteMany({ where: { postId, teamId } }),
    ]);
  }
}
