/* Test tin chưa đọc (docs 11, mục Tin chưa đọc): nhãn Mới (unread) trên bảng tin, số tin chưa đọc theo nhóm và tổng, đánh dấu đã đọc, người đã xem.
   Tin của mình, tin đăng trước khi mình vào nhóm không tính; tin chia sẻ cho nhóm khác đếm ở cả hai nhóm, tổng đếm một lần; đọc ở đâu cũng là đã đọc.
   Cần database đã migrate và seed (Nguyễn Văn Khoa u3 ở Phòng Đào tạo t1 và Cộng tác viên t2). Tin thử tạo thẳng trong database, xóa ở cuối. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ENDPOINTS, PostPageResponseSchema, PostUnreadResponseSchema, listQueryParams, postReactionPath, teamPostsPath, type ListQuery } from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Lần hỏi trang mặc định: trang 1, chưa tìm, lọc. */
const FIRST_PAGE: ListQuery = { page: 1, pageSize: 100, search: '', sort: [], filters: { join: 'and', children: [] } };

/** Đầu email các tài khoản thử, đầu id các tin thử của tệp test này. */
const TEST_EMAIL_PREFIX = 'test-unread-';
const TEST_POST_PREFIX = 'test-unread-';

describe('posts: tin chưa đọc', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let khoaCookie: string;
  let anhCookie: string;
  let outsiderCookie: string;

  /**
   * Gọi một đường dẫn (sau /api) đã gắn cookie.
   * @returns  request Supertest
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /** Số tin chưa đọc đã kiểm schema. */
  const unreadOf = async (cookie: string) => PostUnreadResponseSchema.parse((await call(cookie, 'get', ENDPOINTS.posts.unread).expect(200)).body);

  /** Tin chưa đọc (unread) theo id ở một bảng tin. */
  const unreadFlags = async (cookie: string, path: string) => {
    const page = PostPageResponseSchema.parse((await call(cookie, 'get', `${path}?${new URLSearchParams(listQueryParams(FIRST_PAGE))}`).expect(200)).body);
    return new Map(page.posts.map((post) => [post.id, post.unread]));
  };

  /**
   * Tạo một tin thử thẳng trong database.
   * @param id        hậu tố id
   * @param teamId    nhóm sở hữu
   * @param byId      người đăng
   * @param at        lúc đăng
   * @param shareTo   nhóm được chia sẻ
   * @returns         id tin
   */
  const addPost = async (id: string, teamId: string, byId: string, at = new Date(), shareTo: string[] = []) => {
    const postId = TEST_POST_PREFIX + id;
    await prisma.post.create({ data: { id: postId, teamId, byId, at, text: `Tin thử ${id}`, shares: { create: shareTo.map((sharedTeamId) => ({ teamId: sharedTeamId })) } } });
    return postId;
  };

  /** Đánh dấu đã đọc. */
  const markRead = (cookie: string, postIds: string[]) => call(cookie, 'post', ENDPOINTS.posts.read).send({ postIds });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    khoaCookie = await loginAs(app, 'u3');
    anhCookie = await loginAs(app, 'u1');
    outsiderCookie = (await createTestUser(app, TEST_EMAIL_PREFIX)).cookie;
  });

  afterAll(async () => {
    await prisma.post.deleteMany({ where: { id: { startsWith: TEST_POST_PREFIX } } });
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('tin người khác vừa đăng: Mới, tăng số của nhóm và tổng; tin của mình, tin đăng trước khi vào nhóm thì không', async () => {
    const before = await unreadOf(khoaCookie);
    const fresh = await addPost('fresh', 't1', 'u1');
    const mine = await addPost('mine', 't1', 'u3');
    const old = await addPost('old', 't1', 'u1', new Date('2000-01-01T00:00:00Z'));

    const after = await unreadOf(khoaCookie);
    expect(after.total).toBe(before.total + 1);
    expect(after.teams.t1).toBe((before.teams.t1 ?? 0) + 1);

    const flags = await unreadFlags(khoaCookie, teamPostsPath('t1'));
    expect(flags.get(fresh)).toBe(true);
    expect(flags.get(mine)).toBe(false);
    expect(flags.get(old)).toBe(false);
    expect((await unreadFlags(khoaCookie, ENDPOINTS.posts.mine)).get(fresh)).toBe(true);

    // Người đăng không thấy tin của mình là Mới
    expect((await unreadFlags(anhCookie, teamPostsPath('t1'))).get(fresh)).toBe(false);

    // Đọc: hết Mới, bớt số
    await markRead(khoaCookie, [fresh]).expect(204);
    expect(await unreadOf(khoaCookie)).toEqual(before);
    expect((await unreadFlags(khoaCookie, teamPostsPath('t1'))).get(fresh)).toBe(false);

    // Người đăng thấy Khoa trong danh sách đã xem
    const anhPage = PostPageResponseSchema.parse(
      (await call(anhCookie, 'get', `${teamPostsPath('t1')}?${new URLSearchParams(listQueryParams(FIRST_PAGE))}`).expect(200)).body,
    );
    expect(anhPage.posts.find((post) => post.id === fresh)!.readers).toEqual([{ id: 'u3', name: expect.any(String) }]);

    // Đọc lại không lỗi
    await markRead(khoaCookie, [fresh]).expect(204);
  });

  it('đã xem: tin đăng trước khi vào nhóm cũng ghi; thả cảm xúc là đã xem, kể cả người đăng; người đăng chỉ xem thì không tính', async () => {
    const old = await addPost('old-view', 't1', 'u1', new Date('2000-01-01T00:00:00Z'));
    const postOf = async (cookie: string) =>
      PostPageResponseSchema.parse((await call(cookie, 'get', `${teamPostsPath('t1')}?${new URLSearchParams(listQueryParams(FIRST_PAGE))}`).expect(200)).body).posts.find((post) => post.id === old)!;
    const readerIds = async (cookie: string) => (await postOf(cookie)).readers.map((person) => person.id);
    const react = (cookie: string, kind: string | null) => call(cookie, 'put', postReactionPath(old)).send({ kind }).expect(200);

    // Tin cũ: không Mới nhưng chưa xem; xem rồi thì ai cũng thấy số
    expect(await postOf(khoaCookie)).toMatchObject({ unread: false, viewed: false, readers: [] });
    await markRead(khoaCookie, [old]).expect(204);
    expect(await postOf(khoaCookie)).toMatchObject({ viewed: true, readers: [{ id: 'u3' }] });
    expect(await readerIds(anhCookie)).toEqual(['u3']);

    // Người đăng: xem không tính, thả cảm xúc thì tính; bỏ cảm xúc vẫn là đã xem
    expect((await postOf(anhCookie)).viewed).toBe(true);
    await markRead(anhCookie, [old]).expect(204);
    expect(await readerIds(khoaCookie)).toEqual(['u3']);
    await react(anhCookie, 'love');
    expect(await readerIds(khoaCookie)).toEqual(['u3', 'u1']);
    await react(anhCookie, null);
    expect(await readerIds(khoaCookie)).toEqual(['u3', 'u1']);
  });

  it('tin chia sẻ cho nhóm khác: đếm ở cả hai nhóm, tổng một lần; đọc ở một nơi là đã đọc mọi nơi', async () => {
    const before = await unreadOf(khoaCookie);
    const shared = await addPost('shared', 't1', 'u1', new Date(), ['t2']);

    const after = await unreadOf(khoaCookie);
    expect(after.total).toBe(before.total + 1);
    expect(after.teams.t1).toBe((before.teams.t1 ?? 0) + 1);
    expect(after.teams.t2).toBe((before.teams.t2 ?? 0) + 1);
    expect((await unreadFlags(khoaCookie, teamPostsPath('t2'))).get(shared)).toBe(true);

    await markRead(khoaCookie, [shared]).expect(204);
    expect(await unreadOf(khoaCookie)).toEqual(before);
    expect((await unreadFlags(khoaCookie, teamPostsPath('t1'))).get(shared)).toBe(false);
  });

  it('người ngoài: không đếm, đánh dấu tin không xem được thì bỏ qua; body sai: 422', async () => {
    const hidden = await addPost('hidden', 't1', 'u1');
    expect(await unreadOf(outsiderCookie)).toEqual({ total: 0, teams: {} });

    await markRead(outsiderCookie, [hidden]).expect(204);
    expect(await prisma.postRead.count({ where: { postId: hidden } })).toBe(0);

    await markRead(khoaCookie, []).expect(422);
  });
});
