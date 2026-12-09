/* Thẻ Thiết lập (docs 08): thêm, sửa, xóa vai trò; thêm, sửa, bỏ thông tin thành viên phải cung cấp. Quyền Sửa thiết lập đã kiểm ở TeamAccessGuard.
   Luật (tên vai trò không trùng, giữ người quản lí, xóa vai trò) gọi hàm của shared; mỗi lệnh đọc và ghi trong một transaction. */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  TEAM_SETTINGS_MESSAGES,
  isRoleNameTaken,
  roleEditLeavesNoManager,
  roleRemoveBlock,
  type RoleRequestSchema,
  type SaveInfoFieldResponse,
  type TeamInfoField,
  type TeamInfoFieldRequestSchema,
  type TeamRole,
} from '@qlcv/shared';
import type { z } from 'zod';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { FilesService } from '../files/files.service';
import type { Prisma } from '../generated/prisma/client';
import { MEMBER_INFO_INCLUDE, groupAnswersByUser, missingRequiredCount } from './member-info-rows';

/** Các cột của trường thông tin trả về giao diện (theo TeamInfoFieldSchema), kèm số người đã điền. */
export const TEAM_INFO_FIELD_SELECT = {
  id: true,
  label: true,
  kind: true,
  required: true,
  help: true,
  placeholder: true,
  options: true,
  accept: true,
  maxMb: true,
  _count: { select: { answers: true } },
} satisfies Prisma.TeamInfoFieldSelect;

type InfoFieldRow = Prisma.TeamInfoFieldGetPayload<{ select: typeof TEAM_INFO_FIELD_SELECT }>;

/**
 * Trường thông tin theo TeamInfoFieldSchema.
 * @param field  dòng trường kèm số người đã điền
 * @returns      trường
 */
export const toTeamInfoField = ({ _count, accept, maxMb, ...field }: InfoFieldRow): TeamInfoField => ({
  ...field,
  accept: accept as TeamInfoField['accept'],
  maxMB: maxMb,
  answerCount: _count.answers,
});

/**
 * Cột để ghi một trường từ body đã kiểm (maxMB → maxMb).
 * @param fieldInput  body đã kiểm
 * @returns           dữ liệu ghi
 */
const infoFieldData = ({ maxMB, ...fieldInput }: InfoFieldInput) => ({ ...fieldInput, maxMb: maxMB });

/** Đọc vai trò kèm số người giữ. */
const ROLE_SELECT = { id: true, name: true, permissions: true, position: true, _count: { select: { members: true } } } satisfies Prisma.RoleSelect;

type RoleRow = Prisma.RoleGetPayload<{ select: typeof ROLE_SELECT }>;
type Transaction = Prisma.TransactionClient;

/** Body vai trò đã kiểm (tên đã cắt khoảng trắng, quyền không trùng). */
type RoleInput = z.output<typeof RoleRequestSchema>;
/** Body trường đã kiểm (chỉ giữ cài đặt hợp với kiểu). */
type InfoFieldInput = z.output<typeof TeamInfoFieldRequestSchema>;

/**
 * Vai trò theo TeamRoleSchema.
 * @param role  dòng vai trò kèm số người
 * @returns     vai trò
 */
const toTeamRole = ({ id, name, permissions, _count }: RoleRow): TeamRole => ({ id, name, permissions, memberCount: _count.members });

@Injectable()
export class TeamSettingsService {
  /** @param prisma  kết nối database */
  /**
   * @param prisma        kết nối database
   * @param filesService  xóa tệp tự điền của trường bị bỏ
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly filesService: FilesService,
  ) {}

  /**
   * Các vai trò của nhóm, kèm số người.
   * @param transaction  transaction đang chạy
   * @param teamId       id nhóm
   * @returns            theo thứ tự ở thẻ Thiết lập
   */
  private teamRoles(transaction: Transaction, teamId: string): Promise<RoleRow[]> {
    return transaction.role.findMany({ where: { teamId }, select: ROLE_SELECT, orderBy: { position: 'asc' } });
  }

  /**
   * Thêm vai trò, đứng cuối danh sách.
   * @param teamId     id nhóm
   * @param roleInput  tên, quyền
   * @returns          vai trò vừa thêm
   * @throws           422 tên trùng
   */
  createRole(teamId: string, roleInput: RoleInput): Promise<TeamRole> {
    return this.prisma.$transaction(async (transaction) => {
      const roles = await this.teamRoles(transaction, teamId);
      if (isRoleNameTaken(roles, roleInput.name)) throw new ApiException(422, TEAM_SETTINGS_MESSAGES.roleNameTaken);
      const position = Math.max(-1, ...roles.map((role) => role.position)) + 1;
      const role = await transaction.role.create({
        data: { id: `r-${randomUUID()}`, teamId, name: roleInput.name, permissions: roleInput.permissions, position },
        select: ROLE_SELECT,
      });
      return toTeamRole(role);
    });
  }

