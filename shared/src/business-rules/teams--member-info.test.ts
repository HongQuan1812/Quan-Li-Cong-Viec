import { describe, expect, it } from 'vitest';
import { PROFILE_FIELD_MESSAGES } from './profile--fields';
import {
  MEMBER_INFO_RULE_MESSAGES,
  PROFILE_FILE_RULE,
  infoFileAcceptAttribute,
  infoFileError,
  infoFileHint,
  fitsInfoField,
  infoAnswerError,
  missingRequiredInfoFields,
  normalizeInfoAnswer,
  suggestInfoValue,
  type SuggestProfileField,
} from './teams--member-info';

describe('điền thông tin cho nhóm', () => {
  const sizeField = { kind: 'choice' as const, options: ['S', 'M', 'L'] };
  const shiftField = { kind: 'multi' as const, options: ['Sáng', 'Chiều', 'Tối'] };

  it('câu chọn: giá trị phải trùng lựa chọn của nhóm; kiểu khác luôn được', () => {
    expect(fitsInfoField(sizeField, 'M')).toBe(true);
    expect(fitsInfoField(sizeField, 'XL')).toBe(false);
    expect(fitsInfoField(shiftField, 'Sáng, Tối')).toBe(true);
    expect(fitsInfoField(shiftField, 'Sáng, Đêm')).toBe(false);
    expect(fitsInfoField(shiftField, '')).toBe(false);
    expect(fitsInfoField({ kind: 'text', options: [] }, 'bất kì')).toBe(true);
  });

  it('chuẩn hóa: Chọn nhiều theo thứ tự lựa chọn; số điện thoại bỏ khoảng trắng', () => {
    expect(normalizeInfoAnswer(shiftField, 'Tối, Sáng')).toBe('Sáng, Tối');
    expect(normalizeInfoAnswer({ kind: 'phone', options: [] }, ' 0911 234.567 ')).toBe('0911234567');
  });

  it('kiểm giá trị tự điền theo kiểu', () => {
    expect(infoAnswerError(sizeField, '')).toBe(MEMBER_INFO_RULE_MESSAGES.chooseOption);
    expect(infoAnswerError(sizeField, 'L')).toBeNull();
    expect(infoAnswerError({ kind: 'number', options: [] }, '')).toBe(PROFILE_FIELD_MESSAGES.emptyValue);
    expect(infoAnswerError({ kind: 'number', options: [] }, '12a')).toBe(PROFILE_FIELD_MESSAGES.number);
    expect(infoAnswerError({ kind: 'date', options: [] }, '2026-12-07')).toBeNull();
  });

  it('trường bắt buộc còn thiếu', () => {
    const fields = [
      { id: 'a', required: true },
      { id: 'b', required: false },
      { id: 'c', required: true },
    ];
    expect(missingRequiredInfoFields(fields, ['a']).map((field) => field.id)).toEqual(['c']);
    expect(missingRequiredInfoFields(fields, ['a', 'c'])).toEqual([]);
  });

  describe('gợi ý giá trị lần đầu điền', () => {
    const profile: SuggestProfileField[] = [
      { id: 'phone', label: 'Số điện thoại', kind: 'phone', values: [{ id: 'p1', value: '0911234567' }, { id: 'p2', value: '02838291234' }] },
      { id: 'cccd', label: 'CCCD', kind: 'number', values: [{ id: 'c1', value: '079204010137' }] },
      { id: 'dob', label: 'Ngày sinh', kind: 'date', values: [{ id: 'd1', value: '1986-02-04' }] },
      { id: 'size', label: 'Cỡ áo', kind: 'text', values: [{ id: 's1', value: 'Size M' }, { id: 's2', value: 'M' }] },
    ];

    it('nhóm khác đã nối giá trị cho trường cùng tên thì lấy giá trị đó', () => {
      const links = [{ fieldLabel: 'Số điện thoại', fieldKind: 'phone' as const, profileFieldId: 'phone', profileValueId: 'p2' }];
      expect(suggestInfoValue({ label: 'SĐT', kind: 'phone', options: [] }, profile, links)).toEqual({ profileFieldId: 'phone', profileValueId: 'p2' });
    });

    it('trường cùng kiểu, tên gần giống trong hồ sơ → giá trị đầu tiên', () => {
      expect(suggestInfoValue({ label: 'Năm sinh', kind: 'date', options: [] }, profile, [])).toEqual({ profileFieldId: 'dob', profileValueId: 'd1' });
      expect(suggestInfoValue({ label: 'Căn cước', kind: 'number', options: [] }, profile, [])).toEqual({ profileFieldId: 'cccd', profileValueId: 'c1' });
    });

    it('một trường cùng kiểu: chỉ gợi ý với Số điện thoại / Email; chuỗi số phải trùng tên', () => {
      expect(suggestInfoValue({ label: 'Liên hệ', kind: 'phone', options: [] }, profile, [])).toEqual({ profileFieldId: 'phone', profileValueId: 'p1' });
      expect(suggestInfoValue({ label: 'Số tài khoản', kind: 'number', options: [] }, profile, [])).toBeNull();
    });

    it('câu chọn: chỉ giá trị trùng lựa chọn', () => {
      expect(suggestInfoValue({ label: 'Cỡ áo', kind: 'choice', options: ['S', 'M'] }, profile, [])).toEqual({ profileFieldId: 'size', profileValueId: 's2' });
      expect(suggestInfoValue({ label: 'Cỡ áo', kind: 'choice', options: ['XL'] }, profile, [])).toBeNull();
    });
  });

  describe('trường Tệp', () => {
    const rule = { accept: ['pdf', 'image'] as const, maxMB: 10 };

    it('ghi định dạng, dung lượng; thuộc tính accept', () => {
      expect(infoFileHint(rule)).toBe('PDF, Ảnh PNG, JPG · tối đa 10 MB');
      expect(infoFileAcceptAttribute(['image', 'pdf'])).toBe('.pdf,.png,.jpg,.jpeg');
    });

    it('kiểm đuôi tệp, cỡ tệp', () => {
      expect(infoFileError(rule, { name: 'Ảnh.JPG', size: 1024 })).toBeNull();
      expect(infoFileError(rule, { name: 'bang.xlsx', size: 1024 })).toBe(MEMBER_INFO_RULE_MESSAGES.fileType('PDF, Ảnh PNG, JPG'));
      expect(infoFileError(rule, { name: 'scan.pdf', size: 10 * 1048576 + 1 })).toBe(MEMBER_INFO_RULE_MESSAGES.fileTooBig(10));
      expect(infoFileError(PROFILE_FILE_RULE, { name: 'ghi-am.m4a', size: 49 * 1048576 })).toBeNull();
    });
  });
});
