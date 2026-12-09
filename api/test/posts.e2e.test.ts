/* Test nhóm API posts (8a): thẻ Tin tức của nhóm, Tin của tôi (tìm, lọc ở máy chủ, mới nhất ở trên), quyền sửa / xóa trên tin, thả cảm xúc;
   tệp của tin chỉ thành viên nhóm sở hữu / nhóm được chia sẻ xem được; người ngoài nhận 404 như không có.
   Cần database đã migrate và seed (tin mẫu p1–p4, p6–p12 của Phòng Đào tạo t1, p5 của Cộng tác viên t2). Cảm xúc đổi trong test thì trả lại như seed. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  POST_MESSAGES,
  PostPageResponseSchema,
  PostReactionsSchema,
  fileContentPath,
  listQueryParams,
  postReactionPath,
  teamPostsPath,
  type ListFilter,
  type ListQuery,
} from '@qlcv/shared';
import { createTestApp } from './create-test-app';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Lần hỏi trang mặc định: trang 1, chưa tìm, lọc. */
const FIRST_PAGE: ListQuery = { page: 1, pageSize: 100, search: '', sort: [], filters: { join: 'and', children: [] } };

/** Đầu email các tài khoản thử của tệp test này. */
const TEST_EMAIL_PREFIX = 'test-8a-';

