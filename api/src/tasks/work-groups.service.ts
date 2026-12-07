/* Nhóm công việc (docs 04, mục Nhóm công việc): danh sách kèm số việc mình thấy được, tạo, đổi tên, xóa; chọn nhóm công việc cho việc ở form việc;
   gắn nhóm công việc của tôi cho một việc ở trang việc.
   Nhóm công việc của tôi là nhóm công việc của nhóm cá nhân: việc cá nhân lưu ở Task.workGroupId như việc của nhóm, việc của nhóm lưu ở TaskMyWorkGroup.
   Tên không trùng trong nhóm (khóa teamId + nameKey); hai người tạo cùng tên cùng lúc thì người sau nhận lỗi trùng tên. */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  WORK_GROUP_MESSAGES,
  canEditWorkGroups,
  normalizeWorkGroupName,
  workGroupNameError,
  workGroupNameKey,
  type TaskDetail,
  type TaskWorkGroupInput,
  type TeamAccess,
  type WorkGroup,
  type WorkGroupListResponse,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { personalTeamId } from '../teams/personal-team';
import { TasksService } from './tasks.service';

/** Cột đọc của một nhóm công việc. */
const WORK_GROUP_COLUMNS = { id: true, name: true } as const;

@Injectable()
export class WorkGroupsService {
  /**
   * @param prisma        đọc, ghi nhóm công việc
   * @param tasksService  đếm việc mình thấy được, đọc việc mình thấy được
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasksService: TasksService,
  ) {}

  /**
   * Nhóm công việc của một nhóm kèm số việc mình thấy được ở từng nhóm công việc (khung Theo nhóm công việc của thẻ Phân công).
   * @param teamId  id nhóm (TeamAccessGuard đã kiểm mình ở nhóm)
   * @param access  quyền của mình ở nhóm
   * @param userId  id người đang xem
   * @returns       theo WorkGroupListResponseSchema
   */
  async listTeam(teamId: string, access: TeamAccess, userId: string): Promise<WorkGroupListResponse> {
    const [workGroups, counts] = await Promise.all([this.findAll(teamId), this.tasksService.countTeamTasksByWorkGroup(teamId, access, userId)]);
    return this.withCounts(workGroups, counts, canEditWorkGroups(access));
  }

  /**
   * Nhóm công việc của tôi kèm số việc ở Việc của tôi theo từng nhóm công việc (khung Theo nhóm công việc của Việc của tôi).
   * @param userId  id người đang xem
   * @returns       theo WorkGroupListResponseSchema; luôn sửa được
   */
  async listMine(userId: string): Promise<WorkGroupListResponse> {
    const [workGroups, counts] = await Promise.all([this.findAll(personalTeamId(userId)), this.tasksService.countMyTasksByWorkGroup(userId)]);
    return this.withCounts(workGroups, counts, true);
  }

  /**
   * Tạo nhóm công việc (đã chờ 10 giây ở giao diện).
   * @param teamId  nhóm giữ danh sách (nhóm cá nhân: nhóm công việc của tôi; quyền đã kiểm)
   * @param name    tên gõ vào
   * @returns       nhóm công việc vừa tạo
   * @throws        ApiException 422 tên trống, quá dài, trùng
   */
  async create(teamId: string, name: string): Promise<WorkGroup> {
    const normalized = await this.checkName(teamId, name, null);
    return this.writeName(() =>
      this.prisma.workGroup.create({ data: { id: `wg-${randomUUID()}`, teamId, name: normalized, nameKey: workGroupNameKey(normalized) }, select: WORK_GROUP_COLUMNS }),
    );
  }

  /**
   * Đổi tên nhóm công việc: mọi việc của nhóm đó hiện tên mới.
   * @param teamId       nhóm giữ danh sách
   * @param workGroupId  id nhóm công việc
   * @param name         tên mới
   * @returns            nhóm công việc sau khi đổi
   * @throws             ApiException 404 không có trong danh sách · 422 tên trống, quá dài, trùng
   */
  async rename(teamId: string, workGroupId: string, name: string): Promise<WorkGroup> {
    await this.findInTeam(teamId, workGroupId);
    const normalized = await this.checkName(teamId, name, workGroupId);
    return this.writeName(() =>
      this.prisma.workGroup.update({ where: { id: workGroupId }, data: { name: normalized, nameKey: workGroupNameKey(normalized) }, select: WORK_GROUP_COLUMNS }),
    );
  }

  /**
   * Xóa nhóm công việc: việc không bị xóa, về Chưa có nhóm công việc (Task.workGroupId về null); nhóm công việc của tôi thì bỏ luôn ở các việc đã gắn.
   * @param teamId       nhóm giữ danh sách
   * @param workGroupId  id nhóm công việc
   * @throws             ApiException 404 không có trong danh sách
   */
  async remove(teamId: string, workGroupId: string): Promise<void> {
    await this.findInTeam(teamId, workGroupId);
    await this.prisma.workGroup.delete({ where: { id: workGroupId } });
  }

