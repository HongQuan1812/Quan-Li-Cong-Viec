/* Test nhóm API member-info (điền thông tin cho nhóm, xem thông tin thành viên) và chỗ khác dùng thông tin thành viên:
   tham gia kèm thông tin, trường đã điền của mình ở nhóm, cột Thông tin của bảng thành viên, khóa đổi kiểu trường, nhóm đang dùng giá trị ở hồ sơ.
   Cần database đã migrate và seed. Nhóm mẫu chỉ đọc; thêm, sửa thử trên nhóm do tài khoản test tạo (xóa khi xong). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  MEMBER_INFO_FORM_PARTS,
  MEMBER_INFO_MESSAGES,
  MEMBER_INFO_RULE_MESSAGES,
  MyProfileSchema,
  MemberInfoSheetSchema,
  SaveInfoFieldResponseSchema,
  TEAM_SETTINGS_MESSAGES,
  TeamMembersResponseSchema,
  TeamSchema,
  VALIDATION_MESSAGES,
  memberInfoPath,
  memberPath,
  teamSettingsPath,
  type MemberInfoSheet,
  type Team,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { sendForm } from './send-form';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-thong-tin-';

describe('member-info', () => {
  let app: INestApplication;

  /**
   * Gọi một API dưới /api.
   * @returns  request Supertest đã gắn cookie
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put' | 'delete', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Đọc lại một nhóm.
   * @returns  nhóm đã kiểm schema
   */
  const readTeam = async (cookie: string, teamId: string): Promise<Team> => TeamSchema.parse((await call(cookie, 'get', `/teams/${teamId}`).expect(200)).body);

  /**
   * Đọc thông tin của mình cho nhóm.
   * @returns  thông tin đã kiểm schema
   */
  const readMine = async (cookie: string, teamId: string): Promise<MemberInfoSheet> =>
    MemberInfoSheetSchema.parse((await call(cookie, 'get', memberInfoPath('mine', { teamId })).expect(200)).body);

  /**
   * Tạo nhóm công khai (chủ nhóm: Trưởng nhóm) có hai trường: SĐT (bắt buộc), Cỡ áo (Chọn một, không bắt buộc).
   * @returns  nhóm, chủ nhóm, id hai trường
   */
  async function createTeamWithFields(approveIn = false) {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const team = TeamSchema.parse(
      (
        await call(owner.cookie, 'post', '/teams')
          .send({ name: 'Nhóm thông tin', tag: `I${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn, approveOut: false })
          .expect(201)
      ).body,
    );
    const fieldsPath = teamSettingsPath('infoFields', { teamId: team.id });
    const blank = { help: '', placeholder: '', options: [] };
    const phone = SaveInfoFieldResponseSchema.parse(
      (await call(owner.cookie, 'post', fieldsPath).send({ ...blank, label: 'SĐT', kind: 'phone', required: true }).expect(201)).body,
    );
    // Chủ nhóm chưa điền: thêm trường bắt buộc thì báo 1 thành viên thiếu
    expect(phone.missingMemberCount).toBe(1);
    const size = SaveInfoFieldResponseSchema.parse(
      (await call(owner.cookie, 'post', fieldsPath).send({ ...blank, label: 'Cỡ áo', kind: 'choice', required: false, options: ['S', 'M'] }).expect(201)).body,
    );
    return { team, owner, phoneFieldId: phone.field.id, sizeFieldId: size.field.id };
  }

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('dữ liệu mẫu: Lê Minh Anh ở Cộng tác viên lấy từ trang Tôi, thiếu Số tài khoản; trang Tôi ghi nhóm đang dùng', async () => {
    const cookie = await loginAs(app, 'u1');
    const sheet = await readMine(cookie, 't2');
    expect(sheet.answers['t2-tf1']).toMatchObject({ value: '0911234567', source: 'profile', profileFieldLabel: 'Số điện thoại', note: 'Cá nhân' });
    // CCCD từ hồ sơ: che như trang Tôi
    expect(sheet.answers['t2-tf2']).toMatchObject({ masked: true, source: 'profile' });
    expect(sheet.answers['t2-tf4']).toBeUndefined();
    expect((await readTeam(cookie, 't2')).myAnsweredFieldIds).toEqual(['t2-tf1', 't2-tf2', 't2-tf3']);

    const profile = MyProfileSchema.parse((await call(cookie, 'get', '/profile/me').expect(200)).body);
    const birthday = profile.fields.find((field) => field.label === 'Ngày sinh')!.values[0]!;
    expect(birthday.usedBy.map((use) => use.teamName)).toEqual(['Phòng Đào tạo', 'Cộng tác viên']);
  });

  it('tham gia: gợi ý từ trang Tôi; thiếu trường bắt buộc thì 422; đủ thì vào, câu trả lời lưu theo', async () => {
    const { team, owner, phoneFieldId, sizeFieldId } = await createTeamWithFields();
    const joiner = await createTestUser(app, TEST_EMAIL_PREFIX, { phone: '0911222333' });

    // Người ngoài nhóm công khai xem được các trường để điền, kèm gợi ý SĐT (hồ sơ chỉ có một trường Số điện thoại)
    const before = await readMine(joiner.cookie, team.id);
    expect(before.fields.map((field) => field.label)).toEqual(['SĐT', 'Cỡ áo']);
    const phoneSuggestion = before.suggestions[phoneFieldId]!;
    expect(phoneSuggestion.profileFieldId).toBe(`f-${joiner.userId}-phone`);

    // Thiếu SĐT: 422; Cỡ áo không có trong lựa chọn: 422
    expect((await sendForm(call(joiner.cookie, 'post', `/teams/${team.id}/join`), MEMBER_INFO_FORM_PARTS.request, { answers: {} }).expect(422)).body.message).toBe(MEMBER_INFO_MESSAGES.missingRequired(['SĐT']));
    const withPhone = { [phoneFieldId]: { source: 'profile', profileValueId: phoneSuggestion.profileValueId } };
    expect(
      (await sendForm(call(joiner.cookie, 'post', `/teams/${team.id}/join`), MEMBER_INFO_FORM_PARTS.request, { answers: { ...withPhone, [sizeFieldId]: { source: 'own', value: 'XL' } } }).expect(422)).body.message,
    ).toBe(MEMBER_INFO_MESSAGES.fieldInvalid('Cỡ áo', MEMBER_INFO_RULE_MESSAGES.chooseOption));

    // Đủ: vào luôn (nhóm không duyệt lúc vào); trường đã điền ghi ở nhóm
    await sendForm(call(joiner.cookie, 'post', `/teams/${team.id}/join`), MEMBER_INFO_FORM_PARTS.request, { answers: { ...withPhone, [sizeFieldId]: { source: 'own', value: 'M' } } }).expect(200);
    expect((await readTeam(joiner.cookie, team.id)).myAnsweredFieldIds).toEqual([phoneFieldId, sizeFieldId]);

    // Bảng thành viên của chủ nhóm (có quyền Xem thông tin thành viên): chủ nhóm thiếu 1, người vào đủ
    const page = TeamMembersResponseSchema.parse((await call(owner.cookie, 'get', memberPath('list', { teamId: team.id })).expect(200)).body);
    expect(Object.fromEntries(page.members.map((member) => [member.id, member.missingInfo]))).toEqual({ [owner.userId]: 1, [joiner.userId]: 0 });
    // Lọc, sắp xếp theo cột Thông tin (database tính cùng luật với missingInfo)
    const listIds = async (params: Record<string, string>) =>
      TeamMembersResponseSchema.parse((await call(owner.cookie, 'get', `${memberPath('list', { teamId: team.id })}?${new URLSearchParams(params)}`).expect(200)).body).members.map(
        (member) => member.id,
      );
    const infoIs = (value: string) => JSON.stringify({ join: 'and', children: [{ fieldKey: 'info', operator: 'equals', value, from: '', to: '' }] });
    expect(await listIds({ filters: infoIs('miss') })).toEqual([owner.userId]);
    expect(await listIds({ filters: infoIs('ok') })).toEqual([joiner.userId]);
    expect(await listIds({ sort: 'info:asc' })).toEqual([joiner.userId, owner.userId]);
    // Người vào không có quyền đó: cột trống
    const joinerPage = TeamMembersResponseSchema.parse((await call(joiner.cookie, 'get', memberPath('list', { teamId: team.id })).expect(200)).body);
    expect(joinerPage.members.every((member) => member.missingInfo === null)).toBe(true);
  });

  it('lưu thông tin của mình; xem thông tin người khác theo quyền, không lộ nguồn; khóa đổi kiểu; xóa giá trị ở hồ sơ thì nhóm thành thiếu; rời nhóm thì xóa', async () => {
    const { team, owner, phoneFieldId, sizeFieldId } = await createTeamWithFields();
    const joiner = await createTestUser(app, TEST_EMAIL_PREFIX, { phone: '0911222333' });
    const suggestion = (await readMine(joiner.cookie, team.id)).suggestions[phoneFieldId]!;
    await sendForm(call(joiner.cookie, 'post', `/teams/${team.id}/join`), MEMBER_INFO_FORM_PARTS.request, { answers: { [phoneFieldId]: { source: 'profile', profileValueId: suggestion.profileValueId } } }).expect(200);
    const minePath = memberInfoPath('mine', { teamId: team.id });

    // Lưu: tự điền sai kiểu thì 422 kèm tên trường; giá trị không phải của mình thì 422; đúng thì lưu
    expect((await sendForm(call(owner.cookie, 'put', minePath), MEMBER_INFO_FORM_PARTS.request, { answers: { [phoneFieldId]: { source: 'own', value: '123' } } }).expect(422)).body.message).toBe(
      MEMBER_INFO_MESSAGES.fieldInvalid('SĐT', VALIDATION_MESSAGES.phone),
    );
    expect(
      (await sendForm(call(owner.cookie, 'put', minePath), MEMBER_INFO_FORM_PARTS.request, { answers: { [phoneFieldId]: { source: 'profile', profileValueId: suggestion.profileValueId } } }).expect(422)).body.message,
    ).toBe(MEMBER_INFO_MESSAGES.valueNotFound);
    const saved = MemberInfoSheetSchema.parse(
      (await sendForm(call(owner.cookie, 'put', minePath), MEMBER_INFO_FORM_PARTS.request, { answers: { [phoneFieldId]: { source: 'own', value: '0901 234 567' }, [sizeFieldId]: { source: 'own', value: 'S' } } }).expect(200)).body,
    );
    expect(saved.answers[phoneFieldId]).toMatchObject({ value: '0901234567', source: 'own', profileValueId: null });

    // Xem thông tin người khác: người vào không có quyền (403); chủ nhóm xem được, không thấy nguồn
    const ownerInfoPath = memberInfoPath('member', { teamId: team.id, userId: owner.userId });
    expect((await call(joiner.cookie, 'get', ownerInfoPath).expect(403)).body.message).toBe(MEMBER_INFO_MESSAGES.forbidden);
    const joinerSheet = MemberInfoSheetSchema.parse((await call(owner.cookie, 'get', memberInfoPath('member', { teamId: team.id, userId: joiner.userId })).expect(200)).body);
    expect(joinerSheet.answers[phoneFieldId]).toMatchObject({ value: '0911222333', source: null, profileValueId: null });
    await call(owner.cookie, 'get', memberInfoPath('member', { teamId: team.id, userId: 'khong-co' })).expect(404);

    // Đổi kiểu trường đã có người điền: 422; giữ kiểu thì sửa được
    const phonePath = teamSettingsPath('infoField', { teamId: team.id, fieldId: phoneFieldId });
    expect((await call(owner.cookie, 'put', phonePath).send({ label: 'SĐT', kind: 'text', required: true, help: '', placeholder: '', options: [] }).expect(422)).body.message).toBe(
      TEAM_SETTINGS_MESSAGES.kindLocked(2),
    );
    await call(owner.cookie, 'put', phonePath).send({ label: 'Điện thoại', kind: 'phone', required: true, help: '', placeholder: '', options: [] }).expect(200);

    // Xóa giá trị đang dùng ở hồ sơ: nhóm thành thiếu
    await call(joiner.cookie, 'delete', `/profile/me/values/${suggestion.profileValueId}`).expect(200);
    expect((await readTeam(joiner.cookie, team.id)).myAnsweredFieldIds).toEqual([]);

    // Rời nhóm: câu trả lời xóa theo
    await sendForm(call(owner.cookie, 'put', minePath), MEMBER_INFO_FORM_PARTS.request, { answers: { [phoneFieldId]: { source: 'own', value: '0901234567' } } }).expect(200);
    const joinerAnswers = () => app.get(PrismaService).memberInfo.count({ where: { teamId: team.id, userId: joiner.userId } });
    await sendForm(call(joiner.cookie, 'put', minePath), MEMBER_INFO_FORM_PARTS.request, { answers: { [phoneFieldId]: { source: 'own', value: '0911222333' } } }).expect(200);
    expect(await joinerAnswers()).toBe(1);
    await call(joiner.cookie, 'post', `/teams/${team.id}/leave`).expect(200);
    expect(await joinerAnswers()).toBe(0);
  });

  it('người xin vào: thông tin gửi kèm yêu cầu, người duyệt xem được; từ chối thì xóa', async () => {
    const { team, owner, phoneFieldId } = await createTeamWithFields(true);
    const joiner = await createTestUser(app, TEST_EMAIL_PREFIX);
    expect(
      (await sendForm(call(joiner.cookie, 'post', `/teams/${team.id}/join`), MEMBER_INFO_FORM_PARTS.request, { answers: { [phoneFieldId]: { source: 'own', value: '0933444555' } } }).expect(200)).body.status,
    ).toBe('pending');

    // Người duyệt xem thông tin người xin vào
    const sheet = MemberInfoSheetSchema.parse((await call(owner.cookie, 'get', memberInfoPath('member', { teamId: team.id, userId: joiner.userId })).expect(200)).body);
    expect(sheet.answers[phoneFieldId]?.value).toBe('0933444555');

    // Từ chối: thông tin gửi kèm xóa theo
    const { requests } = (await call(owner.cookie, 'get', `/teams/${team.id}/requests`).expect(200)).body as { requests: { id: string }[] };
    await call(owner.cookie, 'delete', `/teams/${team.id}/requests/${requests[0]!.id}`).expect(204);
    expect(await app.get(PrismaService).memberInfo.count({ where: { teamId: team.id, userId: joiner.userId } })).toBe(0);
  });
});