describe('posts', () => {
  let app: INestApplication;
  let anhCookie: string;
  let trangCookie: string;
  let khoaCookie: string;
  let outsiderCookie: string;

  /**
   * Gọi một đường dẫn (sau /api) đã gắn cookie.
   * @returns  request Supertest
   */
  const call = (cookie: string, method: 'get' | 'put', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Một trang tin đã kiểm schema.
   * @param path       đường dẫn bảng tin
   * @param listQuery  tìm, lọc thêm
   * @returns          trang tin
   */
  const postsPage = async (cookie: string, path: string, listQuery: Partial<ListQuery> = {}) =>
    PostPageResponseSchema.parse((await call(cookie, 'get', `${path}?${new URLSearchParams(listQueryParams({ ...FIRST_PAGE, ...listQuery }))}`).expect(200)).body);

  /**
   * Bộ lọc một điều kiện "=".
   * @param field  cột
   * @param value  giá trị
   * @returns      nhóm lọc
   */
  const equalsFilter = (field: string, value: string): ListQuery['filters'] => ({
    join: 'and',
    children: [{ fieldKey: field, operator: 'equals', value, from: '', to: '' } satisfies ListFilter],
  });

  /** id các tin của một trang. */
  const idsOf = (page: { posts: { id: string }[] }) => page.posts.map((post) => post.id);

  beforeAll(async () => {
    app = await createTestApp();
    anhCookie = await loginAs(app, 'u1');
    trangCookie = await loginAs(app, 'u4');
    khoaCookie = await loginAs(app, 'u3');
    outsiderCookie = (await createTestUser(app, TEST_EMAIL_PREFIX)).cookie;
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('thẻ Tin tức: tin của nhóm, mới nhất ở trên; quyền sửa / xóa theo nhóm sở hữu', async () => {
    const page = await postsPage(anhCookie, teamPostsPath('t1'));
    expect(idsOf(page)).toEqual(['p1', 'p2', 'p3', 'p4', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11', 'p12']);
    const byId = new Map(page.posts.map((post) => [post.id, post]));

    // Lê Minh Anh (Trưởng phòng): sửa tin của mình, xóa được tin người khác (Quản lí tin), không sửa tin người khác
    expect(byId.get('p4')).toMatchObject({ canEdit: true, canDelete: true, canUnshare: false });
    expect(byId.get('p1')).toMatchObject({ canEdit: false, canDelete: true, team: { id: 't1', name: 'Phòng Đào tạo' }, by: { id: 'u2' } });
    expect(byId.get('p1')!.files.map((file) => file.name)).toEqual(['Biên bản họp 01-12-2026 (Trụ sở 13).docx']);
    expect(byId.get('p1')!.reactions.like.map((person) => person.id)).toEqual(['u1', 'u3', 'u5']);
    expect(byId.get('p1')!.myReaction).toBe('like');

    // Phạm Thu Trang (Chuyên viên: Đăng tin, không Quản lí tin): sửa / xóa tin của mình, không xóa tin người khác
    const trangPosts = new Map((await postsPage(trangCookie, teamPostsPath('t1'))).posts.map((post) => [post.id, post]));
    expect(trangPosts.get('p2')).toMatchObject({ canEdit: true, canDelete: true });
    expect(trangPosts.get('p1')).toMatchObject({ canEdit: false, canDelete: false });

    // Người đăng: lựa chọn lọc là thành viên nhóm
    expect(page.filterOptions.by!.map((option) => option.value)).toContain('u5');
  });

  it('Tin của tôi: tin của mọi nhóm mình ở, lọc theo nhóm', async () => {
    const page = await postsPage(khoaCookie, '/posts/mine');
    expect(idsOf(page)).toEqual(['p1', 'p2', 'p5', 'p3', 'p4', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11', 'p12']);
    expect(page.posts.every((post) => !post.canUnshare)).toBe(true);
    expect(idsOf(await postsPage(khoaCookie, '/posts/mine', { filters: equalsFilter('team', 't2') }))).toEqual(['p5']);
    expect(page.filterOptions.team!.map((option) => option.value)).toEqual(expect.arrayContaining(['p-u3', 't1', 't2']));
  });

  it('tìm theo nội dung, tên tệp, người đăng, nhóm; lọc Đính kèm, Cảm xúc của bạn', async () => {
    const path = teamPostsPath('t1');
    expect(idsOf(await postsPage(anhCookie, path, { search: 'hdmi' }))).toEqual(['p4']);
    expect(idsOf(await postsPage(anhCookie, path, { search: 'mau-bao-cao' }))).toEqual(['p3']);
    expect(idsOf(await postsPage(anhCookie, path, { search: 'Thu Trang' }))).toEqual(['p2', 'p8']);
    expect(idsOf(await postsPage(khoaCookie, '/posts/mine', { search: 'cong tac vien' }))).toEqual(['p5']);

    expect(idsOf(await postsPage(anhCookie, path, { filters: equalsFilter('attach', 'image') }))).toEqual(['p2', 'p8', 'p9', 'p11', 'p12']);
    expect(idsOf(await postsPage(anhCookie, path, { filters: equalsFilter('attach', 'file') }))).toEqual(['p1', 'p3', 'p6', 'p7', 'p10', 'p11', 'p12']);
    expect(idsOf(await postsPage(anhCookie, path, { filters: equalsFilter('attach', 'none') }))).toEqual(['p4']);
    expect(idsOf(await postsPage(anhCookie, path, { filters: equalsFilter('reaction', 'like') }))).toEqual(['p1', 'p2', 'p3']);
    expect(idsOf(await postsPage(anhCookie, path, { filters: equalsFilter('reaction', 'none') }))).toEqual(['p4', 'p6', 'p7', 'p9', 'p10', 'p11', 'p12']);
  });

  it('thả, đổi, bỏ cảm xúc: lưu ngay, mỗi người một cảm xúc', async () => {
    const react = async (kind: string | null) =>
      PostReactionsSchema.parse((await call(anhCookie, 'put', postReactionPath('p4')).send({ kind }).expect(200)).body);

    expect(await react('like')).toMatchObject({ myReaction: 'like', reactions: { like: [{ id: 'u3' }, { id: 'u1' }] } });
    const changed = await react('love');
    expect(changed.myReaction).toBe('love');
    expect(changed.reactions.like.map((person) => person.id)).toEqual(['u3']);
    expect(changed.reactions.love.map((person) => person.id)).toEqual(['u1']);
    expect((await react(null)).myReaction).toBeNull();

    // Cảm xúc sai: 422
    await call(anhCookie, 'put', postReactionPath('p4')).send({ kind: 'angry' }).expect(422);
  });

  it('người ngoài: 404 như không có ở thẻ Tin tức, cảm xúc, tệp của tin; nhóm cá nhân không có thẻ Tin tức', async () => {
    const teamResponse = await call(outsiderCookie, 'get', teamPostsPath('t1')).expect(404);
    const missingTeamResponse = await call(outsiderCookie, 'get', teamPostsPath('t-khong-co')).expect(404);
    expect(teamResponse.body).toEqual(missingTeamResponse.body);

    const reactResponse = await call(outsiderCookie, 'put', postReactionPath('p1')).send({ kind: 'like' }).expect(404);
    expect(reactResponse.body.message).toBe(POST_MESSAGES[404]);
    await call(outsiderCookie, 'put', postReactionPath('p-khong-co')).send({ kind: 'like' }).expect(404);

    await call(outsiderCookie, 'get', fileContentPath('pf1')).expect(404);
    await call(trangCookie, 'get', fileContentPath('pf1')).expect(200);
    expect((await postsPage(outsiderCookie, '/posts/mine')).posts).toEqual([]);

    await call(anhCookie, 'get', teamPostsPath('p-u1')).expect(404);
  });
});
