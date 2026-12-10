/* Hai trường cố định của hồ sơ (Số điện thoại, CCCD): tạo cùng tài khoản, ở mọi chỗ tạo tài khoản (Quản lí tài khoản, seed bản thật);
   ghi giá trị chính (Quản lí tài khoản, màn Bổ sung thông tin). */
import { randomUUID } from 'node:crypto';
import { FIXED_PROFILE_FIELDS, FIXED_PROFILE_FIELD_KEYS, type FixedProfileFieldKey } from '@qlcv/shared';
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

/**
 * Ghi giá trị chính của một trường cố định: có giá trị chính thì sửa, chưa có thì thêm; xóa trống thì bỏ giá trị chính,
 * giá trị kế tiếp (nếu có) thành giá trị chính.
 * Giá trị đang cung cấp cho nhóm thì không bỏ (docs 08).
 * @param transaction  transaction đang chạy
 * @param userId       id tài khoản
 * @param fixedKey     'phone' | 'cccd'
 * @param newValue     giá trị mới đã chuẩn hóa; '' = xóa
 */
export async function setMainFixedValue(
  transaction: Prisma.TransactionClient,
  userId: string,
  fixedKey: FixedProfileFieldKey,
  newValue: string,
): Promise<void> {
  // Trường cố định (tài khoản cũ thiếu thì tạo), giá trị chính hiện tại
  const existingField = await transaction.profileField.findUnique({ where: { userId_fixedKey: { userId, fixedKey } } });
  const field =
    existingField ??
    (await transaction.profileField.create({
      data: { ...fixedProfileFieldsInput(userId).find((fieldInput) => fieldInput.fixedKey === fixedKey)!, user: { connect: { id: userId } } },
    }));
  const fieldId = field.id;
  const mainValue = await transaction.profileValue.findFirst({ where: { fieldId }, orderBy: { position: 'asc' } });

  // Sửa, thêm, hoặc bỏ
  if (newValue && mainValue) {
    if (mainValue.value !== newValue) await transaction.profileValue.update({ where: { id: mainValue.id }, data: { value: newValue } });
  } else if (newValue) {
    await transaction.profileValue.create({ data: { id: `v-${randomUUID()}`, fieldId, value: newValue, position: 0 } });
  } else if (mainValue && !(await transaction.memberInfo.count({ where: { profileValueId: mainValue.id } }))) {
    await transaction.profileValue.delete({ where: { id: mainValue.id } });
    await transaction.profileValue.updateMany({ where: { fieldId }, data: { position: { decrement: 1 } } });
  }
}
