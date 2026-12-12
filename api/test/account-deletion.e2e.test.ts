/* Test xóa tài khoản, bầu chủ nhóm, chủ nhóm tạm giữ quyền quản lí (docs 08). Cần database đã migrate và seed.
   Test tạo tài khoản, nhóm riêng; xong thì xóa, không đụng dữ liệu mẫu. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ACCOUNT_MESSAGES, AccountsResponseSchema, TEAM_MESSAGES, TeamSchema, listQueryParams, type TeamRequest } from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { OwnerVoteService } from '../src/teams/owner-vote.service';
import { personalTeamId } from '../src/teams/personal-team';
import { createTestApp } from './create-test-app';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Đầu email của các tài khoản test (xóa sau khi xong). */
const EMAIL_PREFIX = 'thu-xoa-tk-';

const teamInput = (name: string, tag: string): TeamRequest => ({ name, tag, visibility: 'private', approveIn: false, approveOut: false });

describe('xóa tài khoản', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminCookie: string;
  const userIds: string[] = [];

  /**
   * Tạo người thử (nhớ id để xóa khi xong).
   * @param name  họ tên
   * @returns     cookie, id
   */
  async function newUser(name: string) {
    const user = await createTestUser(app, EMAIL_PREFIX);
    await prisma.user.update({ where: { id: user.userId }, data: { name } });
    userIds.push(user.userId);
    return user;
  }

  /**
   * Tạo nhóm bằng API (người tạo là chủ nhóm, vai trò Trưởng nhóm), thêm thành viên với vai trò cuối (không có Quản lí nhóm).
   * @param creatorCookie  cookie người tạo
   * @param tag            mã nhóm
   * @param memberIds      thành viên thêm
   * @returns              id nhóm
   */
  async function newTeam(creatorCookie: string, tag: string, memberIds: string[]): Promise<string> {
    const team = TeamSchema.parse((await request(app.getHttpServer()).post('/api/teams').set('Cookie', creatorCookie).send(teamInput('Nhóm xóa tài khoản', tag)).expect(201)).body);
    const plainRole = [...team.roles].reverse().find((role) => !role.permissions.includes('manage'));
    for (const userId of memberIds) await prisma.member.create({ data: { teamId: team.id, userId, roleId: plainRole!.id } });
    return team.id;
  }

  /**
   * Nguồn của một nhóm (tệp tải lên giả).
   * @param teamId     nhóm sở hữu
   * @param creatorId  người thêm
   * @returns          id nguồn
   */
  async function newSource(teamId: string, creatorId: string): Promise<string> {
    const id = `src-thu-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    await prisma.fileObject.create({ data: { id: `f-${id}`, name: 'thu.pdf', sizeBytes: 10 } });
    await prisma.source.create({ data: { id, teamId, title: 'Nguồn thử', type: 'text', issuer: '', date: new Date(), summary: [], fileId: `f-${id}`, createdById: creatorId } });
    return id;
  }

  /**
   * Đọc nhóm bằng cookie một người.
   * @param cookie  cookie
   * @param teamId  nhóm
   * @returns       nhóm theo hợp đồng
   */
  async function teamOf(cookie: string, teamId: string) {
    return TeamSchema.parse((await request(app.getHttpServer()).get(`/api/teams/${teamId}`).set('Cookie', cookie).expect(200)).body);
  }

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    adminCookie = await loginAs(app, 'u1');
  });

  afterAll(async () => {
    // Xóa việc trước nhóm, như app: nguồn còn gắn với việc thì không xóa được
    const testTeams = { OR: [{ createdById: { in: userIds } }, { ownerId: { in: userIds } }] };
    await prisma.task.deleteMany({ where: { team: testTeams } });
    await prisma.team.deleteMany({ where: testTeams });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await deleteTestUsers(app, EMAIL_PREFIX);
    await app.close();
  });

  it('không xóa được tài khoản của mình 422, không có 404, không phải Admin 403', async () => {
    const server = app.getHttpServer();
    expect((await request(server).delete('/api/accounts/u1').set('Cookie', adminCookie).expect(422)).body.message).toBe(ACCOUNT_MESSAGES.deleteSelf);
    await request(server).delete('/api/accounts/khong-co').set('Cookie', adminCookie).expect(404);
    const user = await newUser('Người Thường');
    await request(server).delete('/api/accounts/u3').set('Cookie', user.cookie).expect(403);
  });

  it('xóa chủ nhóm: bầu chủ nhóm, chủ nhóm tạm giữ quyền quản lí, nguồn cá nhân đang dùng chuyển sang nhóm, tài khoản ẩn khỏi danh sách', async () => {
    const server = app.getHttpServer();
    const an = await newUser('Lê Văn An');
    const bao = await newUser('Bùi Gia Bảo');
    const chi = await newUser('Trần Chi');

    // An chủ nhóm T1 (Bảo, Chi không có Quản lí nhóm) · An ở T2 của Bảo · An một mình ở T3
    const t1 = await newTeam(an.cookie, `X1${Date.now() % 10000}`, [bao.userId, chi.userId]);
    const t2 = await newTeam(bao.cookie, `X2${Date.now() % 10000}`, [an.userId]);
    const t3 = await newTeam(an.cookie, `X3${Date.now() % 10000}`, []);

    // Nguồn cá nhân của An: một cái chia sẻ cho T2 và gắn vào việc của T2 (chuyển), một cái chỉ chia sẻ (xóa); việc của An ở T2 đã giao
    const usedSource = await newSource(personalTeamId(an.userId), an.userId);
    const sharedSource = await newSource(personalTeamId(an.userId), an.userId);
    await prisma.sourceShare.createMany({ data: [{ sourceId: usedSource, teamId: t2 }, { sourceId: sharedSource, teamId: t2 }] });
    const task = await prisma.task.create({ data: { teamId: t2, title: 'Việc thử', content: {}, status: 'assigned', followerId: bao.userId, doers: { create: { userId: an.userId, position: 0 } } } });
    await prisma.taskSource.create({ data: { taskId: task.id, sourceId: usedSource } });

    // Xóa
    await request(server).delete(`/api/accounts/${an.userId}`).set('Cookie', adminCookie).expect(204);
    const deleted = await prisma.user.findUniqueOrThrow({ where: { id: an.userId } });
    expect(deleted).toMatchObject({ name: 'Lê Văn An (đã xóa)' });
    expect(deleted.deletedAt).not.toBeNull();
    const list = AccountsResponseSchema.parse(
      (await request(server).get('/api/accounts').query(listQueryParams({ page: 1, pageSize: 100, search: 'Lê Văn An', sort: [], filters: { join: 'and', children: [] } })).set('Cookie', adminCookie).expect(200)).body,
    );
    expect(list.accounts.some((account) => account.id === an.userId)).toBe(false);
    await request(server).delete(`/api/accounts/${an.userId}`).set('Cookie', adminCookie).expect(404);

    // T3 xóa; nhóm cá nhân xóa; nguồn đang dùng thuộc T2, nguồn chỉ chia sẻ bị xóa; việc về Chờ duyệt
    expect(await prisma.team.findUnique({ where: { id: t3 } })).toBeNull();
    expect(await prisma.team.findUnique({ where: { id: personalTeamId(an.userId) } })).toBeNull();
    expect(await prisma.source.findUnique({ where: { id: usedSource } })).toMatchObject({ teamId: t2 });
    expect(await prisma.source.findUnique({ where: { id: sharedSource } })).toBeNull();
    expect(await prisma.task.findUnique({ where: { id: task.id } })).toMatchObject({ status: 'proposed' });

    // Tin gộp cho thành viên còn lại của từng nhóm (ghi sau thao tác, chờ hàng đợi)
    await expect.poll(() => prisma.notification.findMany({ where: { userId: bao.userId, type: 'teamChange' }, select: { teamId: true, title: true, body: true } }), { timeout: 3000 }).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ teamId: t1, title: 'Tài khoản Lê Văn An đã bị xóa', body: expect.stringContaining('Đang bầu chủ nhóm mới (hết hạn') }),
        expect.objectContaining({ teamId: t2, title: 'Tài khoản Lê Văn An đã bị xóa', body: expect.stringContaining('1 việc về Chờ duyệt · 1 nguồn, tổ hợp chuyển sang thuộc nhóm · Bỏ 1 nguồn, tổ hợp, tin được chia sẻ cho nhóm') }),
      ]),
    );

    // T1 đang bầu: chưa có chủ nhóm, chưa ai có quyền quản lí; xóa nhóm khóa
    const voting = await teamOf(bao.cookie, t1);
    expect(voting.owner).toBeNull();
    expect(voting.ownerVote).toMatchObject({ votedCount: 0, myVoted: false });
    expect(voting.myPermissions).not.toContain('manage');
    await request(server).delete(`/api/teams/${t1}`).set('Cookie', bao.cookie).expect(403);

    // Bầu: người ngoài nhóm 422, bầu rồi 409; mọi người bầu xong thì chốt, chủ nhóm mới tạm giữ quyền quản lí
    expect((await request(server).post(`/api/teams/${t1}/owner-vote`).set('Cookie', bao.cookie).send({ userId: an.userId }).expect(422)).body.message).toBe(TEAM_MESSAGES.voteNotMember);
    await request(server).post(`/api/teams/${t1}/owner-vote`).set('Cookie', bao.cookie).send({ userId: chi.userId }).expect(204);
    expect((await request(server).post(`/api/teams/${t1}/owner-vote`).set('Cookie', bao.cookie).send({ userId: chi.userId }).expect(409)).body.message).toBe(TEAM_MESSAGES.alreadyVoted);
    expect((await teamOf(chi.cookie, t1)).ownerVote).toMatchObject({ votedCount: 1, myVoted: false });
    await request(server).post(`/api/teams/${t1}/owner-vote`).set('Cookie', chi.cookie).send({ userId: chi.userId }).expect(204);
    const settled = await teamOf(chi.cookie, t1);
    expect(settled.owner?.id).toBe(chi.userId);
    expect(settled.ownerVote).toBeNull();
    expect(settled.myPermissions).toContain('manage');
    await expect.poll(() => prisma.notification.count({ where: { userId: bao.userId, type: 'teamChange', title: 'Trần Chi là chủ nhóm mới' } }), { timeout: 3000 }).toBe(1);
    expect((await teamOf(bao.cookie, t1)).myPermissions).not.toContain('manage');
    await request(server).post(`/api/teams/${t1}/owner-vote`).set('Cookie', bao.cookie).send({ userId: chi.userId }).expect(404);

    // Hết tạm khi có người mang vai trò có Quản lí nhóm
    const managerRole = settled.roles.find((role) => role.permissions.includes('manage'))!;
    await prisma.member.update({ where: { teamId_userId: { teamId: t1, userId: bao.userId } }, data: { roleId: managerRole.id } });
    expect((await teamOf(chi.cookie, t1)).myPermissions).not.toContain('manage');
  });

  it('hết hạn bầu: không ai bầu thì bốc ngẫu nhiên; còn đúng một người thì người đó làm chủ nhóm luôn', async () => {
    const server = app.getHttpServer();
    const owner = await newUser('Chủ Nhóm Cũ');
    const bao = await newUser('Bùi Gia Bảo');
    const chi = await newUser('Trần Chi');
    const solo = await newUser('Một Mình');
    const voteTeam = await newTeam(owner.cookie, `X4${Date.now() % 10000}`, [bao.userId, chi.userId]);
    const soloTeam = await newTeam(owner.cookie, `X5${Date.now() % 10000}`, [solo.userId]);

    await request(server).delete(`/api/accounts/${owner.userId}`).set('Cookie', adminCookie).expect(204);
    expect((await teamOf(solo.cookie, soloTeam)).owner?.id).toBe(solo.userId);

    await app.get(OwnerVoteService).settleExpired(new Date(Date.now() + 25 * 60 * 60_000));
    const settled = await teamOf(bao.cookie, voteTeam);
    expect([bao.userId, chi.userId]).toContain(settled.owner?.id);
    expect(settled.ownerVote).toBeNull();
  });
});
