/* Test tag nguồn (docs 06, mục Tag nguồn): khung Tag nguồn đếm nguồn / tổ hợp, lọc bảng theo tag; mỗi nhóm có mục trong Kho nguồn gắn tag của nhóm đó
   (Thêm, sửa nguồn ở nhóm đó); tag của tôi; ô Tag của form nguồn, tổ hợp; thôi chia sẻ thì bỏ tag của nhóm đó.
   Cần database đã migrate và seed (Phòng Đào tạo có 3 tag nguồn, Cộng tác viên 1). Dữ liệu mẫu chỉ đọc; thử ghi trên nhóm do tài khoản test tạo. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  EMPTY_RICH_TEXT_DOC,
  LIST_PAGE_SIZE_MAX,
  SOURCE_FORM_PARTS,
  SOURCE_GROUP_FORM_PARTS,
  SourceDetailSchema,
  SourceGroupDetailSchema,
  SourceGroupPageResponseSchema,
  SourcePageResponseSchema,
  TAG_MESSAGES,
  TagListResponseSchema,
  TeamSchema,
  listQueryParams,
  myTagsPath,
  sourceGroupTagsPath,
  sourcePath,
  sourceSharesPath,
  sourceTagsPath,
  teamSourceGroupsPath,
  teamSourcesPath,
  teamTagsPath,
  type CreateSourceGroupRequest,
  type CreateSourceRequest,
  type ListFilterGroup,
  type SourceDetail,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { sendForm } from './send-form';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-tag-nguon-';

/** Tên nguồn, tổ hợp test tạo ra (xóa sau khi xong) */
const TEST_TITLE = 'Thử tag nguồn';

/** Form Thêm nguồn (tệp gửi kèm riêng). */
const filledSource = (teamId: string | null, changes: Partial<CreateSourceRequest> = {}): CreateSourceRequest => ({
  teamId,
  sharedTeamIds: [],
  title: TEST_TITLE,
  issuer: 'Phòng Đào tạo',
  date: '2026-12-05T09:00',
  summary: EMPTY_RICH_TEXT_DOC,
  transcript: '',
  drive: null,
  tags: [],
  ...changes,
});

