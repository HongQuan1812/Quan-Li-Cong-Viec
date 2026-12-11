/* Tag (docs 04, mục Tag công việc · docs 06, mục Tag nguồn): khung Tag công việc, Tag nguồn (danh sách kèm số mục mình thấy được có từng tag), tạo, đổi tên, xóa;
   đặt tag cá nhân cho một việc ở trang việc. Tag cá nhân là tag của nhóm cá nhân; mục cá nhân dùng tag cá nhân làm tag của mục.
   Quyền sửa tag của nhóm theo loại (việc: Thêm việc; nguồn: Thêm, sửa nguồn); tag cá nhân luôn sửa được. Tag nguồn của nhóm chỉ đọc được khi vào được Kho nguồn. */
import { Injectable } from '@nestjs/common';
import {
  TAG_MESSAGES,
  canEditSources,
  canEditTaskTags,
  canSources,
  type SourceTagItems,
  type Tag,
  type TagInput,
  type TagKind,
  type TagListResponse,
  type TaskDetail,
  type TeamAccess,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { SourceGroupsService } from '../source-groups/source-groups.service';
import { SourcesService } from '../sources/sources.service';
import { TasksService } from '../tasks/tasks.service';
import { personalTeamId } from '../teams/personal-team';
import { createTag, findTags, removeTag, renameTag, resolveTagInputs } from './tag-lists';

/** Ai sửa được tag của nhóm, theo loại. */
const CAN_EDIT_TAGS: Record<TagKind, (access: TeamAccess) => boolean> = { task: canEditTaskTags, source: canEditSources };

/**
 * Người đang xem sửa được danh sách tag của nhóm không.
 * @param kind    loại tag
 * @param access  quyền ở nhóm
 * @returns       true là được
 */
export const canEditTags = (kind: TagKind, access: TeamAccess) => CAN_EDIT_TAGS[kind](access);

@Injectable()
export class TagsService {
  /**
   * @param prisma               đọc, ghi tag
   * @param tasksService         đếm việc mình thấy được theo tag, đọc việc mình thấy được
   * @param sourcesService       đếm nguồn theo tag
   * @param sourceGroupsService  đếm tổ hợp theo tag
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasksService: TasksService,
    private readonly sourcesService: SourcesService,
    private readonly sourceGroupsService: SourceGroupsService,
  ) {}

  /**
   * Tag của một nhóm kèm số mục mình thấy được có từng tag (khung Tag công việc ở thẻ Phân công, Tag nguồn ở Kho nguồn).
   * @param teamId  id nhóm (TeamAccessGuard đã kiểm mình ở nhóm)
   * @param kind    loại tag
   * @param access  quyền của mình ở nhóm
   * @param userId  id người đang xem
   * @param items   loại source: đếm nguồn hay tổ hợp
   * @returns       theo TagListResponseSchema
   * @throws        ApiException 404 tag nguồn mà không vào được Kho nguồn
   */
  async listTeam(teamId: string, kind: TagKind, access: TeamAccess, userId: string, items: SourceTagItems): Promise<TagListResponse> {
    if (kind === 'source' && !canSources(access)) throw new ApiException(404, TAG_MESSAGES[404]);
    const count =
      kind === 'task'
        ? this.tasksService.countTeamTasksByTag(teamId, access, userId)
        : items === 'groups'
          ? this.sourceGroupsService.countTeamByTag(teamId, userId)
          : this.sourcesService.countTeamByTag(teamId, userId);
    const [tags, counts] = await Promise.all([findTags(this.prisma, teamId, kind), count]);
    return withCounts(tags, counts, canEditTags(kind, access));
  }

  /**
   * Tag cá nhân kèm số mục ở trang "của tôi" có từng tag (khung Tag công việc ở Việc của tôi, Tag nguồn ở Nguồn của tôi).
   * @param kind    loại tag
   * @param userId  id người đang xem
   * @param items   loại source: đếm nguồn hay tổ hợp
   * @returns       theo TagListResponseSchema; luôn sửa được
   */
  async listMine(kind: TagKind, userId: string, items: SourceTagItems): Promise<TagListResponse> {
    const count =
      kind === 'task'
        ? this.tasksService.countMyTasksByTag(userId)
        : items === 'groups'
          ? this.sourceGroupsService.countMineByTag(userId)
          : this.sourcesService.countMineByTag(userId);
    const [tags, counts] = await Promise.all([findTags(this.prisma, personalTeamId(userId), kind), count]);
    return withCounts(tags, counts, true);
  }

  /**
   * Tạo tag của nhóm (đã chờ 10 giây ở giao diện).
   * @param teamId  nhóm
   * @param kind    loại tag
   * @param access  quyền ở nhóm (nhóm cá nhân: đủ quyền)
   * @param name    tên gõ vào
   * @returns       tag vừa tạo
   * @throws        ApiException 403 không có quyền · 422 tên sai
   */
  create(teamId: string, kind: TagKind, access: TeamAccess, name: string): Promise<Tag> {
    this.assertCanEdit(kind, access);
    return createTag(this.prisma, teamId, kind, name);
  }

  /**
   * Đổi tên tag.
   * @param teamId  nhóm giữ danh sách
   * @param kind    loại tag
   * @param access  quyền ở nhóm
   * @param tagId   id tag
   * @param name    tên mới
   * @returns       tag sau khi đổi
   * @throws        ApiException 403 không có quyền · 404 không có tag · 422 tên sai
   */
  rename(teamId: string, kind: TagKind, access: TeamAccess, tagId: string, name: string): Promise<Tag> {
    this.assertCanEdit(kind, access);
    return renameTag(this.prisma, teamId, kind, tagId, name);
  }

  /**
   * Xóa tag: mục chỉ bỏ tag đó; tag cá nhân thì bỏ luôn ở các mục của nhóm khác mình đã gắn.
   * @param teamId  nhóm giữ danh sách
   * @param kind    loại tag
   * @param access  quyền ở nhóm
   * @param tagId   id tag
   * @throws        ApiException 403 không có quyền · 404 không có tag
   */
  remove(teamId: string, kind: TagKind, access: TeamAccess, tagId: string): Promise<void> {
    this.assertCanEdit(kind, access);
    return removeTag(this.prisma, teamId, kind, tagId);
  }

  /**
   * Đặt tag cá nhân cho một việc mình xem được (ô Tag cá nhân ở trang việc; đã chờ 10 giây ở giao diện); tên mới thì tạo tag cá nhân.
   * Chỉ đổi tag của nhóm cá nhân mình, không đụng tag của nhóm và tag cá nhân của người khác (việc cá nhân: tag của việc là tag cá nhân).
   * @param taskId  id việc
   * @param userId  người đang xem
   * @param inputs  các tag cá nhân mới
   * @returns       việc sau khi đổi
   * @throws        ApiException 404 không thấy việc · 422 tag không phải của mình, tên sai, quá nhiều tag
   */
  async setMyTaskTags(taskId: number, userId: string, inputs: readonly TagInput[]): Promise<TaskDetail> {
    const { row } = await this.tasksService.findVisibleTask(taskId, userId);
    const myTeamId = personalTeamId(userId);
    const tagIds = await resolveTagInputs(this.prisma, myTeamId, 'task', inputs, true, TAG_MESSAGES.editForbidden.task);

    // Thay các tag cá nhân đang gắn bằng các tag mới
    const mineNow = row.tags.filter((link) => link.tag.teamId === myTeamId).map((link) => link.tag.id);
    await this.prisma.$transaction([
      this.prisma.taskTag.deleteMany({ where: { taskId, tagId: { in: mineNow.filter((tagId) => !tagIds.includes(tagId)) } } }),
      this.prisma.taskTag.createMany({ data: tagIds.map((tagId) => ({ taskId, tagId })), skipDuplicates: true }),
    ]);
    return this.tasksService.getTask(taskId, userId);
  }

  /**
   * Kiểm quyền sửa danh sách tag của nhóm.
   * @param kind    loại tag
   * @param access  quyền ở nhóm
   * @throws        ApiException 403
   */
  private assertCanEdit(kind: TagKind, access: TeamAccess): void {
    if (!canEditTags(kind, access)) throw new ApiException(403, TAG_MESSAGES.editForbidden[kind]);
  }
}

/**
 * Ghép số mục vào danh sách tag.
 * @param tags     các tag
 * @param counts   số mục theo id tag, khóa '' = chưa có tag
 * @param canEdit  người đang xem sửa được danh sách
 * @returns        theo TagListResponseSchema
 */
function withCounts(tags: readonly Tag[], counts: Record<string, number>, canEdit: boolean): TagListResponse {
  return { tags: tags.map((tag) => ({ ...tag, count: counts[tag.id] ?? 0 })), noneCount: counts[''] ?? 0, canEdit };
}
