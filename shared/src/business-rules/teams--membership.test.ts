import { describe, expect, it } from 'vitest';
import { defaultJoinRoleId, memberBlock, ownerVoteWinner, roleChangeLeavesNoManager } from './teams--membership';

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


});

describe('ownerVoteWinner', () => {
  it('nhiều phiếu nhất làm chủ nhóm', () => {
    expect(ownerVoteWinner(['a', 'b', 'c'], ['b', 'b', 'a'], 0)).toBe('b');
  });
  it('hòa thì bốc ngẫu nhiên trong số người hòa, không ai bầu thì mọi người hòa', () => {
    expect(ownerVoteWinner(['a', 'b', 'c'], ['a', 'c'], 0)).toBe('a');
    expect(ownerVoteWinner(['a', 'b', 'c'], ['a', 'c'], 0.99)).toBe('c');
    expect(ownerVoteWinner(['a', 'b', 'c'], [], 0.5)).toBe('b');
  });
  it('bỏ phiếu cho người không còn ở nhóm', () => {
    expect(ownerVoteWinner(['a', 'b'], ['x', 'x', 'b'], 0)).toBe('b');
  });
});
