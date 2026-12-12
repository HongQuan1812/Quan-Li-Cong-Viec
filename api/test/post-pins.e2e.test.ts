/* Test ghim tin (docs 11, mục Ghim tin): ghim vào nhóm theo Quản lí tin ở nhóm đang xem, tin phải hiện ở nhóm; ghim riêng ai xem được tin cũng ghim;
   ngăn Tin đã ghim (ghim sau ở trên, chỉ tin còn xem được); gỡ tin khỏi nhóm, sửa tin bỏ chia sẻ thì bỏ ghim của nhóm đó; người ngoài 404.
   Cần database đã migrate và seed (tin mẫu p1–p4 của Phòng Đào tạo t1). Ghim, tin tạo trong test xóa ở cuối. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  POST_ENDPOINTS,
  POST_FORM_PARTS,
  POST_MESSAGES,
  PostPageResponseSchema,
  PostSchema,
  listQueryParams,
  postPath,
  postPinPath,
  postSharePath,
  teamPinnedPostsPath,
  teamPostsPath,
  type ListQuery,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { sendForm } from './send-form';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Lần hỏi trang mặc định: trang 1, chưa tìm, lọc. */
const FIRST_PAGE: ListQuery = { page: 1, pageSize: 100, search: '', sort: [], filters: { join: 'and', children: [] } };

/** Đầu email các tài khoản thử của tệp test này. */
const TEST_EMAIL_PREFIX = 'test-ghim-';

/** Tin mẫu (seed): còn lại sau test. */
const SEED_POST_IDS = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11', 'p12', 'p13', 'p14'];

