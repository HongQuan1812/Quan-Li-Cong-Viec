import { describe, expect, it } from 'vitest';
import { ConnectDriveRequestSchema, DRIVE_MESSAGES, driveAccountPath } from './drive';

describe('ConnectDriveRequestSchema', () => {
  it('bỏ khoảng trắng, viết thường email', () => {
    expect(ConnectDriveRequestSchema.parse({ email: '  Anh.Work@Gmail.com ' })).toEqual({ email: 'anh.work@gmail.com' });
  });

  it('không gửi email (bản thật) vẫn hợp lệ', () => {
    expect(ConnectDriveRequestSchema.parse({})).toEqual({});
  });

  it('email sai dạng báo "Email không hợp lệ."', () => {
    const parsed = ConnectDriveRequestSchema.safeParse({ email: 'anh@gmail' });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]?.message).toBe(DRIVE_MESSAGES.invalidEmail);
  });
});

describe('driveAccountPath', () => {
  it('mã hóa id tài khoản', () => {
    expect(driveAccountPath('da/1')).toBe('/drive/accounts/da%2F1');
  });
});
