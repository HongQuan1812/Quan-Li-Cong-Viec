/* Test nhóm API posts (8a, 8b): thẻ Tin tức của nhóm, Tin của tôi (tìm, lọc ở máy chủ, mới nhất ở trên), quyền sửa / xóa trên tin, thả cảm xúc;
   tệp của tin chỉ thành viên nhóm sở hữu / nhóm được chia sẻ xem được; người ngoài nhận 404 như không có.
   Đăng / sửa (multipart), xóa tin, gỡ khỏi nhóm nhận theo quyền; xóa nhóm thì xóa tin của nhóm, bỏ nhóm khỏi chia sẻ. Tin đăng trong test xóa ở cuối.
   Cần database đã migrate và seed (tin mẫu p1–p4, p6–p13 của Phòng Đào tạo t1, p5 của Cộng tác viên t2). Cảm xúc đổi trong test thì trả lại như seed. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  POST_FORM_PARTS,
  POST_MESSAGES,
  PostPageResponseSchema,
  PostSchema,
  TeamSchema,
  PostReactionsSchema,
  fileContentPath,
  listQueryParams,
  postPath,
  postReactionPath,
  postSharePath,
  teamPath,
  teamPostsPath,
  type ListFilter,
  type ListQuery,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { sendForm, type FormFile } from './send-form';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Lần hỏi trang mặc định: trang 1, chưa tìm, lọc. */
const FIRST_PAGE: ListQuery = { page: 1, pageSize: 100, search: '', sort: [], filters: { join: 'and', children: [] } };

/** Đầu email các tài khoản thử của tệp test này. */
const TEST_EMAIL_PREFIX = 'test-8a-';

