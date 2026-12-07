import { describe, expect, it } from 'vitest';
import { ACCOUNT_ROLE_LOCK_MESSAGES, accountRoleLockReason, isAdmin } from './accounts--permissions';

describe('vai trò ứng dụng', () => {
  it('isAdmin', () => {
    expect(isAdmin('admin')).toBe(true);
    expect(isAdmin('user')).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });

  it('không đổi được vai trò của chính mình; tài khoản khác thì được', () => {
    expect(accountRoleLockReason('u1', 'u1')).toBe(ACCOUNT_ROLE_LOCK_MESSAGES.ownRole);
    expect(accountRoleLockReason('u1', 'u2')).toBeNull();
  });
});
