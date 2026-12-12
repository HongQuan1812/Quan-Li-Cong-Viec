/* Test trường kiểu Tệp (6i, docs 08 mục Trường kiểu Tệp): tệp gửi cùng lúc lưu (multipart), giá trị kiểu Tệp ở trang Tôi, tự điền / lấy từ trang Tôi cho nhóm theo định dạng, dung lượng,
   ai xem được tệp, tệp không còn dùng thì bị xóa. Cần database đã migrate và seed (Ảnh CCCD của Nguyễn Văn Khoa u3 ở nhóm Cộng tác viên t2).
   Nhóm, tài khoản thêm trong test thì xóa khi xong. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  MEMBER_INFO_FORM_PARTS,
  MEMBER_INFO_MESSAGES,
  MEMBER_INFO_RULE_MESSAGES,
  MemberInfoSheetSchema,
  MyProfileSchema,
  PROFILE_FIELD_MESSAGES,
  PROFILE_FORM_PARTS,
  SaveInfoFieldResponseSchema,
  TeamSchema,
  fileContentPath,
  memberInfoFilePart,
  memberInfoPath,
  profileValuePath,
  teamSettingsPath,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { sendForm, type FormFile } from './send-form';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Đầu email của các tài khoản test trong tệp này. */
const TEST_EMAIL_PREFIX = 'test-6i-';

