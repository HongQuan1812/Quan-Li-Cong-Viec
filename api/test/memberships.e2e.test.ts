/* Test nhóm API memberships (vào, ra nhóm). Cần database đã migrate và seed (nhóm mẫu t1–t4, việc chờ q1–q4).
   Nhóm mẫu chỉ đọc; mời, vào, rời, duyệt thử trên nhóm do tài khoản test tạo (xóa khi xong). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  JoinTeamResponseSchema,
  LeaveTeamResponseSchema,
  MEMBERSHIP_MESSAGES,
  MEMBER_BLOCK_MESSAGES,
  MembershipRequestSchema,
  MyMembershipRequestsResponseSchema,
  PublicTeamsResponseSchema,
  TeamMembershipRequestsResponseSchema,
  TeamSchema,
  type TeamRequest,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-vao-ra-';

describe('memberships', () => {
  let app: INestApplication;

  /**
   * Gọi một API dưới /api/teams.
   * @returns  request Supertest đã gắn cookie
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put' | 'delete', path: string) =>
    request(app.getHttpServer())[method](`/api/teams${path}`).set('Cookie', cookie);

  /**
   * Tạo nhóm thử, công khai.
   * @param cookie  chủ nhóm
   * @param extra   duyệt vào / ra, hiển thị
   * @returns       nhóm vừa tạo
   */
  const createTeam = async (cookie: string, extra: Partial<TeamRequest> = {}) =>
    TeamSchema.parse(
      (await call(cookie, 'post', '').send({ name: 'Nhóm vào ra', tag: `T${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false, ...extra }).expect(201))
        .body,
    );

  /** Email của một tài khoản. */
  const emailOf = async (userId: string) => (await app.get(PrismaService).user.findUniqueOrThrow({ where: { id: userId } })).email;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('Nhóm của tôi: lời mời gửi tới mình, nhóm mình đã xin vào', async () => {
    const invited = MyMembershipRequestsResponseSchema.parse((await call(await loginAs(app, 'u1'), 'get', '/my-requests').expect(200)).body);
    expect(invited.invites).toMatchObject([{ team: { id: 't3' }, invitedBy: { id: 'u4' }, needsReview: false, at: '2026-12-06T09:00' }]);
    const waiting = MyMembershipRequestsResponseSchema.parse((await call(await loginAs(app, 'u5'), 'get', '/my-requests').expect(200)).body);
    expect(waiting.joinRequests.map((joinRequest) => joinRequest.team.id)).toEqual(['t2']);
  });

  it('khung Chờ xử lí: người duyệt thấy hết; người chỉ mời được thấy lời mời mình gửi', async () => {
    const approver = TeamMembershipRequestsResponseSchema.parse((await call(await loginAs(app, 'u3'), 'get', '/t1/requests').expect(200)).body);
    expect(approver.requests).toMatchObject([{ id: 'q1', kind: 'leave', user: { id: 'u12' }, leaveBlock: null }]);
    const inviter = TeamMembershipRequestsResponseSchema.parse((await call(await loginAs(app, 'u7'), 'get', '/t2/requests').expect(200)).body);
    expect(inviter.requests.map((pending) => pending.id)).toEqual(['q3']);
    // Một trang như mọi danh sách: hỏi quá trang cuối thì trả trang cuối, kèm tổng
    const pastLast = TeamMembershipRequestsResponseSchema.parse((await call(await loginAs(app, 'u3'), 'get', '/t1/requests?page=5&pageSize=1').expect(200)).body);
    expect(pastLast).toMatchObject({ page: 1, total: 1, requests: [{ id: 'q1' }] });
  });

  it('tham gia nhóm duyệt lúc vào: chờ duyệt; duyệt xong là thành viên; rời nhóm duyệt lúc ra: chờ duyệt, hủy được', async () => {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const joiner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const team = await createTeam(owner.cookie, { approveIn: true, approveOut: true });

    // Xin vào: chờ duyệt, xin lại thì 409; không còn hiện ở tìm nhóm
    expect(JoinTeamResponseSchema.parse((await call(joiner.cookie, 'post', `/${team.id}/join`).expect(200)).body).status).toBe('pending');
    expect((await call(joiner.cookie, 'post', `/${team.id}/join`).expect(409)).body.message).toBe(MEMBERSHIP_MESSAGES.joinPending);
    const found = PublicTeamsResponseSchema.parse((await call(joiner.cookie, 'get', `/search?search=${encodeURIComponent(`#${team.tag}`)}`).expect(200)).body);
    expect(found.teams).toEqual([]);

    // Chủ nhóm thấy số chờ duyệt, duyệt → thành viên với vai trò mặc định (Thành viên, vai trò cuối)
    expect(TeamSchema.parse((await call(owner.cookie, 'get', `/${team.id}`).expect(200)).body).reviewCount).toBe(1);
    const [joinRequest] = TeamMembershipRequestsResponseSchema.parse((await call(owner.cookie, 'get', `/${team.id}/requests`).expect(200)).body).requests;
    await call(owner.cookie, 'post', `/${team.id}/requests/${joinRequest!.id}/approve`).expect(204);
    const joined = TeamSchema.parse((await call(joiner.cookie, 'get', `/${team.id}`).expect(200)).body);
    expect(joined.myRole.name).toBe('Thành viên');

    // Rời: chờ duyệt, gửi lại 409, hủy được
    expect(LeaveTeamResponseSchema.parse((await call(joiner.cookie, 'post', `/${team.id}/leave`).expect(200)).body).status).toBe('pending');
    expect((await call(joiner.cookie, 'post', `/${team.id}/leave`).expect(409)).body.message).toBe(MEMBERSHIP_MESSAGES.leavePending);
    expect(TeamSchema.parse((await call(joiner.cookie, 'get', `/${team.id}`).expect(200)).body).myLeaveRequestAt).not.toBeNull();
    await call(joiner.cookie, 'delete', `/${team.id}/my-request`).expect(204);
    await call(joiner.cookie, 'delete', `/${team.id}/my-request`).expect(404);

    // Chủ nhóm không rời được
    expect((await call(owner.cookie, 'post', `/${team.id}/leave`).expect(422)).body.message).toBe(MEMBER_BLOCK_MESSAGES.leave.owner);
  });

  it('mời bằng email (mọi tên miền): kiểm địa chỉ; nhóm duyệt lúc vào: chủ nhóm mời vẫn chờ duyệt, duyệt xong đúng vai trò đã chọn; bỏ khỏi nhóm', async () => {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const guest = await createTestUser(app, TEST_EMAIL_PREFIX);
    const team = await createTeam(owner.cookie, { visibility: 'private', approveIn: true });
    const leaderRole = team.roles[0]!;

    // Địa chỉ sai, chưa có tài khoản, đã ở nhóm
    expect((await call(owner.cookie, 'post', `/${team.id}/invites`).send({ email: 'ai@@hcmulaw' }).expect(422)).body.message).toBe(MEMBERSHIP_MESSAGES.emailInvalid);
    expect((await call(owner.cookie, 'post', `/${team.id}/invites`).send({ email: 'khongcoai.thu@gmail.com' }).expect(422)).body.message).toBe(MEMBERSHIP_MESSAGES.noAccount);
    expect((await call(owner.cookie, 'post', `/${team.id}/invites`).send({ email: 'khongcoai.thu@hcmulaw.edu.vn' }).expect(422)).body.message).toBe(MEMBERSHIP_MESSAGES.noAccount);
    await call(owner.cookie, 'post', `/${team.id}/invites`).send({ email: await emailOf(owner.userId) }).expect(409);

    // Nhóm riêng tư: chưa được mời thì không vào được
    expect((await call(guest.cookie, 'post', `/${team.id}/join`).expect(404)).body.message).toBe(MEMBERSHIP_MESSAGES.cannotJoin);

    // Mời kèm vai trò; mời lại 409
    const guestEmail = await emailOf(guest.userId);
    const invite = MembershipRequestSchema.parse((await call(owner.cookie, 'post', `/${team.id}/invites`).send({ email: guestEmail.toUpperCase(), roleId: leaderRole.id }).expect(201)).body);
    expect(invite).toMatchObject({ kind: 'invite', user: { id: guest.userId }, invitedBy: { id: owner.userId } });
    await call(owner.cookie, 'post', `/${team.id}/invites`).send({ email: guestEmail }).expect(409);

    // Người được mời thấy lời mời (nhóm riêng tư vẫn thấy tên); nhóm duyệt lúc vào: nhận lời rồi chờ duyệt, dù chủ nhóm mời
    const mine = MyMembershipRequestsResponseSchema.parse((await call(guest.cookie, 'get', '/my-requests').expect(200)).body);
    expect(mine.invites).toMatchObject([{ team: { id: team.id, memberCount: null }, needsReview: true }]);
    const joined = JoinTeamResponseSchema.parse((await call(guest.cookie, 'post', `/${team.id}/join`).expect(200)).body);
    expect(joined.status).toBe('pending');
    await call(guest.cookie, 'get', `/${team.id}`).expect(404);

    // Chủ nhóm duyệt: vào nhóm với vai trò đã chọn lúc mời
    const [joinRequest] = TeamMembershipRequestsResponseSchema.parse((await call(owner.cookie, 'get', `/${team.id}/requests`).expect(200)).body).requests;
    expect(joinRequest).toMatchObject({ kind: 'join', user: { id: guest.userId } });
    await call(owner.cookie, 'post', `/${team.id}/requests/${joinRequest!.id}/approve`).expect(204);
    expect(TeamSchema.parse((await call(guest.cookie, 'get', `/${team.id}`).expect(200)).body).myRole.id).toBe(leaderRole.id);

    // Bỏ khỏi nhóm: chủ nhóm không bỏ được; người kia bỏ được
    expect((await call(guest.cookie, 'delete', `/${team.id}/members/${owner.userId}`).expect(422)).body.message).toBe(MEMBER_BLOCK_MESSAGES.remove.owner);
    await call(owner.cookie, 'delete', `/${team.id}/members/${guest.userId}`).expect(204);
    await call(guest.cookie, 'get', `/${team.id}`).expect(404);
  });

  it('người không duyệt được: không từ chối yêu cầu, không hủy lời mời của người khác (403); người quản lí cuối cùng không rời được', async () => {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const member = await createTestUser(app, TEST_EMAIL_PREFIX);
    const outsider = await createTestUser(app, TEST_EMAIL_PREFIX);
    const team = await createTeam(owner.cookie, { approveIn: true });
    const prisma = app.get(PrismaService);
    await prisma.member.create({ data: { teamId: team.id, userId: member.userId, roleId: team.roles[1]!.id } });

    await call(outsider.cookie, 'post', `/${team.id}/join`).expect(200);
    const [joinRequest] = TeamMembershipRequestsResponseSchema.parse((await call(owner.cookie, 'get', `/${team.id}/requests`).expect(200)).body).requests;
    expect((await call(member.cookie, 'delete', `/${team.id}/requests/${joinRequest!.id}`).expect(403)).body.message).toBe(MEMBERSHIP_MESSAGES.onlyOwnInvites);
    await call(member.cookie, 'post', `/${team.id}/requests/${joinRequest!.id}/approve`).expect(403);
    await call(owner.cookie, 'delete', `/${team.id}/requests/${joinRequest!.id}`).expect(204);

    // Chuyển chủ nhóm cho thành viên (không có quyền Quản lí nhóm): chủ cũ là người quản lí cuối cùng, không rời được
    await call(owner.cookie, 'put', `/${team.id}/owner`).send({ userId: member.userId }).expect(200);
    expect((await call(owner.cookie, 'post', `/${team.id}/leave`).expect(422)).body.message).toBe(MEMBER_BLOCK_MESSAGES.leave.lastManager);
  });
});
