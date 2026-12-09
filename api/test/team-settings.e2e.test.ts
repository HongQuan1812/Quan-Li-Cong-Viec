/* Test nhóm API team-settings (thẻ Thiết lập): vai trò, thông tin thành viên phải cung cấp. Cần database đã migrate và seed (nhóm mẫu t1–t4).
   Nhóm mẫu chỉ đọc; thêm, sửa, xóa thử trên nhóm do tài khoản test tạo (xóa khi xong). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  INFO_FIELD_RULE_MESSAGES,
  ROLE_RULE_MESSAGES,
  TEAM_PERMISSION_MESSAGES,
  TEAM_SETTINGS_MESSAGES,
  SaveInfoFieldResponseSchema,
  TeamRoleSchema,
  TeamSchema,
  teamSettingsPath,
  type Team,
} from '@qlcv/shared';
import { createTestApp } from './create-test-app';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-thiet-lap-';

describe('team-settings', () => {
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
   * Tạo nhóm mới (chủ nhóm: Trưởng nhóm) và cho một người vào (Thành viên).
   * @returns  nhóm, chủ nhóm, người vào
   */
  async function createTeamWithMember() {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const joiner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const team = TeamSchema.parse(
      (
        await call(owner.cookie, 'post', '/teams')
          .send({ name: 'Nhóm thiết lập', tag: `T${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false })
          .expect(201)
      ).body,
    );
    await call(joiner.cookie, 'post', `/teams/${team.id}/join`).expect(200);
    return { team, owner, joiner };
  }

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('nhóm mẫu: vai trò kèm số người, trường thông tin theo thứ tự; mọi thành viên xem được', async () => {
    const team = await readTeam(await loginAs(app, 'u4'), 't1');
    expect(team.roles.map((role) => [role.name, role.memberCount])).toEqual([
      ['Trưởng phòng', 2],
      ['Người phê duyệt', 1],
      ['Chuyên viên', 11],
    ]);
    expect(team.infoFields.map((field) => [field.label, field.kind, field.required])).toEqual([
      ['Số điện thoại', 'phone', true],
      ['Ngày sinh', 'date', false],
    ]);
    const collaborators = await readTeam(await loginAs(app, 'u3'), 't2');
    expect(collaborators.infoFields.find((field) => field.kind === 'choice')?.options).toEqual(['S', 'M', 'L', 'XL']);
  });

  it('vai trò: thêm, sửa, xóa; tên không trùng; giữ người quản lí; không xóa vai trò còn người, vai trò cuối cùng', async () => {
    const { team, owner, joiner } = await createTeamWithMember();
    const [leaderRole, memberRole] = team.roles;
    const rolesPath = teamSettingsPath('roles', { teamId: team.id });
    const rolePath = (roleId: string) => teamSettingsPath('role', { teamId: team.id, roleId });

    // Không có quyền Sửa thiết lập: 403
    expect((await call(joiner.cookie, 'post', rolesPath).send({ name: 'Phó nhóm', permissions: [] }).expect(403)).body.message).toBe(TEAM_PERMISSION_MESSAGES.settings);

    // Thêm: đứng cuối; tên trùng (khác hoa thường) thì 422; tên trống thì 422
    const deputy = TeamRoleSchema.parse((await call(owner.cookie, 'post', rolesPath).send({ name: 'Phó nhóm', permissions: ['invite', 'invite'] }).expect(201)).body);
    expect(deputy).toMatchObject({ name: 'Phó nhóm', permissions: ['invite'], memberCount: 0 });
    expect((await call(owner.cookie, 'post', rolesPath).send({ name: ' phó NHÓM ', permissions: [] }).expect(422)).body.message).toBe(ROLE_RULE_MESSAGES.nameTaken);
    expect((await call(owner.cookie, 'post', rolesPath).send({ name: '  ', permissions: [] }).expect(422)).body.message).toBe(ROLE_RULE_MESSAGES.nameRequired);
    expect((await readTeam(owner.cookie, team.id)).roles.map((role) => role.name)).toEqual(['Trưởng nhóm', 'Thành viên', 'Phó nhóm']);

    // Sửa: bỏ Quản lí nhóm ở vai trò quản lí duy nhất có người thì 422; đổi tên trùng vai trò khác thì 422; vai trò lạ 404
    expect((await call(owner.cookie, 'put', rolePath(leaderRole!.id)).send({ name: 'Trưởng nhóm', permissions: ['invite'] }).expect(422)).body.message).toBe(
      TEAM_SETTINGS_MESSAGES.lastManager,
    );
    expect((await call(owner.cookie, 'put', rolePath(deputy.id)).send({ name: 'thành viên', permissions: [] }).expect(422)).body.message).toBe(ROLE_RULE_MESSAGES.nameTaken);
    expect((await call(owner.cookie, 'put', rolePath('khong-co')).send({ name: 'X', permissions: [] }).expect(404)).body.message).toBe(TEAM_SETTINGS_MESSAGES.roleNotFound);

    // Có vai trò quản lí khác có người thì bỏ được: cho Thành viên quyền Quản lí nhóm, rồi bỏ khỏi Trưởng nhóm
    await call(owner.cookie, 'put', rolePath(memberRole!.id)).send({ name: 'Thành viên', permissions: ['manage', 'settings'] }).expect(200);
    const renamed = TeamRoleSchema.parse((await call(owner.cookie, 'put', rolePath(leaderRole!.id)).send({ name: 'Cố vấn', permissions: ['viewMembers'] }).expect(200)).body);
    expect(renamed).toMatchObject({ name: 'Cố vấn', permissions: ['viewMembers'], memberCount: 1 });

    // Xóa: còn người thì 422 kèm số người; vai trò không ai giữ thì xóa được
    expect((await call(joiner.cookie, 'delete', rolePath(leaderRole!.id)).expect(422)).body.message).toBe(`${ROLE_RULE_MESSAGES.hasMembers(1)}.`);
    await call(joiner.cookie, 'delete', rolePath(deputy.id)).expect(204);
    expect((await readTeam(owner.cookie, team.id)).roles.map((role) => role.name)).toEqual(['Cố vấn', 'Thành viên']);
  });

  it('trường thông tin: thêm, sửa, bỏ; chỉ giữ cài đặt hợp với kiểu; câu chọn cần 2 lựa chọn; chưa cho kiểu Tệp', async () => {
    const { team, owner, joiner } = await createTeamWithMember();
    const fieldsPath = teamSettingsPath('infoFields', { teamId: team.id });
    const fieldPath = (fieldId: string) => teamSettingsPath('infoField', { teamId: team.id, fieldId });
    const blank = { help: '', placeholder: '', options: [] };

    // Không có quyền Sửa thiết lập: 403
    await call(joiner.cookie, 'post', fieldsPath).send({ ...blank, label: 'MSSV', kind: 'number', required: true }).expect(403);

    // Thêm câu Chọn một: lựa chọn được dọn (cắt khoảng trắng, bỏ trống, bỏ trùng); chữ gợi ý không giữ với kiểu chọn
    const shirt = SaveInfoFieldResponseSchema.parse(
      (
        await call(owner.cookie, 'post', fieldsPath)
          .send({ label: ' Cỡ áo ', kind: 'choice', required: false, help: 'Áo đồng phục', placeholder: 'bỏ', options: [' S ', '', 'M', 'S'] })
          .expect(201)
      ).body,
    ).field;
    expect(shirt).toMatchObject({ label: 'Cỡ áo', kind: 'choice', required: false, help: 'Áo đồng phục', placeholder: '', options: ['S', 'M'] });

    // Lỗi: ít lựa chọn, lựa chọn có dấu phẩy, tên trống, trường Tệp không có định dạng, quá 50 MB
    const reject = async (fieldInput: object) => (await call(owner.cookie, 'post', fieldsPath).send({ ...blank, label: 'X', kind: 'text', required: true, ...fieldInput }).expect(422)).body.message;
    expect(await reject({ kind: 'multi', options: ['Sáng', ' '] })).toBe(INFO_FIELD_RULE_MESSAGES.optionsMin);
    expect(await reject({ kind: 'multi', options: ['Sáng, Chiều', 'Tối'] })).toBe(INFO_FIELD_RULE_MESSAGES.optionComma);
    expect(await reject({ label: ' ' })).toBe(INFO_FIELD_RULE_MESSAGES.labelRequired);
    expect(await reject({ kind: 'file', accept: [] })).toBe(INFO_FIELD_RULE_MESSAGES.acceptMin);
    expect(await reject({ kind: 'file', maxMB: 80 })).toBe(INFO_FIELD_RULE_MESSAGES.maxMbRange);

    // Sửa sang kiểu gõ chữ: bỏ các lựa chọn, giữ chữ gợi ý; trường lạ 404
    const edited = SaveInfoFieldResponseSchema.parse(
      (await call(owner.cookie, 'put', fieldPath(shirt.id)).send({ label: 'Chiều cao', kind: 'amount', required: true, help: '', placeholder: 'VD: 1,7', options: ['S', 'M'] }).expect(200))
        .body,
    ).field;
    expect(edited).toMatchObject({ kind: 'amount', placeholder: 'VD: 1,7', options: [] });
    expect((await call(owner.cookie, 'put', fieldPath('khong-co')).send({ ...blank, label: 'X', kind: 'text', required: true }).expect(404)).body.message).toBe(
      TEAM_SETTINGS_MESSAGES.fieldNotFound,
    );

    // Thêm thứ hai đứng cuối; bỏ trường đầu
    await call(owner.cookie, 'post', fieldsPath).send({ ...blank, label: 'MSSV', kind: 'number', required: true }).expect(201);
    expect((await readTeam(joiner.cookie, team.id)).infoFields.map((field) => field.label)).toEqual(['Chiều cao', 'MSSV']);
    await call(owner.cookie, 'delete', fieldPath(shirt.id)).expect(204);
    await call(owner.cookie, 'delete', fieldPath(shirt.id)).expect(404);
    expect((await readTeam(owner.cookie, team.id)).infoFields.map((field) => field.label)).toEqual(['MSSV']);
  });
});