describe('info-files', () => {
  let app: INestApplication;

  /**
   * Gọi một API dưới /api.
   * @returns  request Supertest đã gắn cookie
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put' | 'delete', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Gửi thêm trường, thêm / sửa giá trị ở trang Tôi (multipart), kèm tệp nếu có.
   * @param file  [tên tệp, số byte]; không gửi tệp: undefined
   * @returns     request Supertest
   */
  const sendProfile = (cookie: string, method: 'post' | 'put', path: string, json: unknown, file?: readonly [string, number]) =>
    sendForm(call(cookie, method, path), PROFILE_FORM_PARTS.request, json, file ? [[PROFILE_FORM_PARTS.file, file[0], Buffer.alloc(file[1], 1)]] : []);

  /** Số dòng tệp tên bắt đầu bằng thu-6i- (đếm tệp đã lưu). */
  const testFileCount = () => app.get(PrismaService).fileObject.count({ where: { name: { startsWith: 'thu-6i-' } } });

  /** Dòng tệp còn trong database không. */
  const fileExists = async (fileId: string) => !!(await app.get(PrismaService).fileObject.findUnique({ where: { id: fileId } }));

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.get(PrismaService).fileObject.deleteMany({ where: { name: { startsWith: 'thu-6i-' } } });
    await app.close();
  });

  it('seed: Ảnh CCCD của Nguyễn Văn Khoa ở Cộng tác viên; người quản lí xem được tệp, Cộng tác viên khác và người ngoài nhóm thì 404', async () => {
    const manager = await loginAs(app, 'u1');
    const sheet = MemberInfoSheetSchema.parse((await call(manager, 'get', memberInfoPath('member', { teamId: 't2', userId: 'u3' })).expect(200)).body);
    const field = sheet.fields.find((candidate) => candidate.label === 'Ảnh CCCD')!;
    expect(field).toMatchObject({ kind: 'file', accept: ['pdf', 'image'], maxMB: 10 });
    const file = sheet.answers[field.id]!.file!;
    expect(file).toMatchObject({ name: 'anh-cccd-mat-truoc.png', missing: false });

    const content = await call(manager, 'get', fileContentPath(file.id)).expect(200);
    expect(content.headers['content-type']).toContain('image/png');
    await call(await loginAs(app, 'u3'), 'get', fileContentPath(file.id)).expect(200);
    await call(await loginAs(app, 'u7'), 'get', fileContentPath(file.id)).expect(404);
    await call(await loginAs(app, 'u5'), 'get', fileContentPath(file.id)).expect(404);
  });

  it('trang Tôi: tệp gửi cùng lúc lưu, giá trị kiểu Tệp, thay tệp thì tệp cũ bị xóa; người khác không xem được; lưu không được thì không giữ tệp', async () => {
    const me = await createTestUser(app, TEST_EMAIL_PREFIX);
    const stranger = await createTestUser(app, TEST_EMAIL_PREFIX);

    // Thêm trường kèm tệp sai định dạng: 422, không lưu tệp nào
    const before = await testFileCount();
    const wrong = await sendProfile(me.cookie, 'post', '/profile/me/fields', { label: 'Giấy tờ', kind: 'file' }, ['thu-6i.exe', 1]).expect(422);
    expect(wrong.body.message).toBe(MEMBER_INFO_RULE_MESSAGES.fileType('PDF, Ảnh PNG, JPG, Word, Excel, Ghi âm, Video'));
    expect(await testFileCount()).toBe(before);

    // Thêm trường kèm tệp đầu tiên; chính chủ xem được, người khác 404
    const created = MyProfileSchema.parse((await sendProfile(me.cookie, 'post', '/profile/me/fields', { label: 'Giấy tờ', kind: 'file' }, ['thu-6i-giay-to.pdf', 8]).expect(200)).body);
    const value = created.fields.at(-1)!.values[0]!;
    expect(value).toMatchObject({ value: 'thu-6i-giay-to.pdf', file: { name: 'thu-6i-giay-to.pdf' } });
    const first = value.file!;
    await call(me.cookie, 'get', fileContentPath(first.id)).expect(200);
    await call(stranger.cookie, 'get', fileContentPath(first.id)).expect(404);

    // Sửa nhãn, không gửi tệp: giữ tệp; thay tệp: tệp cũ bị xóa
    const relabeled = MyProfileSchema.parse((await sendProfile(me.cookie, 'put', profileValuePath(value.id), { value: '', note: 'Bản scan' }).expect(200)).body);
    expect(relabeled.fields.at(-1)!.values[0]).toMatchObject({ note: 'Bản scan', file: { id: first.id } });
    const replaced = MyProfileSchema.parse((await sendProfile(me.cookie, 'put', profileValuePath(value.id), { value: '', note: '' }, ['thu-6i-anh.png', 8]).expect(200)).body);
    const second = replaced.fields.at(-1)!.values[0]!.file!;
    expect(second.name).toBe('thu-6i-anh.png');
    expect(await fileExists(first.id)).toBe(false);

    // Thêm giá trị không có tệp: 422
    const fieldId = created.fields.at(-1)!.id;
    const missing = await sendProfile(me.cookie, 'post', `/profile/me/fields/${fieldId}/values`, { value: 'abc', note: '' }).expect(422);
    expect(missing.body.message).toBe(PROFILE_FIELD_MESSAGES.fileRequired);

    // Xóa giá trị: tệp bị xóa
    await call(me.cookie, 'delete', profileValuePath(value.id)).expect(200);
    expect(await fileExists(second.id)).toBe(false);
  });

  it('điền cho nhóm: tự điền theo định dạng, dung lượng của trường; lấy từ trang Tôi phải hợp; người có quyền xem thông tin xem được tệp; bỏ câu thì tệp bị xóa', async () => {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const teamId = TeamSchema.parse(
      (await call(owner.cookie, 'post', '/teams').send({ name: 'Nhóm thử 6i', tag: `I${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false }).expect(201)).body,
    ).id;
    const field = SaveInfoFieldResponseSchema.parse(
      (
        await call(owner.cookie, 'post', teamSettingsPath('infoFields', { teamId }))
          .send({ label: 'Bằng cấp', kind: 'file', required: false, help: '', placeholder: 'bỏ', options: ['bỏ'], accept: ['pdf'], maxMB: 1 })
          .expect(201)
      ).body,
    ).field;
    expect(field).toMatchObject({ accept: ['pdf'], maxMB: 1, placeholder: '', options: [] });

    // Thành viên mới vào nhóm công khai, tự điền: ảnh (sai định dạng), PDF quá 1 MB → 422
    const member = await createTestUser(app, TEST_EMAIL_PREFIX);
    await sendForm(call(member.cookie, 'post', `/teams/${teamId}/join`), MEMBER_INFO_FORM_PARTS.request, { answers: {} }).expect(200);
    const myInfo = memberInfoPath('mine', { teamId });
    const ownFile = { answers: { [field.id]: { source: 'own', value: '' } } };
    const save = (file?: readonly [string, number]) => {
      const files: FormFile[] = file ? [[memberInfoFilePart(field.id), file[0], Buffer.alloc(file[1], 1)]] : [];
      return sendForm(call(member.cookie, 'put', myInfo), MEMBER_INFO_FORM_PARTS.request, ownFile, files);
    };
    const before = await testFileCount();
    expect((await save(['thu-6i-anh.png', 8]).expect(422)).body.message).toBe(MEMBER_INFO_MESSAGES.fieldInvalid('Bằng cấp', MEMBER_INFO_RULE_MESSAGES.fileType('PDF')));
    expect((await save(['thu-6i-to.pdf', 1048577]).expect(422)).body.message).toBe(MEMBER_INFO_MESSAGES.fieldInvalid('Bằng cấp', MEMBER_INFO_RULE_MESSAGES.fileTooBig(1)));
    expect(await testFileCount()).toBe(before);

    // PDF hợp: lưu; lưu lại không gửi tệp thì giữ tệp; chủ nhóm xem được tệp
    const saved = MemberInfoSheetSchema.parse((await save(['thu-6i-bang.pdf', 8]).expect(200)).body);
    expect(saved.answers[field.id]).toMatchObject({ value: 'thu-6i-bang.pdf', source: 'own', file: { name: 'thu-6i-bang.pdf' } });
    const degree = saved.answers[field.id]!.file!;
    const kept = MemberInfoSheetSchema.parse((await save().expect(200)).body);
    expect(kept.answers[field.id]!.file!.id).toBe(degree.id);
    await call(owner.cookie, 'get', fileContentPath(degree.id)).expect(200);

    // Từ trang Tôi: tệp ảnh trong hồ sơ không hợp định dạng của trường
    const profile = MyProfileSchema.parse((await sendProfile(member.cookie, 'post', '/profile/me/fields', { label: 'Ảnh hồ sơ', kind: 'file' }, ['thu-6i-anh-ho-so.png', 8]).expect(200)).body);
    const photoValueId = profile.fields.at(-1)!.values[0]!.id;
    const unfit = await sendForm(call(member.cookie, 'put', myInfo), MEMBER_INFO_FORM_PARTS.request, { answers: { [field.id]: { source: 'profile', profileValueId: photoValueId } } }).expect(422);
    expect(unfit.body.message).toBe(MEMBER_INFO_MESSAGES.fieldInvalid('Bằng cấp', MEMBER_INFO_RULE_MESSAGES.fileType('PDF')));

    // Bỏ câu trả lời: tệp tự điền bị xóa
    await sendForm(call(member.cookie, 'put', myInfo), MEMBER_INFO_FORM_PARTS.request, { answers: {} }).expect(200);
    expect(await fileExists(degree.id)).toBe(false);
  });
});
