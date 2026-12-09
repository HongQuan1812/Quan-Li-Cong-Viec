/* Test trường kiểu Tệp (6i, docs 08 mục Trường kiểu Tệp): tải lên, giá trị kiểu Tệp ở trang Tôi, tự điền / lấy từ trang Tôi cho nhóm theo định dạng, dung lượng,
   ai xem được tệp, tệp không còn dùng thì bị xóa. Cần database đã migrate và seed (Ảnh CCCD của Nguyễn Văn Khoa u3 ở nhóm Cộng tác viên t2).
   Nhóm, tài khoản thêm trong test thì xóa khi xong. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  FILE_MESSAGES,
  MEMBER_INFO_MESSAGES,
  MEMBER_INFO_RULE_MESSAGES,
  MemberInfoSheetSchema,
  MyProfileSchema,
  SaveInfoFieldResponseSchema,
  SourceFileSchema,
  TeamSchema,
  fileContentPath,
  memberInfoPath,
  profileValuePath,
  teamSettingsPath,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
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
   * Tải lên một tệp cho trường kiểu Tệp.
   * @param name  tên tệp
   * @param size  số byte
   * @returns     tệp vừa lưu
   */
  const upload = async (cookie: string, name: string, size = 8) =>
    SourceFileSchema.parse((await call(cookie, 'post', '/files/info').attach('file', Buffer.alloc(size, 1), name).expect(201)).body);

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

  it('trang Tôi: tải lên, giá trị kiểu Tệp, thay tệp thì tệp cũ bị xóa; người khác không xem được; dùng tệp của người khác 422', async () => {
    const me = await createTestUser(app, TEST_EMAIL_PREFIX);
    const stranger = await createTestUser(app, TEST_EMAIL_PREFIX);

    // Tải lên: sai định dạng 422; chưa lưu thì chỉ người tải lên xem được
    const wrong = await call(me.cookie, 'post', '/files/info').attach('file', Buffer.from('x'), 'thu-6i.exe').expect(422);
    expect(wrong.body.message).toBe(MEMBER_INFO_RULE_MESSAGES.fileType('PDF, Ảnh PNG, JPG, Word, Excel, Ghi âm'));
    const first = await upload(me.cookie, 'thu-6i-giay-to.pdf');
    await call(me.cookie, 'get', fileContentPath(first.id)).expect(200);
    await call(stranger.cookie, 'get', fileContentPath(first.id)).expect(404);

    // Thêm trường kèm tệp đầu tiên
    const created = MyProfileSchema.parse((await call(me.cookie, 'post', '/profile/me/fields').send({ label: 'Giấy tờ', kind: 'file', firstFileId: first.id }).expect(200)).body);
    const value = created.fields.at(-1)!.values[0]!;
    expect(value).toMatchObject({ value: 'thu-6i-giay-to.pdf', file: { id: first.id, name: 'thu-6i-giay-to.pdf' } });

    // Sửa nhãn, giữ tệp; thay tệp: tệp cũ bị xóa
    const relabeled = MyProfileSchema.parse((await call(me.cookie, 'put', profileValuePath(value.id)).send({ value: '', note: 'Bản scan' }).expect(200)).body);
    expect(relabeled.fields.at(-1)!.values[0]).toMatchObject({ note: 'Bản scan', file: { id: first.id } });
    const second = await upload(me.cookie, 'thu-6i-anh.png');
    await call(me.cookie, 'put', profileValuePath(value.id)).send({ value: '', note: '', fileId: second.id }).expect(200);
    expect(await fileExists(first.id)).toBe(false);

    // Tệp người khác tải lên: 422; thêm giá trị không có tệp: 422
    const strangers = await upload(stranger.cookie, 'thu-6i-nguoi-khac.pdf');
    const fieldId = created.fields.at(-1)!.id;
    const claimed = await call(me.cookie, 'post', `/profile/me/fields/${fieldId}/values`).send({ value: '', note: '', fileId: strangers.id }).expect(422);
    expect(claimed.body.message).toBe(FILE_MESSAGES.uploadGone);
    await call(me.cookie, 'post', `/profile/me/fields/${fieldId}/values`).send({ value: 'abc', note: '' }).expect(422);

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
    await call(member.cookie, 'post', `/teams/${teamId}/join`).send({ answers: {} }).expect(200);
    const myInfo = memberInfoPath('mine', { teamId });
    const save = (fileId: string) => call(member.cookie, 'put', myInfo).send({ answers: { [field.id]: { source: 'own', value: '', fileId } } });
    expect((await save((await upload(member.cookie, 'thu-6i-anh.png')).id).expect(422)).body.message).toBe(
      MEMBER_INFO_MESSAGES.fieldInvalid('Bằng cấp', MEMBER_INFO_RULE_MESSAGES.fileType('PDF')),
    );
    expect((await save((await upload(member.cookie, 'thu-6i-to.pdf', 1048577)).id).expect(422)).body.message).toBe(
      MEMBER_INFO_MESSAGES.fieldInvalid('Bằng cấp', MEMBER_INFO_RULE_MESSAGES.fileTooBig(1)),
    );

    // PDF hợp: lưu, lưu lại giữ tệp; chủ nhóm xem được tệp
    const degree = await upload(member.cookie, 'thu-6i-bang.pdf');
    const saved = MemberInfoSheetSchema.parse((await save(degree.id).expect(200)).body);
    expect(saved.answers[field.id]).toMatchObject({ value: 'thu-6i-bang.pdf', source: 'own', file: { id: degree.id } });
    await save(degree.id).expect(200);
    await call(owner.cookie, 'get', fileContentPath(degree.id)).expect(200);

    // Từ trang Tôi: tệp ảnh trong hồ sơ không hợp định dạng của trường
    const photo = await upload(member.cookie, 'thu-6i-anh-ho-so.png');
    const profile = MyProfileSchema.parse((await call(member.cookie, 'post', '/profile/me/fields').send({ label: 'Ảnh hồ sơ', kind: 'file', firstFileId: photo.id }).expect(200)).body);
    const photoValueId = profile.fields.at(-1)!.values[0]!.id;
    const unfit = await call(member.cookie, 'put', myInfo).send({ answers: { [field.id]: { source: 'profile', profileValueId: photoValueId } } }).expect(422);
    expect(unfit.body.message).toBe(MEMBER_INFO_MESSAGES.fieldInvalid('Bằng cấp', MEMBER_INFO_RULE_MESSAGES.fileType('PDF')));

    // Bỏ câu trả lời: tệp tự điền bị xóa
    await call(member.cookie, 'put', myInfo).send({ answers: {} }).expect(200);
    expect(await fileExists(degree.id)).toBe(false);
  });
});
