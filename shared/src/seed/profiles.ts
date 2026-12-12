/* Dữ liệu mẫu: hồ sơ Tôi của mọi người (theo seed-member-info.js của bản mẫu).
   Mỗi người: Số điện thoại (cá nhân), CCCD (trừ Võ Quốc Huy, Hồ Thanh Tâm), Ngày sinh.
   Lê Minh Anh thêm SĐT cơ quan, Địa chỉ thường trú; Nguyễn Văn Khoa thêm Số tài khoản ngân hàng, Ảnh CCCD (tệp ở api/prisma/seed-files).
   Mã giá trị giữ như bản mẫu (vd v-u1-p2) để dữ liệu mẫu của nhóm (bước Nhóm) trỏ tới đúng giá trị. */
import type { FixedProfileFieldKey, ProfileFieldKind } from '../aux-schema/profile--fields';
import { FIXED_PROFILE_FIELDS } from '../aux-schema/profile--fields';
import { SEED_USERS } from './users';

export interface SeedProfileValue {
  id: string;
  value: string;
  /** nhãn, vd 'Cá nhân'; '' = không có */
  note: string;
  /** trường Tệp: tệp ở api/prisma/seed-files/<id>.<đuôi> (value là tên tệp) */
  file?: { id: string; name: string };
}

export interface SeedProfileField {
  id: string;
  /** trường cố định (Số điện thoại); null = trường người dùng tự thêm */
  fixedKey: FixedProfileFieldKey | null;
  label: string;
  kind: ProfileFieldKind;
  /** giá trị đầu tiên là giá trị chính ★ */
  values: SeedProfileValue[];
}

/** Người chưa thêm trường CCCD vào hồ sơ. */
const USERS_WITHOUT_CCCD = new Set(['u5', 'u8']);

/**
 * Hồ sơ mẫu của một người, dựng theo số thứ tự như bản mẫu.
 * @param userId  id người dùng, vd 'u3'
 * @param order   số thứ tự, đếm từ 1
 * @returns       các trường, theo thứ tự hiện
 */
function seedProfileOf(userId: string, order: number): SeedProfileField[] {
  // Trường cố định: SĐT cá nhân 09xxxxxxxx
  const phone: SeedProfileField = {
    id: `f-${userId}-phone`,
    fixedKey: 'phone',
    ...FIXED_PROFILE_FIELDS.phone,
    values: [{ id: `v-${userId}-p1`, value: `09${String(10000000 + order * 1234567).slice(-8)}`, note: 'Cá nhân' }],
  };

  // CCCD 0792040xxxxx: trường thường, người dùng tự thêm
  const cccd: SeedProfileField = {
    id: `f-${userId}-cccd`,
    fixedKey: null,
    label: 'CCCD',
    kind: 'number',
    values: [{ id: `v-${userId}-c`, value: `0792040${String(10000 + order * 137).slice(-5)}`, note: '' }],
  };

  // Ngày sinh
  const birthday = `${1985 + (order % 15)}-${String(1 + (order % 12)).padStart(2, '0')}-${String(1 + ((order * 3) % 28)).padStart(2, '0')}`;
  const fields: SeedProfileField[] = [
    phone,
    ...(USERS_WITHOUT_CCCD.has(userId) ? [] : [cccd]),
    { id: `f-${userId}-dob`, fixedKey: null, label: 'Ngày sinh', kind: 'date', values: [{ id: `v-${userId}-d`, value: birthday, note: '' }] },
  ];

  // Riêng vài người
  if (userId === 'u1') {
    phone.values.push({ id: 'v-u1-p2', value: '02838291234', note: 'Cơ quan' });
    fields.push({
      id: 'f-u1-addr',
      fixedKey: null,
      label: 'Địa chỉ thường trú',
      kind: 'text',
      values: [{ id: 'v-u1-a', value: '12 Nguyễn Văn Bảo, Phường 4, Gò Vấp, TP.HCM', note: '' }],
    });
  }
  if (userId === 'u3') {
    fields.push({
      id: 'f-u3-bank',
      fixedKey: null,
      label: 'Số tài khoản ngân hàng',
      kind: 'number',
      values: [{ id: 'v-u3-b', value: '0071000123456', note: 'Vietcombank' }],
    });
    fields.push({
      id: 'f-u3-idimg',
      fixedKey: null,
      label: 'Ảnh CCCD',
      kind: 'file',
      values: [{ id: 'v-u3-i', value: 'anh-cccd-mat-truoc.png', note: 'Mặt trước', file: { id: 'dp1', name: 'anh-cccd-mat-truoc.png' } }],
    });
  }
  return fields;
}

/** Hồ sơ mẫu theo id người dùng. */
export const SEED_PROFILES: Readonly<Record<string, SeedProfileField[]>> = Object.fromEntries(
  SEED_USERS.map((seedUser, index) => [seedUser.id, seedProfileOf(seedUser.id, index + 1)]),
);