describe('tag nguồn', () => {
  let app: INestApplication;

  /**
   * Gọi một API dưới /api.
   * @returns  request Supertest đã gắn cookie
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put' | 'delete', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /**
   * Khung Tag nguồn.
   * @param path   đường dẫn danh sách tag
   * @param items  đếm nguồn / tổ hợp
   * @returns      tên tag → số mục, kèm số chưa có tag, sửa được không
   */
  const tagCard = async (cookie: string, path: string, items: 'sources' | 'groups' = 'sources') => {
    const list = TagListResponseSchema.parse((await call(cookie, 'get', `${path}?items=${items}`).expect(200)).body);
    return { counts: Object.fromEntries(list.tags.map((tag) => [tag.name, tag.count])), none: list.noneCount, canEdit: list.canEdit, ids: Object.fromEntries(list.tags.map((tag) => [tag.name, tag.id])) };
  };

  /**
   * Số mục khớp lọc theo tag ở bảng nguồn / danh sách tổ hợp.
   * @returns  tổng số mục của mọi trang
   */
  const filteredTotal = async (cookie: string, path: string, tagId: string | null, groups = false) => {
    const filters: ListFilterGroup = { join: 'and', children: [{ fieldKey: 'tag', operator: tagId === null ? 'empty' : 'equals', value: tagId ?? '', from: '', to: '' }] };
    const body = (await call(cookie, 'get', `${path}?${new URLSearchParams(listQueryParams({ page: 1, pageSize: LIST_PAGE_SIZE_MAX, search: '', sort: [], filters }))}`).expect(200)).body;
    return (groups ? SourceGroupPageResponseSchema.parse(body) : SourcePageResponseSchema.parse(body)).total;
  };

  /**
   * Nhóm mới do một tài khoản tạo (đủ quyền).
   * @returns  nhóm
   */
  const newTeam = async (cookie: string, name: string) =>
    TeamSchema.parse(
      (await call(cookie, 'post', '/teams').send({ name, tag: `N${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false }).expect(201)).body,
    );

  /**
   * Thêm nguồn kèm một tệp PDF.
   * @returns  nguồn vừa thêm
   */
  const addSource = async (cookie: string, sourceInput: CreateSourceRequest): Promise<SourceDetail> =>
    SourceDetailSchema.parse((await sendForm(call(cookie, 'post', '/sources'), SOURCE_FORM_PARTS.source, sourceInput, [[SOURCE_FORM_PARTS.file, 'a.pdf', 'x']]).expect(201)).body);

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    const prisma = app.get(PrismaService);
    const added = await prisma.source.findMany({ where: { title: { startsWith: TEST_TITLE } }, select: { id: true, fileId: true } });
    await prisma.source.deleteMany({ where: { id: { in: added.map((source) => source.id) } } });
    await prisma.fileObject.deleteMany({ where: { id: { in: added.map((source) => source.fileId) } } });
    await prisma.sourceGroup.deleteMany({ where: { title: { startsWith: TEST_TITLE } } });
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('khung Tag nguồn: đếm nguồn / tổ hợp ở Kho nguồn, khớp lọc bảng; chỉ người có Thêm, sửa nguồn sửa được; không vào được Kho nguồn: 404', async () => {
    const head = await loginAs(app, 'u2');
    const viewer = await loginAs(app, 'u4');

    // Nguồn: Kết luận s1, s3 · Khảo thí s10, s12 · Tuyển sinh s4; số khớp lọc bảng
    const sources = await tagCard(head, teamTagsPath('t1', 'source'));
    expect(sources.counts).toEqual({ 'Kết luận': 2, 'Khảo thí': 2, 'Tuyển sinh': 1 });
    expect(sources.canEdit).toBe(true);
    for (const [name, count] of Object.entries(sources.counts)) expect(await filteredTotal(head, teamSourcesPath('t1'), sources.ids[name]!)).toBe(count);
    expect(await filteredTotal(head, teamSourcesPath('t1'), null)).toBe(sources.none);

    // Tổ hợp: Kết luận g1 · Khảo thí g4
    const groups = await tagCard(head, teamTagsPath('t1', 'source'), 'groups');
    expect(groups.counts).toEqual({ 'Kết luận': 1, 'Khảo thí': 1, 'Tuyển sinh': 0 });
    expect(await filteredTotal(head, teamSourceGroupsPath('t1'), groups.ids['Khảo thí']!, true)).toBe(1);

    // Chuyên viên (chỉ Xem nguồn) thấy, không sửa; Cộng tác viên của t2 không vào được Kho nguồn t2
    expect((await tagCard(viewer, teamTagsPath('t1', 'source'))).canEdit).toBe(false);
    await call(viewer, 'post', teamTagsPath('t1', 'source')).send({ name: 'Mới' }).expect(403);
    await call(await loginAs(app, 'u3'), 'get', teamTagsPath('t2', 'source')).expect(404);
    await call(head, 'get', `${teamTagsPath('t1', 'source')}?items=lung-tung`).expect(422);
  });

  it('nguồn chia sẻ: mỗi nhóm gắn tag của mình, chỉ thấy tag của nhóm mình vào được Kho nguồn', async () => {
    // s4 của t1 chia sẻ cho t2: u1 ở cả hai (Kho nguồn cả hai), u3 chỉ vào được Kho nguồn t1
    const both = SourceDetailSchema.parse((await call(await loginAs(app, 'u1'), 'get', sourcePath('s4')).expect(200)).body);
    expect(both.teamTags.map((entry) => [entry.team.id, entry.tags.map((tag) => tag.name)])).toEqual([
      ['t1', ['Tuyển sinh']],
      ['t2', ['Tư vấn tuyển sinh']],
    ]);
    const one = SourceDetailSchema.parse((await call(await loginAs(app, 'u3'), 'get', sourcePath('s4')).expect(200)).body);
    expect(one.teamTags.map((entry) => entry.team.id)).toEqual(['t1']);
    expect((await tagCard(await loginAs(app, 'u1'), teamTagsPath('t2', 'source'))).counts).toEqual({ 'Tư vấn tuyển sinh': 1 });
  });

  it('ô Tag của form nguồn; gắn tag cho nguồn nhóm khác chia sẻ; thôi chia sẻ thì bỏ tag của nhóm đó; tag của tôi chỉ mình thấy', async () => {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const other = await createTestUser(app, TEST_EMAIL_PREFIX);
    const teamA = await newTeam(owner.cookie, 'Nhóm A thử tag nguồn');
    const teamB = await newTeam(owner.cookie, 'Nhóm B thử tag nguồn');

    // Thêm nguồn ở A, chia sẻ cho B, ô Tag gõ tên mới: tạo tag của A
    const source = await addSource(owner.cookie, filledSource(teamA.id, { sharedTeamIds: [teamB.id], tags: [{ name: 'Kết luận' }, { name: 'kết luận ' }] }));
    expect(source.teamTags.map((entry) => [entry.team.id, entry.canEdit, entry.tags.map((tag) => tag.name)])).toEqual([
      [teamA.id, true, ['Kết luận']],
      [teamB.id, true, []],
    ]);

    // Nhóm B gắn tag của B (tên mới thì tạo); không đụng tag của A; lọc Kho nguồn B theo tag
    const tagged = SourceDetailSchema.parse((await call(owner.cookie, 'put', sourceTagsPath(source.id)).send({ teamId: teamB.id, tags: [{ name: 'Cần dịch' }] }).expect(200)).body);
    expect(tagged.teamTags.map((entry) => entry.tags.map((tag) => tag.name))).toEqual([['Kết luận'], ['Cần dịch']]);
    const cardB = await tagCard(owner.cookie, teamTagsPath(teamB.id, 'source'));
    expect(cardB.counts).toEqual({ 'Cần dịch': 1 });
    expect(await filteredTotal(owner.cookie, teamSourcesPath(teamB.id), cardB.ids['Cần dịch']!)).toBe(1);

    // Tag của nhóm khác (A) không chọn được cho lớp B; nhóm không có nguồn trong Kho nguồn: 422; người ngoài: 404
    const tagA = tagged.teamTags[0]!.tags[0]!.id;
    expect((await call(owner.cookie, 'put', sourceTagsPath(source.id)).send({ teamId: teamB.id, tags: [{ id: tagA }] }).expect(422)).body.message).toBe(TAG_MESSAGES.notInList);
    await call(owner.cookie, 'put', sourceTagsPath(source.id)).send({ teamId: 't1', tags: [] }).expect(422);
    await call(other.cookie, 'put', sourceTagsPath(source.id)).send({ teamId: null, tags: [] }).expect(404);

    // Tag của tôi: chỉ mình thấy, ở Nguồn của tôi
    const mine = SourceDetailSchema.parse((await call(owner.cookie, 'put', sourceTagsPath(source.id)).send({ teamId: null, tags: [{ name: 'Riêng tôi' }] }).expect(200)).body);
    expect(mine.myTags.map((tag) => tag.name)).toEqual(['Riêng tôi']);
    expect((await tagCard(owner.cookie, myTagsPath('source'))).counts).toEqual({ 'Riêng tôi': 1 });

    // Sửa nguồn: ô Tag chỉ thay tag của nhóm sở hữu
    const edited = SourceDetailSchema.parse(
      (await sendForm(call(owner.cookie, 'put', sourcePath(source.id)), SOURCE_FORM_PARTS.source, { ...filledSource(teamA.id), tags: [] }).expect(200)).body,
    );
    expect([edited.teamTags.map((entry) => entry.tags.length), edited.myTags.length]).toEqual([[0, 1], 1]);

    // Thôi chia sẻ cho B: bỏ tag của B
    await call(owner.cookie, 'put', sourceSharesPath(source.id)).send({ teamIds: [] }).expect(200);
    expect((await tagCard(owner.cookie, teamTagsPath(teamB.id, 'source'))).counts).toEqual({ 'Cần dịch': 0 });

    // Nguồn cá nhân: tag của nguồn là tag của tôi
    const personal = await addSource(owner.cookie, filledSource(null, { tags: [{ name: 'Riêng tôi' }] }));
    expect([personal.teamTags, personal.myTags.map((tag) => tag.name)]).toEqual([[], ['Riêng tôi']]);
  });

  it('tổ hợp: ô Tag của form, gắn tag, đếm ở thẻ Tổ hợp nguồn', async () => {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const team = await newTeam(owner.cookie, 'Nhóm thử tag tổ hợp');
    const groupInput: CreateSourceGroupRequest = { teamId: team.id, sharedTeamIds: [], title: TEST_TITLE, description: EMPTY_RICH_TEXT_DOC, sourceIds: [], driveFiles: [], tags: [{ name: 'Giao ban' }] };
    const group = SourceGroupDetailSchema.parse((await sendForm(call(owner.cookie, 'post', '/source-groups'), SOURCE_GROUP_FORM_PARTS.group, groupInput).expect(201)).body);
    expect(group.teamTags[0]!.tags.map((tag) => tag.name)).toEqual(['Giao ban']);

    const card = await tagCard(owner.cookie, teamTagsPath(team.id, 'source'), 'groups');
    expect(card.counts).toEqual({ 'Giao ban': 1 });
    const retagged = SourceGroupDetailSchema.parse(
      (await call(owner.cookie, 'put', sourceGroupTagsPath(group.id)).send({ teamId: team.id, tags: [{ id: card.ids['Giao ban']! }, { name: 'Tuần 48' }] }).expect(200)).body,
    );
    expect(retagged.teamTags[0]!.tags.map((tag) => tag.name)).toEqual(['Giao ban', 'Tuần 48']);
    expect(await filteredTotal(owner.cookie, teamSourceGroupsPath(team.id), card.ids['Giao ban']!, true)).toBe(1);
  });
});
