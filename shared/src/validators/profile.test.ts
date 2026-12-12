import { describe, expect, it } from 'vitest';
import { OnboardingRequestSchema } from '../api-contract/profile';
import { PHONE_PATTERN, isFullName, normalizePhone } from './profile';

describe('kiểm tra tài khoản', () => {
  it('họ tên: ít nhất 2 chữ', () => {
    expect(isFullName('Lê Hồng Quân')).toBe(true);
    expect(isFullName('  Quân  ')).toBe(false);
    expect(isFullName('')).toBe(false);
  });

  it('số điện thoại: 10–11 số, bắt đầu bằng 0, bỏ khoảng trắng và dấu chấm trước khi kiểm tra', () => {
    expect(PHONE_PATTERN.test(normalizePhone('0911 234 567'))).toBe(true);
    expect(PHONE_PATTERN.test(normalizePhone('028 3829.1234'))).toBe(true);
    expect(PHONE_PATTERN.test('911234567')).toBe(false);
    expect(PHONE_PATTERN.test('091123456789')).toBe(false);
  });
});

describe('màn Bổ sung thông tin', () => {
  it('họ tên bắt buộc, gộp khoảng trắng; SĐT bỏ trống được', () => {
    expect(OnboardingRequestSchema.parse({ name: '  Lê   Hồng Quân ', phone: '' })).toEqual({ name: 'Lê Hồng Quân', phone: '' });
    expect(OnboardingRequestSchema.safeParse({ name: 'Quân', phone: '' }).success).toBe(false);
  });

  it('SĐT có nhập thì đúng định dạng (bỏ khoảng trắng, dấu chấm)', () => {
    expect(OnboardingRequestSchema.parse({ name: 'Lê Quân', phone: '0901.234.567' })).toMatchObject({ phone: '0901234567' });
    expect(OnboardingRequestSchema.safeParse({ name: 'Lê Quân', phone: '12' }).success).toBe(false);
  });
});
