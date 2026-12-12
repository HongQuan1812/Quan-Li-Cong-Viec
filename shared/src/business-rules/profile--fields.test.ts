import { describe, expect, it } from 'vitest';
import { VALIDATION_MESSAGES } from '../validators/profile';
import { PROFILE_FIELD_MESSAGES, isSameProfileFieldName, normalizeProfileValue, profileValueError } from './profile--fields';

describe('giá trị trong hồ sơ', () => {
  it('chuẩn hóa: cắt khoảng trắng; SĐT, chuỗi số bỏ khoảng trắng và dấu chấm', () => {
    expect(normalizeProfileValue('phone', ' 0911 234.567 ')).toBe('0911234567');
    expect(normalizeProfileValue('text', '  Gò Vấp  ')).toBe('Gò Vấp');
  });

  it('kiểm theo kiểu', () => {
    expect(profileValueError('text', '')).toBe(PROFILE_FIELD_MESSAGES.emptyValue);
    expect(profileValueError('phone', '02838291234')).toBeNull();
    expect(profileValueError('phone', '12345')).toBe(VALIDATION_MESSAGES.phone);
    expect(profileValueError('number', '0071000123456')).toBeNull();
    expect(profileValueError('number', '12a')).toBe(PROFILE_FIELD_MESSAGES.number);
    expect(profileValueError('amount', '52,5')).toBeNull();
    expect(profileValueError('amount', 'năm')).toBe(PROFILE_FIELD_MESSAGES.amount);
    expect(profileValueError('email', 'a@b.c')).toBeNull();
    expect(profileValueError('date', '2026-13-40')).toBe(PROFILE_FIELD_MESSAGES.date);
  });

  it('tên trường cùng ý: bỏ dấu, chữ thường, tên gọi khác', () => {
    expect(isSameProfileFieldName('SĐT', 'Số điện thoại')).toBe(true);
    expect(isSameProfileFieldName('căn cước', 'CCCD')).toBe(true);
    expect(isSameProfileFieldName('Địa chỉ  thường trú', 'dia chi thuong tru')).toBe(true);
    expect(isSameProfileFieldName('Số tài khoản', 'CCCD')).toBe(false);
  });
});
