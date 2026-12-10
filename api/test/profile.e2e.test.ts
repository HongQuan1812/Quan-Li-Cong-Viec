/* Test nhóm API profile (hồ sơ Tôi). Cần database đã migrate và seed.
   Mỗi test dùng một tài khoản riêng tạo trong test (xóa khi xong), không đụng hồ sơ mẫu. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  PROFILE_FORM_PARTS,
  MyProfileSchema,
  PROFILE_FIELD_MESSAGES,
  PROFILE_MESSAGES,
  SessionSchema,
  VALIDATION_MESSAGES,
  type MyProfile,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { sendForm } from './send-form';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-ho-so-';

describe('profile', () => {
  let app: INestApplication;

  /**
   * Tạo một tài khoản mới (có hai trường cố định, SĐT 0911111111, CCCD 079204011111) rồi đăng nhập thử.
   * @returns  cookie và id tài khoản
   */
  const newUser = () => createTestUser(app, TEST_EMAIL_PREFIX, { phone: '0911111111', cccd: '079204011111' });

  /**
   * Gọi một API hồ sơ.
   * @returns  request Supertest đã gắn cookie
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put' | 'delete', path: string) =>
    request(app.getHttpServer())[method](`/api/profile/me${path}`).set('Cookie', cookie);

  /** Đọc body hồ sơ theo hợp đồng. */
  const profileOf = (body: unknown): MyProfile => MyProfileSchema.parse(body);

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('chưa đăng nhập 401', async () => {
    await request(app.getHttpServer()).get('/api/profile/me').expect(401);
  });

  it('hồ sơ mẫu của Lê Minh Anh: SĐT hai giá trị (chính là số cá nhân), CCCD che; Hiện thì ra số đầy đủ', async () => {
    const cookie = await loginAs(app, 'u1');
    const { fields } = profileOf((await call(cookie, 'get', '').expect(200)).body);
    expect(fields.map((field) => field.label)).toEqual(['Số điện thoại', 'CCCD', 'Ngày sinh', 'Địa chỉ thường trú']);
    expect(fields[0]!.values.map((value) => [value.value, value.note])).toEqual([['0911234567', 'Cá nhân'], ['02838291234', 'Cơ quan']]);
    expect(fields[1]!.values[0]).toMatchObject({ value: '••••••••0137', masked: true });
    const cccds = await call(cookie, 'get', '/cccds').expect(200);
    expect(cccds.body).toEqual({ values: { [fields[1]!.values[0]!.id]: '079204010137' } });
  });

  it('đổi họ tên: trả phiên mới; một chữ thì 422', async () => {
    const { cookie } = await newUser();
    const saved = await call(cookie, 'put', '/name').send({ name: '  Lê   Hồng Quân ' }).expect(200);
    expect(SessionSchema.parse(saved.body).user.name).toBe('Lê Hồng Quân');
    const invalid = await call(cookie, 'put', '/name').send({ name: 'Quân' }).expect(422);
    expect(invalid.body.message).toBe(VALIDATION_MESSAGES.fullName);
  });

  it('Bổ sung thông tin: lưu họ tên, SĐT, CCCD thành giá trị chính, đánh dấu đã bổ sung; bỏ trống thì giữ giá trị cũ; sai dạng 422', async () => {
    const { cookie, userId } = await newUser();
    const prisma = app.get(PrismaService);
    await prisma.user.update({ where: { id: userId }, data: { completed: false } });
    const before = await request(app.getHttpServer()).get('/api/auth/me').set('Cookie', cookie).expect(200);
    expect(SessionSchema.parse(before.body).profileCompleted).toBe(false);

    // Họ tên, SĐT mới; CCCD bỏ trống: giữ số Admin đã nhập
    const saved = await call(cookie, 'put', '/onboarding').send({ name: ' Trần   Thu Hà ', cccd: '', phone: '0987.654.321' }).expect(200);
    expect(SessionSchema.parse(saved.body)).toMatchObject({ user: { name: 'Trần Thu Hà' }, profileCompleted: true });
    const cccds = Object.values((await call(cookie, 'get', '/cccds').expect(200)).body.values);
    expect(cccds).toEqual(['079204011111']);
    const { fields } = profileOf((await call(cookie, 'get', '').expect(200)).body);
    expect(fields[0]!.values[0]!.value).toBe('0987654321');

    // Sai dạng: không lưu gì
    const invalid = await call(cookie, 'put', '/onboarding').send({ name: 'Hà', cccd: '123', phone: '' }).expect(422);
    expect(invalid.body.message).toBeTruthy();
  });

  it('thêm trường: kèm giá trị đầu tiên; tên trùng (cùng ý) 422; giá trị sai kiểu 422; trường Tệp chưa có tệp thì chưa có giá trị', async () => {
    const { cookie } = await newUser();
    const added = profileOf((await sendForm(call(cookie, 'post', '/fields'), PROFILE_FORM_PARTS.request, { label: 'Số tài khoản', kind: 'number', firstValue: '0071 000.123' }).expect(200)).body);
    expect(added.fields.at(-1)).toMatchObject({ label: 'Số tài khoản', kind: 'number', fixedKey: null, values: [{ value: '0071000123', note: '' }] });

    const duplicate = await sendForm(call(cookie, 'post', '/fields'), PROFILE_FORM_PARTS.request, { label: 'SĐT', kind: 'phone' }).expect(422);
    expect(duplicate.body.message).toBe(PROFILE_FIELD_MESSAGES.duplicateLabel);
    const wrongValue = await sendForm(call(cookie, 'post', '/fields'), PROFILE_FORM_PARTS.request, { label: 'Email công việc', kind: 'email', firstValue: 'khong-phai-email' }).expect(422);
    expect(wrongValue.body.message).toBe(VALIDATION_MESSAGES.email);
    const fileKind = profileOf((await sendForm(call(cookie, 'post', '/fields'), PROFILE_FORM_PARTS.request, { label: 'Ảnh', kind: 'file' }).expect(200)).body);
    expect(fileKind.fields.at(-1)).toMatchObject({ label: 'Ảnh', kind: 'file', values: [] });
  });

  it('sửa trường: đổi tên được; đã có giá trị thì không đổi kiểu; trường cố định không đổi tên, không xóa', async () => {
    const { cookie } = await newUser();
    const created = profileOf((await sendForm(call(cookie, 'post', '/fields'), PROFILE_FORM_PARTS.request, { label: 'Biệt danh', kind: 'text', firstValue: 'Quân' }).expect(200)).body);
    const nickname = created.fields.at(-1)!;
    const phone = created.fields.find((field) => field.fixedKey === 'phone')!;

    const renamed = profileOf((await call(cookie, 'put', `/fields/${nickname.id}`).send({ label: 'Tên gọi', kind: 'text' }).expect(200)).body);
    expect(renamed.fields.at(-1)!.label).toBe('Tên gọi');
    expect((await call(cookie, 'put', `/fields/${nickname.id}`).send({ label: 'Tên gọi', kind: 'long' }).expect(422)).body.message).toBe(PROFILE_FIELD_MESSAGES.kindLocked);
    expect((await call(cookie, 'put', `/fields/${phone.id}`).send({ label: 'Điện thoại', kind: 'phone' }).expect(422)).body.message).toBe(PROFILE_FIELD_MESSAGES.fixedField);
    expect((await call(cookie, 'delete', `/fields/${phone.id}`).expect(422)).body.message).toBe(PROFILE_FIELD_MESSAGES.fixedField);

    const deleted = profileOf((await call(cookie, 'delete', `/fields/${nickname.id}`).expect(200)).body);
    expect(deleted.fields.map((field) => field.label)).toEqual(['Số điện thoại', 'CCCD']);
  });

  it('giá trị: thêm, sửa, đặt chính, xóa giá trị chính thì giá trị kế tiếp thành chính; CCCD sai luật 422', async () => {
    const { cookie } = await newUser();
    const start = profileOf((await call(cookie, 'get', '').expect(200)).body);
    const phone = start.fields.find((field) => field.fixedKey === 'phone')!;
    const cccd = start.fields.find((field) => field.fixedKey === 'cccd')!;
    const phoneValues = (profile: MyProfile) => profile.fields.find((field) => field.id === phone.id)!.values;

    const added = profileOf((await sendForm(call(cookie, 'post', `/fields/${phone.id}/values`), PROFILE_FORM_PARTS.request, { value: '028 3829 1234', note: 'Cơ quan' }).expect(200)).body);
    const officeId = phoneValues(added)[1]!.id;
    expect(phoneValues(added).map((value) => value.value)).toEqual(['0911111111', '02838291234']);

    const edited = profileOf((await sendForm(call(cookie, 'put', `/values/${officeId}`), PROFILE_FORM_PARTS.request, { value: '02838299999', note: 'Phòng' }).expect(200)).body);
    expect(phoneValues(edited)[1]).toMatchObject({ value: '02838299999', note: 'Phòng' });

    const main = profileOf((await call(cookie, 'post', `/values/${officeId}/main`).expect(200)).body);
    expect(phoneValues(main).map((value) => value.id)[0]).toBe(officeId);

    const afterDelete = profileOf((await call(cookie, 'delete', `/values/${officeId}`).expect(200)).body);
    expect(phoneValues(afterDelete).map((value) => value.value)).toEqual(['0911111111']);

    const wrongCccd = await sendForm(call(cookie, 'post', `/fields/${cccd.id}/values`), PROFILE_FORM_PARTS.request, { value: '123' }).expect(422);
    expect(wrongCccd.body.message).toBe(VALIDATION_MESSAGES.cccd);
  });

  it('trường, giá trị của người khác coi như không có (404)', async () => {
    const { cookie } = await newUser();
    expect((await call(cookie, 'put', '/fields/f-u1-dob').send({ label: 'Ngày sinh', kind: 'date' }).expect(404)).body.message).toBe(PROFILE_MESSAGES[404]);
    await call(cookie, 'delete', '/values/v-u1-p2').expect(404);
    await call(cookie, 'post', '/values/v-u1-p2/main').expect(404);
  });
});
