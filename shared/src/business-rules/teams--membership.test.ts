import { describe, expect, it } from 'vitest';
import { TEAM_INVITE_EMAIL_PATTERN, defaultJoinRoleId, memberBlock, needsJoinReview, roleChangeLeavesNoManager } from './teams--membership';

describe('vào, ra nhóm', () => {
  it('chủ nhóm, người quản lí cuối cùng không rời / bị bỏ được', () => {
    expect(memberBlock({ isOwner: true, isManager: true }, 3)).toBe('owner');
    expect(memberBlock({ isOwner: false, isManager: true }, 1)).toBe('lastManager');
    expect(memberBlock({ isOwner: false, isManager: true }, 2)).toBeNull();
    expect(memberBlock({ isOwner: false, isManager: false }, 1)).toBeNull();
  });

  it('đổi vai trò: nhóm phải còn người quản lí', () => {
    expect(roleChangeLeavesNoManager({ isManager: true }, false, 1)).toBe(true);
    expect(roleChangeLeavesNoManager({ isManager: true }, true, 1)).toBe(false);
    expect(roleChangeLeavesNoManager({ isManager: true }, false, 2)).toBe(false);
    expect(roleChangeLeavesNoManager({ isManager: false }, false, 1)).toBe(false);
  });

  it('vai trò người mới: vai trò chưa có quyền nào, không có thì vai trò cuối', () => {
    expect(defaultJoinRoleId([{ id: 'a', permissions: ['manage'] }, { id: 'b', permissions: [] }, { id: 'c', permissions: ['invite'] }])).toBe('b');
    expect(defaultJoinRoleId([{ id: 'a', permissions: ['manage'] }, { id: 'c', permissions: ['invite'] }])).toBe('c');
  });

  it('nhóm duyệt lúc vào: chờ duyệt, trừ khi người mời duyệt được', () => {
    expect(needsJoinReview(true, false)).toBe(true);
    expect(needsJoinReview(true, true)).toBe(false);
    expect(needsJoinReview(false, false)).toBe(false);
  });

  it('chỉ mời bằng Gmail', () => {
    expect(TEAM_INVITE_EMAIL_PATTERN.test('leminhanh@gmail.com')).toBe(true);
    expect(TEAM_INVITE_EMAIL_PATTERN.test('LeMinhAnh@Gmail.com')).toBe(true);
    expect(TEAM_INVITE_EMAIL_PATTERN.test('anh@hcmulaw.edu.vn')).toBe(false);
    expect(TEAM_INVITE_EMAIL_PATTERN.test('anh @gmail.com')).toBe(false);
  });
});