describe('ghim tin', () => {
  let app: INestApplication;
  let anhCookie: string;
  let trangCookie: string;
  let outsiderCookie: string;

  /**
   * Gọi một đường dẫn (sau /api) đã gắn cookie.
   * @returns  request Supertest
   */
  const call = (cookie: string, method: 'get' | 'put' | 'post' | 'delete', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Ghim / bỏ ghim.
   * @param teamId  nhóm; ghim riêng: null
   * @returns       request Supertest
   */
  const pin = (cookie: string, postId: string, teamId: string | null, pinned = true) => call(cookie, 'put', postPinPath(postId)).send({ teamId, pinned });

  /**
   * id các tin ở ngăn Tin đã ghim, đã kiểm schema.
   * @param path  ngăn của nhóm (teamPinnedPostsPath) hoặc của Tin của tôi
   * @returns     id theo thứ tự hiện
   */
  const pinnedIds = async (cookie: string, path: string, listQuery: Partial<ListQuery> = {}) =>
    PostPageResponseSchema.parse((await call(cookie, 'get', `${path}?${new URLSearchParams(listQueryParams({ ...FIRST_PAGE, ...listQuery }))}`).expect(200)).body).posts.map((post) => post.id);

  /**
   * Một tin ở bảng tin.
   * @param path    đường dẫn bảng tin
   * @param postId  id tin
   * @returns       tin; không có: undefined
   */
  const postIn = async (cookie: string, path: string, postId: string) =>
    PostPageResponseSchema.parse((await call(cookie, 'get', `${path}?${new URLSearchParams(listQueryParams(FIRST_PAGE))}`).expect(200)).body).posts.find((post) => post.id === postId);

  /**
   * Đăng một tin của t1 (Lê Minh Anh), chia sẻ cho các nhóm.
   * @param sharedTeamIds  nhóm được chia sẻ
   * @returns              tin
   */
  const postShared = async (sharedTeamIds: string[]) =>
    PostSchema.parse((await sendForm(call(anhCookie, 'post', '/posts'), POST_FORM_PARTS.post, { teamId: 't1', text: 'Tin thử ghim', sharedTeamIds }, []).expect(201)).body);

  beforeAll(async () => {
    app = await createTestApp();
    anhCookie = await loginAs(app, 'u1');
    trangCookie = await loginAs(app, 'u4');
    outsiderCookie = (await createTestUser(app, TEST_EMAIL_PREFIX)).cookie;
  });

  afterAll(async () => {
    const prisma = app.get(PrismaService);
    await prisma.postTeamPin.deleteMany({ where: { postId: { in: SEED_POST_IDS } } });
    await prisma.postUserPin.deleteMany({ where: { postId: { in: SEED_POST_IDS } } });
    await prisma.post.deleteMany({ where: { id: { notIn: SEED_POST_IDS } } });
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('ghim vào nhóm: Quản lí tin ở nhóm; cả nhóm thấy ở ngăn Tin đã ghim, bảng tin giữ thứ tự', async () => {
    // Phạm Thu Trang không có Quản lí tin: không ghim được; Lê Minh Anh ghim được
    expect((await postIn(trangCookie, teamPostsPath('t1'), 'p1'))?.canPinTeam).toBe(false);
    expect((await postIn(anhCookie, teamPostsPath('t1'), 'p1'))?.canPinTeam).toBe(true);
    await pin(trangCookie, 'p1', 't1').expect(403);
    await pin(anhCookie, 'p3', 't1').expect(204);
    await pin(anhCookie, 'p1', 't1').expect(204);
    await pin(anhCookie, 'p1', 't1').expect(204);

    // Ghim sau ở trên; ai trong nhóm cũng thấy; nhãn Đã ghim ở thẻ Tin tức, không ở Tin của tôi
    expect(await pinnedIds(trangCookie, teamPinnedPostsPath('t1'))).toEqual(['p1', 'p3']);

    // Ngăn Tin đã ghim tìm, lọc như bảng tin, vẫn ghim sau ở trên
    expect(await pinnedIds(trangCookie, teamPinnedPostsPath('t1'), { search: 'bien ban hop' })).toEqual(['p1']);
    expect(await pinnedIds(trangCookie, teamPinnedPostsPath('t1'), { filters: { join: 'and', children: [{ fieldKey: 'by', operator: 'equals', value: 'u3', from: '', to: '' }] } })).toEqual(['p3']);
    expect((await postIn(trangCookie, teamPostsPath('t1'), 'p1'))?.pinnedTeam).toBe(true);
    expect((await postIn(trangCookie, POST_ENDPOINTS.mine, 'p1'))).toMatchObject({ pinnedTeam: false, pinnedMine: false, canPinTeam: false });

    // Tin không hiện ở nhóm: 404; người ngoài: 404
    const wrongTeam = await pin(anhCookie, 'p1', 't2').expect(404);
    expect(wrongTeam.body.message).toBe(POST_MESSAGES.notInTeam);
    await pin(outsiderCookie, 'p1', null).expect(404);
    await call(outsiderCookie, 'get', teamPinnedPostsPath('t1')).expect(404);

    // Bỏ ghim
    await pin(anhCookie, 'p1', 't1', false).expect(204);
    await pin(anhCookie, 'p3', 't1', false).expect(204);
    expect(await pinnedIds(trangCookie, teamPinnedPostsPath('t1'))).toEqual([]);
  });

  it('ghim riêng: ai xem được tin cũng ghim, chỉ mình thấy ở Tin của tôi', async () => {
    await pin(trangCookie, 'p2', null).expect(204);
    await pin(trangCookie, 'p4', null).expect(204);
    expect(await pinnedIds(trangCookie, POST_ENDPOINTS.minePinned)).toEqual(['p4', 'p2']);
    expect(await pinnedIds(anhCookie, POST_ENDPOINTS.minePinned)).toEqual([]);
    expect(await pinnedIds(trangCookie, teamPinnedPostsPath('t1'))).toEqual([]);
    expect((await postIn(trangCookie, POST_ENDPOINTS.mine, 'p2'))?.pinnedMine).toBe(true);
    expect((await postIn(anhCookie, POST_ENDPOINTS.mine, 'p2'))?.pinnedMine).toBe(false);

    await pin(trangCookie, 'p2', null, false).expect(204);
    await pin(trangCookie, 'p4', null, false).expect(204);
    expect(await pinnedIds(trangCookie, POST_ENDPOINTS.minePinned)).toEqual([]);
  });

  it('tin chia sẻ: mỗi nhóm ghim riêng; gỡ khỏi nhóm, sửa tin bỏ chia sẻ thì bỏ ghim của nhóm đó; xóa tin thì hết ghim', async () => {
    // Gỡ khỏi nhóm nhận
    const unshared = await postShared(['t2']);
    await pin(anhCookie, unshared.id, 't2').expect(204);
    await pin(anhCookie, unshared.id, 't1').expect(204);
    expect(await pinnedIds(anhCookie, teamPinnedPostsPath('t2'))).toEqual([unshared.id]);
    await call(anhCookie, 'delete', postSharePath(unshared.id, 't2')).expect(204);
    expect(await pinnedIds(anhCookie, teamPinnedPostsPath('t2'))).toEqual([]);
    expect(await pinnedIds(anhCookie, teamPinnedPostsPath('t1'))).toEqual([unshared.id]);

    // Sửa tin bỏ chia sẻ
    const edited = await postShared(['t2']);
    await pin(anhCookie, edited.id, 't2').expect(204);
    await sendForm(call(anhCookie, 'put', postPath(edited.id)), POST_FORM_PARTS.post, { text: 'Tin thử ghim', sharedTeamIds: [] }, []).expect(200);
    expect(await pinnedIds(anhCookie, teamPinnedPostsPath('t2'))).toEqual([]);

    // Xóa tin
    await pin(anhCookie, edited.id, null).expect(204);
    await call(anhCookie, 'delete', postPath(unshared.id)).expect(204);
    await call(anhCookie, 'delete', postPath(edited.id)).expect(204);
    expect(await pinnedIds(anhCookie, teamPinnedPostsPath('t1'))).toEqual([]);
    expect(await pinnedIds(anhCookie, POST_ENDPOINTS.minePinned)).toEqual([]);
  });
});