/** Tin mẫu (seed): còn lại sau test, tin khác là tin đăng trong test. */
const SEED_POST_IDS = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11', 'p12', 'p13', 'p14'];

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
  const call = (cookie: string, method: 'get' | 'put' | 'post' | 'delete', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Gửi hộp Đăng tin / Sửa tin (multipart).
   * @param method     post: đăng · put: sửa
   * @param path       đường dẫn
   * @param postInput  trường 'post'
   * @param files      tệp mới: [tên, cỡ]
   * @returns          request Supertest
   */
  const sendPost = (cookie: string, method: 'post' | 'put', path: string, postInput: unknown, files: [string, number][] = []) =>
    sendForm(
      call(cookie, method, path),
      POST_FORM_PARTS.post,
      postInput,
      files.map(([name, size]): FormFile => [POST_FORM_PARTS.files, name, Buffer.alloc(size, 1)]),
    );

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
    await app.get(PrismaService).post.deleteMany({ where: { id: { notIn: SEED_POST_IDS } } });
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('thẻ Tin tức: tin của nhóm, mới nhất ở trên; quyền sửa / xóa theo nhóm sở hữu', async () => {
    const page = await postsPage(anhCookie, teamPostsPath('t1'));
    expect(idsOf(page)).toEqual(['p1', 'p2', 'p3', 'p4', 'p6', 'p7', 'p14', 'p8', 'p9', 'p10', 'p11', 'p12', 'p13']);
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
    expect(idsOf(page)).toEqual(['p1', 'p2', 'p5', 'p3', 'p4', 'p6', 'p7', 'p14', 'p8', 'p9', 'p10', 'p11', 'p12', 'p13']);
    expect(page.posts.every((post) => !post.canUnshare)).toBe(true);
    expect(idsOf(await postsPage(khoaCookie, '/posts/mine', { filters: equalsFilter('team', 't2') }))).toEqual(['p5']);
    expect(page.filterOptions.team!.map((option) => option.value)).toEqual(expect.arrayContaining(['p-u3', 't1', 't2']));
  });

  it('tìm theo nội dung, tên tệp, người đăng, nhóm; lọc Đính kèm, Cảm xúc của bạn', async () => {
    const path = teamPostsPath('t1');
    expect(idsOf(await postsPage(anhCookie, path, { search: 'hdmi' }))).toEqual(['p4']);
    expect(idsOf(await postsPage(anhCookie, path, { search: 'mau-bao-cao' }))).toEqual(['p3']);
    expect(idsOf(await postsPage(anhCookie, path, { search: 'Thu Trang' }))).toEqual(['p2', 'p14', 'p8']);
    expect(idsOf(await postsPage(khoaCookie, '/posts/mine', { search: 'cong tac vien' }))).toEqual(['p5']);

    expect(idsOf(await postsPage(anhCookie, path, { filters: equalsFilter('attach', 'image') }))).toEqual(['p2', 'p8', 'p9', 'p11', 'p12', 'p13']);
    expect(idsOf(await postsPage(anhCookie, path, { filters: equalsFilter('attach', 'file') }))).toEqual(['p1', 'p3', 'p6', 'p7', 'p14', 'p10', 'p11', 'p12', 'p13']);
    expect(idsOf(await postsPage(anhCookie, path, { filters: equalsFilter('attach', 'none') }))).toEqual(['p4']);
    expect(idsOf(await postsPage(anhCookie, path, { filters: equalsFilter('reaction', 'like') }))).toEqual(['p1', 'p2', 'p3']);
    expect(idsOf(await postsPage(anhCookie, path, { filters: equalsFilter('reaction', 'none') }))).toEqual(['p4', 'p6', 'p7', 'p14', 'p9', 'p10', 'p11', 'p12', 'p13']);
  });

  it('thả, đổi, bỏ cảm xúc: lưu ngay, mỗi người một cảm xúc', async () => {
    const react = async (kind: string | null) =>
      PostReactionsSchema.parse((await call(anhCookie, 'put', postReactionPath('p4')).send({ kind }).expect(200)).body);

    expect(await react('like')).toMatchObject({ myReaction: 'like', reactions: { like: [{ id: 'u3' }, { id: 'u1' }] } });
    const changed = await react('love');
    expect(changed.myReaction).toBe('love');
    expect(changed.reactions.like.map((person) => person.id)).toEqual(['u3']);
    expect(changed.reactions.love.map((person) => person.id)).toEqual(['u1']);
    for (const kind of ['wow', 'angry'] as const) expect(await react(kind)).toMatchObject({ myReaction: kind, reactions: { love: [], [kind]: [{ id: 'u1' }] } });
    expect((await react(null)).myReaction).toBeNull();

    // Cảm xúc sai: 422
    await call(anhCookie, 'put', postReactionPath('p4')).send({ kind: 'khong-co' }).expect(422);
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
    expect((await call(trangCookie, 'get', fileContentPath('pf26')).expect(200)).headers['content-type']).toBe('video/mp4');
    expect((await postsPage(outsiderCookie, '/posts/mine')).posts).toEqual([]);

    await call(anhCookie, 'get', teamPostsPath('p-u1')).expect(404);
  });

  it('đăng, sửa tin: Thuộc nhóm theo quyền Đăng tin, Chia sẻ cho chỉ nhóm có Đăng tin, tệp giữ lại / thêm, kiểm như hộp Đăng tin', async () => {
    // Phạm Thu Trang (Chuyên viên t1, không ở t2): đăng vào t1 kèm 2 tệp; chia sẻ cho t2 bị bỏ (không có Đăng tin ở t2)
    const created = PostSchema.parse(
      (await sendPost(trangCookie, 'post', '/posts', { teamId: 't1', text: '  Tin thử  ', sharedTeamIds: ['t2'] }, [['a.pdf', 100], ['b.jpg', 200]]).expect(201)).body,
    );
    expect(created).toMatchObject({ team: { id: 't1' }, shared: [], by: { id: 'u4' }, text: 'Tin thử', editedAt: null, canEdit: true, canDelete: true });
    expect(created.files.map((file) => file.name)).toEqual(['a.pdf', 'b.jpg']);
    // Có trong thẻ Tin tức của t1 (không xét đứng đầu: tin mẫu đặt giờ trong hôm nay, chạy test lúc sớm hơn giờ đó thì tin mẫu mới hơn)
    expect(idsOf(await postsPage(anhCookie, teamPostsPath('t1')))).toContain(created.id);

    // Kiểm như hộp Đăng tin: không nội dung lẫn tệp, tệp sai định dạng; nhóm không ở: 404
    expect((await sendPost(trangCookie, 'post', '/posts', { teamId: 't1', text: ' ' }).expect(422)).body.message).toBe(POST_MESSAGES.required);
    await sendPost(trangCookie, 'post', '/posts', { teamId: 't1', text: 'x' }, [['chay.exe', 10]]).expect(422);
    await sendPost(trangCookie, 'post', '/posts', { teamId: 't2', text: 'x' }).expect(404);

    // Sửa: giữ tệp thứ hai, thêm một tệp vào cuối; tệp bỏ thì xóa
    const removedFileId = created.files[0]!.id;
    const edited = PostSchema.parse(
      (await sendPost(trangCookie, 'put', postPath(created.id), { text: 'Đã sửa', keepFileIds: [created.files[1]!.id] }, [['c.xlsx', 300]]).expect(200)).body,
    );
    expect(edited.text).toBe('Đã sửa');
    expect(edited.editedAt).not.toBeNull();
    expect(edited.files.map((file) => file.name)).toEqual(['b.jpg', 'c.xlsx']);
    expect(await app.get(PrismaService).fileObject.count({ where: { id: removedFileId } })).toBe(0);
    expect((await sendPost(trangCookie, 'put', postPath(created.id), { text: 'x', keepFileIds: ['pf1'] }).expect(422)).body.message).toBe(POST_MESSAGES.fileNotInPost);

    // Không phải người đăng: 403 (Lê Minh Anh có Quản lí tin vẫn không sửa được); người ngoài: 404
    expect((await sendPost(anhCookie, 'put', postPath(created.id), { text: 'x' }).expect(403)).body.message).toBe(POST_MESSAGES[403]);
    await sendPost(outsiderCookie, 'put', postPath(created.id), { text: 'x' }).expect(404);

    // Tin Cá nhân: chỉ ở Tin của tôi của người đăng, không ở thẻ Tin tức
    const personal = PostSchema.parse((await sendPost(trangCookie, 'post', '/posts', { teamId: null, text: 'Tin cá nhân' }).expect(201)).body);
    expect(personal.team.personal).toBe(true);
    expect(idsOf(await postsPage(trangCookie, '/posts/mine'))).toContain(personal.id);
    expect(idsOf(await postsPage(anhCookie, teamPostsPath('t1')))).not.toContain(personal.id);
  });

  it('xóa tin: người đăng còn Đăng tin, Quản lí tin ở nhóm sở hữu; xóa cả tệp', async () => {
    const own = PostSchema.parse((await sendPost(anhCookie, 'post', '/posts', { teamId: 't1', text: 'Xóa thử' }, [['a.pdf', 100]]).expect(201)).body);
    await call(trangCookie, 'delete', postPath(own.id)).expect(403);
    await call(outsiderCookie, 'delete', postPath(own.id)).expect(404);
    await call(khoaCookie, 'delete', postPath(own.id)).expect(204);
    await call(anhCookie, 'delete', postPath(own.id)).expect(404);
    expect(await app.get(PrismaService).fileObject.count({ where: { id: own.files[0]!.id } })).toBe(0);
  });

  it('Gỡ khỏi nhóm này: Quản lí tin ở nhóm nhận; tin vẫn còn ở nhóm sở hữu', async () => {
    const shared = PostSchema.parse((await sendPost(anhCookie, 'post', '/posts', { teamId: 't1', text: 'Chia sẻ thử', sharedTeamIds: ['t2'] }).expect(201)).body);
    expect(shared.shared.map((team) => team.id)).toEqual(['t2']);

    // Nguyễn Văn Khoa ở t2 không có Quản lí tin: không gỡ được; Phạm Thu Trang không ở t2: 404; nhóm sở hữu không gỡ được
    const khoaView = (await postsPage(khoaCookie, teamPostsPath('t2'))).posts.find((post) => post.id === shared.id);
    expect(khoaView?.canUnshare).toBe(false);
    await call(khoaCookie, 'delete', postSharePath(shared.id, 't2')).expect(403);
    await call(trangCookie, 'delete', postSharePath(shared.id, 't2')).expect(404);
    await call(anhCookie, 'delete', postSharePath(shared.id, 't1')).expect(404);

    // Lê Minh Anh (Điều phối t2): gỡ được
    expect((await postsPage(anhCookie, teamPostsPath('t2'))).posts.find((post) => post.id === shared.id)?.canUnshare).toBe(true);
    await call(anhCookie, 'delete', postSharePath(shared.id, 't2')).expect(204);
    expect(idsOf(await postsPage(anhCookie, teamPostsPath('t2')))).not.toContain(shared.id);
    expect(idsOf(await postsPage(anhCookie, teamPostsPath('t1')))).toContain(shared.id);
  });

  it('xóa nhóm: xóa tin của nhóm (cả tệp), bỏ nhóm khỏi chia sẻ của tin nhóm khác', async () => {
    const prisma = app.get(PrismaService);
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const newTeam = async (name: string) =>
      TeamSchema.parse(
        (await call(owner.cookie, 'post', '/teams').send({ name, tag: `X${Math.random().toString(36).slice(2, 8)}`, visibility: 'private', approveIn: false, approveOut: false }).expect(201)).body,
      ).id;
    const deletedTeamId = await newTeam('Nhóm thử xóa tin');
    const keptTeamId = await newTeam('Nhóm thử giữ tin');

    const ofDeleted = PostSchema.parse((await sendPost(owner.cookie, 'post', '/posts', { teamId: deletedTeamId, text: 'Tin nhóm xóa' }, [['a.pdf', 100]]).expect(201)).body);
    const sharedIn = PostSchema.parse((await sendPost(owner.cookie, 'post', '/posts', { teamId: keptTeamId, text: 'Tin chia sẻ', sharedTeamIds: [deletedTeamId] }).expect(201)).body);
    expect(sharedIn.shared.map((team) => team.id)).toEqual([deletedTeamId]);

    await call(owner.cookie, 'delete', teamPath(deletedTeamId)).expect(204);
    expect(await prisma.post.count({ where: { id: ofDeleted.id } })).toBe(0);
    expect(await prisma.fileObject.count({ where: { id: ofDeleted.files[0]!.id } })).toBe(0);
    expect(await prisma.postShare.count({ where: { postId: sharedIn.id } })).toBe(0);
    expect(await prisma.post.count({ where: { id: sharedIn.id } })).toBe(1);
  });
});
