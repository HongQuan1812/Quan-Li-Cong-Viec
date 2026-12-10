import { describe, expect, it } from 'vitest';
import { OnboardingRequestSchema } from '../api-contract/profile';
import { CCCD_PATTERN, PHONE_PATTERN, isFullName, maskCccd, normalizePhone } from './profile';

describe('kiểm tra tài khoản', () => {
  it('họ tên: ít nhất 2 chữ', () => {
    expect(isFullName('Lê Hồng Quân')).toBe(true);
    expect(isFullName('  Quân  ')).toBe(false);
    expect(isFullName('')).toBe(false);
  });

  it('CCCD: 12 số, bắt đầu bằng 0', () => {
    expect(CCCD_PATTERN.test('079204010137')).toBe(true);
    expect(CCCD_PATTERN.test('179204010137')).toBe(false);
    expect(CCCD_PATTERN.test('07920401013')).toBe(false);
  });

  it('số điện thoại: 10–11 số, bắt đầu bằng 0, bỏ khoảng trắng và dấu chấm trước khi kiểm tra', () => {
    expect(PHONE_PATTERN.test(normalizePhone('0911 234 567'))).toBe(true);
    expect(PHONE_PATTERN.test(normalizePhone('028 3829.1234'))).toBe(true);
    expect(PHONE_PATTERN.test('911234567')).toBe(false);
    expect(PHONE_PATTERN.test('091123456789')).toBe(false);
  });

  it('che CCCD: chỉ hiện 4 số cuối', () => {
    expect(maskCccd('079204010137')).toBe('••••••••0137');
    expect(maskCccd(null)).toBeNull();
  });
});

describe('màn Bổ sung thông tin', () => {
  it('họ tên bắt buộc, gộp khoảng trắng; CCCD, SĐT bỏ trống được', () => {
    expect(OnboardingRequestSchema.parse({ name: '  Lê   Hồng Quân ', cccd: '', phone: '' })).toEqual({ name: 'Lê Hồng Quân', cccd: '', phone: '' });
    expect(OnboardingRequestSchema.safeParse({ name: 'Quân', cccd: '', phone: '' }).success).toBe(false);
  });

  it('CCCD, SĐT có nhập thì đúng định dạng (bỏ khoảng trắng, dấu chấm)', () => {
    expect(OnboardingRequestSchema.parse({ name: 'Lê Quân', cccd: '0792 0401 0137', phone: '0901.234.567' })).toMatchObject({ cccd: '079204010137', phone: '0901234567' });
    expect(OnboardingRequestSchema.safeParse({ name: 'Lê Quân', cccd: '12345', phone: '' }).success).toBe(false);
    expect(OnboardingRequestSchema.safeParse({ name: 'Lê Quân', cccd: '', phone: '12' }).success).toBe(false);
  });
});
