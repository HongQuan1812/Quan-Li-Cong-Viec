import { describe, expect, it } from 'vitest';
import { InviteRequestSchema, MEMBERSHIP_MESSAGES } from './memberships';

describe('hộp Mời vào nhóm', () => {
  it('nhận email mọi tên miền, bỏ khoảng trắng hai đầu', () => {
    expect(InviteRequestSchema.parse({ email: ' leminhanh@gmail.com ' }).email).toBe('leminhanh@gmail.com');
    expect(InviteRequestSchema.parse({ email: 'anh@hcmulaw.edu.vn' }).email).toBe('anh@hcmulaw.edu.vn');
  });

  it('báo thiếu, sai dạng', () => {
    expect(InviteRequestSchema.safeParse({ email: '  ' }).error?.issues[0]?.message).toBe(MEMBERSHIP_MESSAGES.emailRequired);
    expect(InviteRequestSchema.safeParse({ email: 'anh @gmail.com' }).error?.issues[0]?.message).toBe(MEMBERSHIP_MESSAGES.emailInvalid);
    expect(InviteRequestSchema.safeParse({ email: 'anh@hcmulaw' }).error?.issues[0]?.message).toBe(MEMBERSHIP_MESSAGES.emailInvalid);
  });
});
