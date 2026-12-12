/* Test gắn việc, nguồn, tổ hợp vào tin (docs 11, mục Gắn việc, nguồn, tổ hợp): tin không cho thêm quyền xem, mỗi người chỉ nhận việc / nguồn / tổ hợp mình vốn xem được;
   chỉ gắn được thứ mình xem được; sửa tin giữ việc đã gắn mà người sửa không còn thấy; xóa việc, tổ hợp thì rời khỏi tin; lựa chọn của ô Gắn việc, nguồn, tổ hợp.
   Nhóm A, B, việc, tổ hợp, thành viên tạo thẳng trong database (người tạo chủ cả hai nhóm). Cần database đã migrate và seed (nguồn mẫu s1, tổ hợp mẫu g1 của Phòng Đào tạo t1). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { POST_ENDPOINTS, POST_FORM_PARTS, POST_MESSAGES, PostLinkOptionsResponseSchema, PostSchema, postPath } from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import type { TeamPermission } from '../src/generated/prisma/client';
import { createTestApp } from './create-test-app';
import { sendForm } from './send-form';
import { createTestUser, deleteTestUsers } from './test-users';

/** Đầu email các tài khoản thử của tệp test này. */
const TEST_EMAIL_PREFIX = 'test-post-links-';

describe('post links', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let owner: { cookie: string; userId: string };
  let memberA: { cookie: string; userId: string };
  let memberB: { cookie: string; userId: string };
  let teamA: string;
  let teamB: string;
  let taskA: number;
  let taskB: number;
  /** việc của A chỉ chủ nhóm thấy (đã giao cho chủ nhóm, thành viên không có Xem mọi việc) */
  let hiddenTaskA: number;

  /**
   * Gọi một đường dẫn (sau /api) đã gắn cookie.
   * @returns  request Supertest
   */
  const call = (cookie: string, method: 'get' | 'delete', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Gửi hộp Đăng tin / Sửa tin (multipart, không tệp).
   * @returns  request Supertest
   */
  const sendPost = (cookie: string, method: 'post' | 'put', path: string, postInput: unknown) =>
    sendForm(request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie), POST_FORM_PARTS.post, postInput, []);

  /**
   * Tin như một người thấy ở Tin của tôi.
   * @param cookie  người xem
   * @param postId  id tin
   * @returns       tin
   */
  const postSeenBy = async (cookie: string, postId: string) => {
    const page = (await call(cookie, 'get', `${POST_ENDPOINTS.mine}?page=1&pageSize=100`).expect(200)).body as { posts: unknown[] };
    return page.posts.map((post) => PostSchema.parse(post)).find((post) => post.id === postId)!;
  };

  /**
   * Tạo nhóm do chủ nhóm sở hữu, một vai trò Chủ nhóm (mọi quyền), một vai trò Thành viên (Đăng tin, Xem nguồn), thêm một thành viên.
   * @param name    tên nhóm
   * @param member  thành viên
   * @returns       id nhóm
   */
  async function newTeam(name: string, member: string): Promise<string> {
    const teamId = `thu-${Math.random().toString(36).slice(2, 10)}`;
    const all = ['manage', 'seeAll', 'create', 'approve', 'viewSources', 'postNews', 'manageNews'] satisfies TeamPermission[];
    await prisma.team.create({
      data: {
        id: teamId,
        name,
        tag: teamId.slice(4, 10).toUpperCase(),
        ownerId: owner.userId,
        createdById: owner.userId,
        roles: { create: [{ id: `${teamId}-chu`, name: 'Chủ nhóm', permissions: all, position: 0 }, { id: `${teamId}-tv`, name: 'Thành viên', permissions: ['postNews', 'viewSources'], position: 1 }] },
      },
    });
    await prisma.member.createMany({ data: [{ teamId, userId: owner.userId, roleId: `${teamId}-chu` }, { teamId, userId: member, roleId: `${teamId}-tv` }] });
    return teamId;
  }

  /**
   * Thêm một việc.
   * @param teamId  nhóm
   * @param title   tên
   * @param status  'signup': mọi thành viên thấy · 'assigned': chỉ người có Xem mọi việc (chủ nhóm) thấy
   * @returns       id việc
   */
  const newTask = async (teamId: string, title: string, status: 'signup' | 'assigned') =>
    (await prisma.task.create({ data: { teamId, title, content: { type: 'doc', content: [] }, status, createdById: owner.userId } })).id;

  /**
   * Thêm một tổ hợp trống.
   * @param teamId  nhóm sở hữu
   * @param title   tên
   * @returns       id tổ hợp
   */
  const newGroup = async (teamId: string, title: string) =>
    (await prisma.sourceGroup.create({ data: { id: `thu-g-${Math.random().toString(36).slice(2, 10)}`, teamId, title, description: { type: 'doc', content: [] }, createdById: owner.userId } })).id;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    memberA = await createTestUser(app, TEST_EMAIL_PREFIX);
    memberB = await createTestUser(app, TEST_EMAIL_PREFIX);
    teamA = await newTeam('Nhóm A thử gắn', memberA.userId);
    teamB = await newTeam('Nhóm B thử gắn', memberB.userId);
    taskA = await newTask(teamA, 'Việc của A', 'signup');
    taskB = await newTask(teamB, 'Việc của B', 'signup');
    hiddenTaskA = await newTask(teamA, 'Việc riêng của A', 'assigned');
  });

  afterAll(async () => {
    await prisma.post.deleteMany({ where: { teamId: { in: [teamA, teamB] } } });
    await prisma.task.deleteMany({ where: { teamId: { in: [teamA, teamB] } } });
    await prisma.sourceGroup.deleteMany({ where: { teamId: { in: [teamA, teamB] } } });
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('mỗi người chỉ thấy việc mình vốn xem được: tin chia sẻ cho A, B gắn việc của A và của B', async () => {
    const created = PostSchema.parse(
      (await sendPost(owner.cookie, 'post', '/posts', { teamId: teamA, text: 'Tin gắn việc', sharedTeamIds: [teamB], taskIds: [taskA, taskB, hiddenTaskA] }).expect(201)).body,
    );
    // Chủ nhóm thấy đủ, theo thứ tự chọn
    expect(created.tasks.map((task) => task.id)).toEqual([taskA, taskB, hiddenTaskA]);
    expect(created.tasks[0]).toMatchObject({ title: 'Việc của A', team: { id: teamA }, status: 'signup' });

    // Người ở A: việc của A (không thấy việc riêng); người ở B: việc của B
    expect((await postSeenBy(memberA.cookie, created.id)).tasks.map((task) => task.id)).toEqual([taskA]);
    expect((await postSeenBy(memberB.cookie, created.id)).tasks.map((task) => task.id)).toEqual([taskB]);
  });

  it('chỉ gắn được việc, nguồn mình xem được; sửa tin giữ việc người sửa không thấy', async () => {
    // Người ở A gắn việc của B, nguồn mẫu của Phòng Đào tạo: 422
    expect((await sendPost(memberA.cookie, 'post', '/posts', { teamId: teamA, text: 'x', taskIds: [taskB] }).expect(422)).body.message).toBe(POST_MESSAGES.linkNotAllowed);
    await sendPost(memberA.cookie, 'post', '/posts', { teamId: teamA, text: 'x', sourceIds: ['s1'] }).expect(422);
    await sendPost(memberA.cookie, 'post', '/posts', { teamId: teamA, text: 'x', taskIds: [999999999] }).expect(422);

    // Chủ nhóm đăng tin của A gắn việc riêng; người ở A thấy tin nhưng không thấy việc đó
    const ownerPost = PostSchema.parse((await sendPost(owner.cookie, 'post', '/posts', { teamId: teamA, text: 'Tin của chủ', taskIds: [hiddenTaskA] }).expect(201)).body);
    expect((await postSeenBy(memberA.cookie, ownerPost.id)).tasks).toEqual([]);

    // Người ở A đăng tin gắn việc của A, rồi sửa: thêm, bỏ được việc mình thấy
    const mine = PostSchema.parse((await sendPost(memberA.cookie, 'post', '/posts', { teamId: teamA, text: 'Tin của A', taskIds: [taskA] }).expect(201)).body);
    expect(mine.tasks.map((task) => task.id)).toEqual([taskA]);
    const cleared = PostSchema.parse((await sendPost(memberA.cookie, 'put', postPath(mine.id), { text: 'Bỏ việc', taskIds: [] }).expect(200)).body);
    expect(cleared.tasks).toEqual([]);

    // Việc chủ nhóm gắn mà người sửa không thấy: giữ (đặt thẳng vào tin của người ở A rồi sửa)
    await prisma.postTask.create({ data: { postId: mine.id, taskId: hiddenTaskA, position: 0 } });
    await sendPost(memberA.cookie, 'put', postPath(mine.id), { text: 'Sửa lại', taskIds: [taskA] }).expect(200);
    expect((await prisma.postTask.findMany({ where: { postId: mine.id }, orderBy: { position: 'asc' } })).map((link) => link.taskId)).toEqual([taskA, hiddenTaskA]);
  });

  it('xóa việc thì rời khỏi tin; lựa chọn của ô Gắn việc, nguồn chỉ gồm việc mình thấy', async () => {
    const options = PostLinkOptionsResponseSchema.parse((await call(memberA.cookie, 'get', POST_ENDPOINTS.linkOptions).expect(200)).body);
    const optionIds = options.tasks.map((task) => task.id);
    expect(optionIds).toContain(taskA);
    expect(optionIds).not.toContain(taskB);
    expect(optionIds).not.toContain(hiddenTaskA);
    expect(options.sources.map((source) => source.id)).not.toContain('s1');

    const tempTask = await newTask(teamA, 'Việc sẽ xóa', 'signup');
    const created = PostSchema.parse((await sendPost(owner.cookie, 'post', '/posts', { teamId: teamA, text: 'Gắn việc sẽ xóa', taskIds: [tempTask] }).expect(201)).body);
    await prisma.task.delete({ where: { id: tempTask } });
    expect((await postSeenBy(owner.cookie, created.id)).tasks).toEqual([]);
  });

  it('tổ hợp: mỗi người chỉ thấy tổ hợp mình xem được, chỉ gắn được tổ hợp mình xem được, xóa tổ hợp thì rời khỏi tin', async () => {
    const groupA = await newGroup(teamA, 'Tổ hợp của A');
    const groupB = await newGroup(teamB, 'Tổ hợp của B');
    const created = PostSchema.parse(
      (await sendPost(owner.cookie, 'post', '/posts', { teamId: teamA, text: 'Tin gắn tổ hợp', sharedTeamIds: [teamB], groupIds: [groupA, groupB] }).expect(201)).body,
    );
    expect(created.groups).toEqual([
      { id: groupA, title: 'Tổ hợp của A', team: expect.objectContaining({ id: teamA }), sourceCount: 0, fileCount: 0 },
      expect.objectContaining({ id: groupB }),
    ]);
    expect((await postSeenBy(memberA.cookie, created.id)).groups.map((group) => group.id)).toEqual([groupA]);
    expect((await postSeenBy(memberB.cookie, created.id)).groups.map((group) => group.id)).toEqual([groupB]);

    // Tổ hợp mình không xem được, không có: 422; lựa chọn của ô chỉ gồm tổ hợp mình xem được
    await sendPost(memberA.cookie, 'post', '/posts', { teamId: teamA, text: 'x', groupIds: [groupB] }).expect(422);
    await sendPost(memberA.cookie, 'post', '/posts', { teamId: teamA, text: 'x', groupIds: ['g1'] }).expect(422);
    await sendPost(memberA.cookie, 'post', '/posts', { teamId: teamA, text: 'x', groupIds: ['khong-co'] }).expect(422);
    const optionIds = PostLinkOptionsResponseSchema.parse((await call(memberA.cookie, 'get', POST_ENDPOINTS.linkOptions).expect(200)).body).groups.map((group) => group.id);
    expect(optionIds).toContain(groupA);
    expect(optionIds).not.toContain(groupB);
    expect(optionIds).not.toContain('g1');

    // Sửa tin: người ở A sửa tin của mình, tổ hợp của B (đặt thẳng) vẫn giữ
    const mine = PostSchema.parse((await sendPost(memberA.cookie, 'post', '/posts', { teamId: teamA, text: 'Tin của A', groupIds: [groupA] }).expect(201)).body);
    await prisma.postSourceGroup.create({ data: { postId: mine.id, groupId: groupB, position: 1 } });
    await sendPost(memberA.cookie, 'put', postPath(mine.id), { text: 'Sửa', groupIds: [] }).expect(200);
    expect((await prisma.postSourceGroup.findMany({ where: { postId: mine.id } })).map((link) => link.groupId)).toEqual([groupB]);

    // Xóa tổ hợp: rời khỏi tin
    await prisma.sourceGroup.delete({ where: { id: groupA } });
    expect((await postSeenBy(owner.cookie, created.id)).groups.map((group) => group.id)).toEqual([groupB]);
  });
});
