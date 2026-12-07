/* Hai trường cố định của hồ sơ (Số điện thoại, CCCD): tạo cùng tài khoản, ở mọi chỗ tạo tài khoản (Quản lí tài khoản, seed bản thật). */
import { randomUUID } from 'node:crypto';
import { FIXED_PROFILE_FIELDS, FIXED_PROFILE_FIELD_KEYS } from '@qlcv/shared';
import type { Prisma } from '../generated/prisma/client';

/**
 * Dữ liệu tạo hai trường cố định, lồng trong lệnh tạo User (profileFields.create).
 * @param userId        id tài khoản, để đặt id trường dễ đọc (vd 'f-u3-phone')
 * @param fixedValues   giá trị ban đầu của từng trường; '' hoặc không có = chưa có giá trị
 * @returns             các trường, mỗi trường có giá trị chính (nếu có)
 */
export function fixedProfileFieldsInput(
  userId: string,
  fixedValues: Partial<Record<(typeof FIXED_PROFILE_FIELD_KEYS)[number], string>> = {},
): Prisma.ProfileFieldCreateWithoutUserInput[] {
  return FIXED_PROFILE_FIELD_KEYS.map((fixedKey, position) => {
    const initialValue = fixedValues[fixedKey];
    return {
      id: `f-${userId}-${fixedKey}`,
      fixedKey,
      ...FIXED_PROFILE_FIELDS[fixedKey],
      position,
      values: initialValue ? { create: [{ id: `v-${randomUUID()}`, value: initialValue, position: 0 }] } : undefined,
    };
  });
}
