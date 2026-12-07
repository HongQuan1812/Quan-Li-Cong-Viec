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
  type TeamInfoField,
  type TeamInfoFieldRequestSchema,
  type TeamRole,
} from '@qlcv/shared';
import type { z } from 'zod';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import type { Prisma } from '../generated/prisma/client';

/** Các cột của trường thông tin trả về giao diện (theo TeamInfoFieldSchema). */
export const TEAM_INFO_FIELD_SELECT = {
  id: true,
  label: true,
  kind: true,
  required: true,
  help: true,
  placeholder: true,
  options: true,
} satisfies Prisma.TeamInfoFieldSelect;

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
  constructor(private readonly prisma: PrismaService) {}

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
   * @returns           trường vừa thêm
   */
  createInfoField(teamId: string, fieldInput: InfoFieldInput): Promise<TeamInfoField> {
    return this.prisma.$transaction(async (transaction) => {
      const last = await transaction.teamInfoField.findFirst({ where: { teamId }, orderBy: { position: 'desc' }, select: { position: true } });
      return transaction.teamInfoField.create({
        data: { id: `tf-${randomUUID()}`, teamId, ...fieldInput, position: (last?.position ?? -1) + 1 },
        select: TEAM_INFO_FIELD_SELECT,
      });
    });
  }

  /**
   * Sửa một trường thông tin. (3e: trường đã có thành viên điền thì không đổi kiểu được.)
   * @param teamId      id nhóm
   * @param fieldId     trường
   * @param fieldInput  tên, kiểu, cài đặt mới
   * @returns           trường sau khi sửa
   * @throws            404 trường không có
   */
  async updateInfoField(teamId: string, fieldId: string, fieldInput: InfoFieldInput): Promise<TeamInfoField> {
    const { count } = await this.prisma.teamInfoField.updateMany({ where: { id: fieldId, teamId }, data: fieldInput });
    if (!count) throw new ApiException(404, TEAM_SETTINGS_MESSAGES.fieldNotFound);
    return this.prisma.teamInfoField.findUniqueOrThrow({ where: { id: fieldId }, select: TEAM_INFO_FIELD_SELECT });
  }

  /**
   * Bỏ một trường thông tin. Giá trị trong hồ sơ của thành viên giữ nguyên (3e: chỉ bỏ liên kết với nhóm).
   * @param teamId   id nhóm
   * @param fieldId  trường
   * @throws         404 trường không có
   */
  async deleteInfoField(teamId: string, fieldId: string): Promise<void> {
    const { count } = await this.prisma.teamInfoField.deleteMany({ where: { id: fieldId, teamId } });
    if (!count) throw new ApiException(404, TEAM_SETTINGS_MESSAGES.fieldNotFound);
  }
}