  /**
   * Sửa tên, quyền của một vai trò. Nhóm phải còn ít nhất một vai trò có Quản lí nhóm và có người.
   * @param teamId     id nhóm
   * @param roleId     vai trò
   * @param roleInput  tên, quyền mới
   * @returns          vai trò sau khi sửa
   * @throws           404 vai trò không có · 422 tên trùng, bỏ Quản lí nhóm ở vai trò quản lí cuối cùng
   */
  updateRole(teamId: string, roleId: string, roleInput: RoleInput): Promise<TeamRole> {
    return this.prisma.$transaction(async (transaction) => {
      const roles = await this.teamRoles(transaction, teamId);
      if (!roles.some((role) => role.id === roleId)) throw new ApiException(404, TEAM_SETTINGS_MESSAGES.roleNotFound);
      if (isRoleNameTaken(roles, roleInput.name, roleId)) throw new ApiException(422, TEAM_SETTINGS_MESSAGES.roleNameTaken);
      if (roleEditLeavesNoManager(roles.map(toTeamRole), roleId, roleInput.permissions)) throw new ApiException(422, TEAM_SETTINGS_MESSAGES.lastManager);
      const role = await transaction.role.update({ where: { id: roleId }, data: { name: roleInput.name, permissions: roleInput.permissions }, select: ROLE_SELECT });
      return toTeamRole(role);
    });
  }

  /**
   * Xóa một vai trò không còn ai giữ. Lời mời đang chọn vai trò này thì dùng vai trò mặc định lúc vào (cột roleId về null).
   * @param teamId  id nhóm
   * @param roleId  vai trò
   * @throws        404 vai trò không có · 422 còn người giữ, vai trò cuối cùng
   */
  async deleteRole(teamId: string, roleId: string): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const roles = await this.teamRoles(transaction, teamId);
      const role = roles.find((candidate) => candidate.id === roleId);
      if (!role) throw new ApiException(404, TEAM_SETTINGS_MESSAGES.roleNotFound);
      const block = roleRemoveBlock(toTeamRole(role), roles.length);
      if (block) throw new ApiException(422, `${block}.`);
      await transaction.role.delete({ where: { id: roleId } });
    });
  }

  /**
   * Thêm trường thông tin, đứng cuối danh sách.
   * @param teamId      id nhóm
   * @param fieldInput  tên, kiểu, cài đặt
   * @returns           trường vừa thêm, số thành viên đang thiếu thông tin
   */
  createInfoField(teamId: string, fieldInput: InfoFieldInput): Promise<SaveInfoFieldResponse> {
    return this.prisma.$transaction(async (transaction) => {
      const last = await transaction.teamInfoField.findFirst({ where: { teamId }, orderBy: { position: 'desc' }, select: { position: true } });
      const field = await transaction.teamInfoField.create({
        data: { id: `tf-${randomUUID()}`, teamId, ...infoFieldData(fieldInput), position: (last?.position ?? -1) + 1 },
        select: TEAM_INFO_FIELD_SELECT,
      });
      return { field: toTeamInfoField(field), missingMemberCount: await this.missingMemberCount(transaction, teamId) };
    });
  }

  /**
   * Sửa một trường thông tin. Trường đã có người điền thì không đổi kiểu được.
   * @param teamId      id nhóm
   * @param fieldId     trường
   * @param fieldInput  tên, kiểu, cài đặt mới
   * @returns           trường sau khi sửa, số thành viên đang thiếu thông tin
   * @throws            404 trường không có · 422 đổi kiểu trường đã có người điền
   */
  updateInfoField(teamId: string, fieldId: string, fieldInput: InfoFieldInput): Promise<SaveInfoFieldResponse> {
    return this.prisma.$transaction(async (transaction) => {
      const current = await transaction.teamInfoField.findFirst({ where: { id: fieldId, teamId }, select: TEAM_INFO_FIELD_SELECT });
      if (!current) throw new ApiException(404, TEAM_SETTINGS_MESSAGES.fieldNotFound);
      if (current.kind !== fieldInput.kind && current._count.answers > 0) throw new ApiException(422, TEAM_SETTINGS_MESSAGES.kindLocked(current._count.answers));
      const field = await transaction.teamInfoField.update({ where: { id: fieldId }, data: infoFieldData(fieldInput), select: TEAM_INFO_FIELD_SELECT });
      return { field: toTeamInfoField(field), missingMemberCount: await this.missingMemberCount(transaction, teamId) };
    });
  }

  /**
   * Số thành viên đang thiếu thông tin bắt buộc (báo sau khi thêm / sửa trường).
   * @param transaction  transaction đang chạy
   * @param teamId       id nhóm
   * @returns            số người
   */
  private async missingMemberCount(transaction: Transaction, teamId: string): Promise<number> {
    const [fields, members, answers] = await Promise.all([
      transaction.teamInfoField.findMany({ where: { teamId } }),
      transaction.member.findMany({ where: { teamId }, select: { userId: true } }),
      transaction.memberInfo.findMany({ where: { teamId }, include: MEMBER_INFO_INCLUDE }),
    ]);
    const answersByUser = groupAnswersByUser(answers);
    return members.filter((member) => missingRequiredCount(fields, answersByUser.get(member.userId) ?? []) > 0).length;
  }

  /**
   * Bỏ một trường thông tin. Giá trị trong hồ sơ của thành viên giữ nguyên, chỉ bỏ liên kết với nhóm (câu trả lời xóa theo trường).
   * @param teamId   id nhóm
   * @param fieldId  trường
   * @throws         404 trường không có
   */
  async deleteInfoField(teamId: string, fieldId: string): Promise<void> {
    const { count } = await this.prisma.teamInfoField.deleteMany({ where: { id: fieldId, teamId } });
    if (!count) throw new ApiException(404, TEAM_SETTINGS_MESSAGES.fieldNotFound);
    await this.filesService.removeUnused();
  }
}