  /**
   * Ô Nhóm công việc của form việc (thêm, sửa) → id nhóm công việc lưu vào việc: chọn có sẵn thì phải thuộc nhóm của việc;
   * tạo mới thì trùng tên nhóm đã có là chọn nhóm đó, không thì tạo (cần quyền như tạo ở khung).
   * Gọi sau khi đã kiểm xong các ô khác, để form lỗi thì không tạo dư nhóm công việc.
   * @param teamId  nhóm của việc
   * @param access  quyền của người lưu ở nhóm
   * @param input   ô Nhóm công việc
   * @returns       id nhóm công việc; không thuộc nhóm nào: null
   * @throws        ApiException 422 nhóm công việc không thuộc nhóm của việc, tên mới sai · 403 tạo mới mà không có quyền
   */
  async resolveForTask(teamId: string, access: TeamAccess, input: TaskWorkGroupInput): Promise<string | null> {
    if (!input) return null;
    if ('id' in input) {
      const found = await this.prisma.workGroup.findFirst({ where: { id: input.id, teamId }, select: { id: true } });
      if (!found) throw new ApiException(422, WORK_GROUP_MESSAGES.notInList);
      return found.id;
    }
    const existing = await this.prisma.workGroup.findUnique({ where: { teamId_nameKey: { teamId, nameKey: workGroupNameKey(input.name) } }, select: { id: true } });
    if (existing) return existing.id;
    if (!canEditWorkGroups(access)) throw new ApiException(403, WORK_GROUP_MESSAGES.editForbidden);
    return (await this.create(teamId, input.name)).id;
  }

  /**
   * Gắn / bỏ nhóm công việc của tôi cho một việc mình xem được (ô chọn ở trang việc; đã chờ 10 giây ở giao diện).
   * Việc cá nhân của mình: đổi nhóm công việc của việc · việc của nhóm: ghi ở TaskMyWorkGroup, không đụng nhóm công việc của nhóm.
   * @param taskId       id việc
   * @param userId       người đang xem
   * @param workGroupId  nhóm công việc của tôi; bỏ: null
   * @returns            việc sau khi đổi
   * @throws             ApiException 404 không thấy việc · 422 nhóm công việc không phải của mình
   */
  async setMine(taskId: number, userId: string, workGroupId: string | null): Promise<TaskDetail> {
    const { row } = await this.tasksService.findVisibleTask(taskId, userId);
    const myTeamId = personalTeamId(userId);
    if (workGroupId) await this.findInTeam(myTeamId, workGroupId, 422);

    // Việc cá nhân: nhóm công việc của việc là của tôi
    if (row.teamId === myTeamId) await this.prisma.task.update({ where: { id: taskId }, data: { workGroupId } });
    else if (workGroupId) {
      await this.prisma.taskMyWorkGroup.upsert({ where: { taskId_userId: { taskId, userId } }, update: { workGroupId }, create: { taskId, userId, workGroupId } });
    } else await this.prisma.taskMyWorkGroup.deleteMany({ where: { taskId, userId } });
    return this.tasksService.getTask(taskId, userId);
  }

  /**
   * Mọi nhóm công việc của một nhóm, theo thứ tự tạo.
   * @param teamId  id nhóm
   * @returns       các nhóm công việc
   */
  private findAll(teamId: string): Promise<WorkGroup[]> {
    return this.prisma.workGroup.findMany({ where: { teamId }, select: WORK_GROUP_COLUMNS, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
  }

  /**
   * Ghép số việc vào danh sách nhóm công việc. Số việc gắn nhóm công việc không còn trong danh sách (không xảy ra, vì xóa là về null) không tính.
   * @param workGroups  các nhóm công việc
   * @param counts      số việc theo id nhóm công việc, khóa '' = chưa có
   * @param canEdit     người đang xem sửa được danh sách
   * @returns           theo WorkGroupListResponseSchema
   */
  private withCounts(workGroups: readonly WorkGroup[], counts: Record<string, number>, canEdit: boolean): WorkGroupListResponse {
    return { workGroups: workGroups.map((workGroup) => ({ ...workGroup, taskCount: counts[workGroup.id] ?? 0 })), noneCount: counts[''] ?? 0, canEdit };
  }

  /**
   * Kiểm nhóm công việc thuộc danh sách của nhóm.
   * @param teamId       nhóm giữ danh sách
   * @param workGroupId  id nhóm công việc
   * @param status       mã lỗi khi không có: 404 (đường dẫn) · 422 (chọn trong body)
   * @throws             ApiException 404 / 422
   */
  private async findInTeam(teamId: string, workGroupId: string, status: 404 | 422 = 404): Promise<void> {
    const found = await this.prisma.workGroup.findFirst({ where: { id: workGroupId, teamId }, select: { id: true } });
    if (!found) throw new ApiException(status, status === 404 ? WORK_GROUP_MESSAGES[404] : WORK_GROUP_MESSAGES.notInList);
  }

  /**
   * Kiểm tên như giao diện (trống, quá dài, trùng nhóm công việc khác trong danh sách).
   * @param teamId     nhóm giữ danh sách
   * @param name       tên gõ vào
   * @param editingId  nhóm công việc đang đổi tên; tạo mới: null
   * @returns          tên đã chuẩn hóa
   * @throws           ApiException 422
   */
  private async checkName(teamId: string, name: string, editingId: string | null): Promise<string> {
    const error = workGroupNameError(name, await this.findAll(teamId), editingId);
    if (error) throw new ApiException(422, error);
    return normalizeWorkGroupName(name);
  }

  /**
   * Ghi tên; hai người cùng lúc ghi trùng tên thì khóa (teamId, nameKey) chặn, báo trùng tên.
   * @param write  lệnh ghi
   * @returns      nhóm công việc đã ghi
   * @throws       ApiException 422 trùng tên
   */
  private async writeName(write: () => Promise<WorkGroup>): Promise<WorkGroup> {
    try {
      return await write();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ApiException(422, WORK_GROUP_MESSAGES.nameTaken);
      throw error;
    }
  }
}
