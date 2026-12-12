import { describe, expect, it } from 'vitest';
import type { TeamPermission } from '../aux-schema/teams--permissions';
import {
  ALL_TEAM_PERMISSIONS,
  canApproveMembers,
  effectivePermissions,
  canDeleteTeam,
  canEditTeamSettings,
  canInvite,
  canManageNews,
  canManageTeam,
  canMembersTab,
  canPostNews,
  canSources,
  canViewInfo,
  canViewMembers,
  type TeamAccess,
} from './teams--permissions';

/** Quyền của một người ở nhóm thường (không phải nhóm cá nhân), không phải chủ nhóm. */
const accessWith = (permissions: TeamPermission[], extra: Partial<TeamAccess> = {}): TeamAccess => ({
  isOwner: false,
  personal: false,
  permissions,
  ...extra,
});

describe('quyền trong nhóm', () => {
  it('Quản lí nhóm gồm mời, duyệt, xem thành viên, xem thông tin; không gồm Sửa thiết lập', () => {
    const manager = accessWith(['manage']);
    expect([canManageTeam, canInvite, canApproveMembers, canViewMembers, canViewInfo].every((check) => check(manager))).toBe(true);
    expect(canEditTeamSettings(manager)).toBe(false);
  });

  it('xóa nhóm: chỉ chủ nhóm, không theo vai trò', () => {
    expect(canDeleteTeam(accessWith([...ALL_TEAM_PERMISSIONS]))).toBe(false);
    expect(canDeleteTeam(accessWith([], { isOwner: true }))).toBe(true);
  });

  it('nhóm cá nhân không mời được ai', () => {
    expect(canInvite(accessWith(['invite', 'manage'], { personal: true }))).toBe(false);
  });

  it('thẻ Thành viên hiện khi chỉ mời được; Kho nguồn với một trong ba quyền nguồn', () => {
    expect(canMembersTab(accessWith(['invite']))).toBe(true);
    expect(canMembersTab(accessWith(['postNews']))).toBe(false);
    expect(canSources(accessWith(['shareSources']))).toBe(true);
    expect(canSources(accessWith(['create']))).toBe(false);
  });

  it('Đăng tin theo quyền, tin Cá nhân ai cũng đăng được; Quản lí tin không có ở nhóm cá nhân', () => {
    expect(canPostNews(accessWith(['postNews']))).toBe(true);
    expect(canPostNews(accessWith(['manageNews']))).toBe(false);
    expect(canPostNews(accessWith([], { personal: true }))).toBe(true);
    expect(canManageNews(accessWith(['manageNews']))).toBe(true);
    expect(canManageNews(accessWith(['manageNews'], { personal: true }))).toBe(false);
  });
});

describe('effectivePermissions', () => {
  it('chủ nhóm tạm có Quản lí nhóm khi nhóm không còn người quản lí', () => {
    expect(effectivePermissions(['viewSources'], true, 0)).toEqual(['viewSources', 'manage']);
    expect(effectivePermissions(['viewSources'], true, 1)).toEqual(['viewSources']);
    expect(effectivePermissions(['viewSources'], false, 0)).toEqual(['viewSources']);
  });
});
