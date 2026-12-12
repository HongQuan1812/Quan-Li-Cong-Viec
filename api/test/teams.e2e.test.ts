/* Test nhóm API teams (nhóm). Cần database đã migrate và seed (nhóm mẫu t1–t4).
   Nhóm mẫu chỉ đọc hoặc thử những lệnh bị chặn; tạo, sửa, xóa thử trên nhóm do tài khoản test tạo (xóa khi xong). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  MyTeamsResponseSchema,
  PublicTeamsResponseSchema,
  TEAM_FIELD_MESSAGES,
  TEAM_MESSAGES,
  TEAM_PERMISSION_MESSAGES,
  TeamSchema,
  type TeamRequest,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-nhom-';

/**
 * Body form nhóm, mặc định nhóm riêng tư, vào ra tự do.
 * @param name   tên nhóm
 * @param tag    mã nhóm
 * @returns      body POST / PUT
 */
const teamInput = (name: string, tag: string): TeamRequest => ({ name, tag, visibility: 'private', approveIn: false, approveOut: false });

describe('teams', () => {
  let app: INestApplication;

  /**
   * Gọi một API nhóm.
   * @returns  request Supertest đã gắn cookie
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put' | 'delete', path: string) =>
    request(app.getHttpServer())[method](`/api/teams${path}`).set('Cookie', cookie);

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('chưa đăng nhập 401', async () => {
    await request(app.getHttpServer()).get('/api/teams').expect(401);
  });

  it('nhóm của tôi: không có nhóm cá nhân, kèm vai trò của mình, chủ nhóm', async () => {
    const cookie = await loginAs(app, 'u1');
    const { teams } = MyTeamsResponseSchema.parse((await call(cookie, 'get', '').expect(200)).body);
    expect(teams.map((team) => `${team.name}#${team.tag}`)).toEqual(['Phòng Đào tạo#2611', 'Cộng tác viên#1120']);
    expect(teams[0]).toMatchObject({ owner: { id: 'u2' }, myRole: { name: 'Trưởng phòng' }, memberCount: 14, managerCount: 2, myLeaveRequestAt: null, reviewCount: 1, createdAt: '2026-11-01T08:00' });
  });

  it('tìm nhóm công khai: phải gõ đủ tên và mã; chỉ nhóm mình chưa ở; nhóm riêng tư không bao giờ hiện', async () => {
    const cookie = await loginAs(app, 'u7');
    const search = async (typed: string) =>
      PublicTeamsResponseSchema.parse((await call(cookie, 'get', `/search?search=${encodeURIComponent(typed)}`).expect(200)).body).teams.map((team) => team.id);
    expect(await search('Tình nguyện viên tuyển sinh #2511')).toEqual(['t3']);
    expect(await search('clb phap luat cong dong #clb')).toEqual(['t4']);
    // Thiếu tên, thiếu mã, chỉ một phần: không ra
    expect(await search('tuyen sinh')).toEqual([]);
    expect(await search('#CLB')).toEqual([]);
    expect(await search('CLB Pháp luật #cl')).toEqual([]);
    expect(await search('CLB Pháp luật cộng đồng #cl')).toEqual([]);
    // Nhóm riêng tư: gõ đủ cũng không ra
    expect(await search('Phòng Đào tạo #2611')).toEqual([]);
    // Một trang như mọi danh sách, kèm tổng
    const page = PublicTeamsResponseSchema.parse((await call(cookie, 'get', `/search?search=${encodeURIComponent('CLB Pháp luật cộng đồng #CLB')}&page=3&pageSize=1`).expect(200)).body);
    expect(page).toMatchObject({ page: 1, total: 1, teams: [{ id: 't4' }] });
  });

  it('người ngoài, nhóm cá nhân: 404', async () => {
    const outsider = await loginAs(app, 'u7');
    expect((await call(outsider, 'get', '/t1').expect(404)).body.message).toBe(TEAM_MESSAGES[404]);
    await call(outsider, 'get', '/t3').expect(404);
    await call(outsider, 'get', '/p-u7').expect(404);
  });

  it('thiếu quyền: sửa cần Quản lí nhóm, xóa chỉ chủ nhóm (403)', async () => {
    const collaborator = await loginAs(app, 'u3');
    expect((await call(collaborator, 'put', '/t2').send(teamInput('Cộng tác viên', '1120')).expect(403)).body.message).toBe(TEAM_PERMISSION_MESSAGES.manage);
    const managerNotOwner = await loginAs(app, 'u1');
    expect((await call(managerNotOwner, 'delete', '/t1').expect(403)).body.message).toBe(TEAM_PERMISSION_MESSAGES.owner);
  });

  it('tạo: người tạo là chủ nhóm, Trưởng nhóm; tên + mã trùng (không phân biệt hoa thường) 409; mã sai 422', async () => {
    const { cookie, userId } = await createTestUser(app, TEST_EMAIL_PREFIX);
    const created = TeamSchema.parse((await call(cookie, 'post', '').send(teamInput('  Nhóm thử  ', 'Thử1')).expect(201)).body);
    expect(created).toMatchObject({ name: 'Nhóm thử', tag: 'Thử1', owner: { id: userId }, myRole: { name: 'Trưởng nhóm' }, memberCount: 1, managerCount: 1, reviewCount: 0 });
    expect(created.roles.map((role) => role.name)).toEqual(['Trưởng nhóm', 'Thành viên']);
    expect(created.myPermissions).toHaveLength(14);

    const duplicate = await call(cookie, 'post', '').send(teamInput('nhóm THỬ', 'thử1')).expect(409);
    expect(duplicate.body.message).toBe(TEAM_FIELD_MESSAGES.tagTaken('nhóm THỬ', 'thử1'));
    expect((await call(cookie, 'post', '').send(teamInput('Nhóm thử', 'a b')).expect(422)).body.message).toBe(TEAM_FIELD_MESSAGES.tagPattern);
  });

  it('sửa, chuyển chủ nhóm, xóa', async () => {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const other = await createTestUser(app, TEST_EMAIL_PREFIX);
    const { id: teamId, myRole } = TeamSchema.parse((await call(owner.cookie, 'post', '').send(teamInput('Nhóm chuyển', 'Chuyen')).expect(201)).body);

    // Sửa: đổi tên, công khai, duyệt lúc vào
    const saved = TeamSchema.parse(
      (await call(owner.cookie, 'put', `/${teamId}`).send({ ...teamInput('Nhóm đã đổi', 'Chuyen'), visibility: 'public', approveIn: true }).expect(200)).body,
    );
    expect(saved).toMatchObject({ name: 'Nhóm đã đổi', visibility: 'public', approveIn: true, approveOut: false });

    // Chuyển chủ nhóm: người ngoài nhóm thì 422; thành viên thì được, người cũ không xóa được nữa
    expect((await call(owner.cookie, 'put', `/${teamId}/owner`).send({ userId: other.userId }).expect(422)).body.message).toBe(TEAM_MESSAGES.ownerNotMember);
    await app.get(PrismaService).member.create({ data: { teamId, userId: other.userId, roleId: myRole.id } });
    expect(TeamSchema.parse((await call(owner.cookie, 'put', `/${teamId}/owner`).send({ userId: other.userId }).expect(200)).body).owner?.id).toBe(other.userId);
    await call(owner.cookie, 'delete', `/${teamId}`).expect(403);

    // Chủ nhóm mới xóa được; xóa xong thì không còn
    await call(other.cookie, 'delete', `/${teamId}`).expect(204);
    await call(other.cookie, 'get', `/${teamId}`).expect(404);
  });
});
