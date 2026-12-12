/* Test đoạn trích (bảng TaskCite; 6f5, bước 9): đoạn trích trong tệp gom theo việc, giới hạn nhóm, việc nhận đoạn trích mới, thêm (gắn nguồn luôn), sửa chữ, xóa,
   đoạn trích của một việc, lưu đoạn trích của form việc, quyền.
   Cần database đã migrate và seed (df1 là tệp của s1, nguồn của Phòng Đào tạo t1; việc 1, 4 trích df1; việc 4 trích thêm df2 của s11; việc 7 chưa gắn nguồn; việc 8 đã xong).
   Tệp riêng của tổ hợp (6g4), Trình Preview của tổ hợp (groupId): tổ hợp thử của t1 gồm s1 và một tệp riêng PDF, việc 7 tạm vào tổ hợp đó.
   Đoạn trích trả lại như seed khi xong; dòng gắn s1 vào việc 7, tổ hợp thử thì xóa khi xong. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  CITE_MESSAGES,
  CiteSchema,
  EMPTY_RICH_TEXT_DOC,
  ENDPOINTS,
  FileCitesResponseSchema,
  SOURCE_GROUP_FORM_PARTS,
  SourceGroupDetailSchema,
  TASK_MESSAGES,
  TaskCitesResponseSchema,
  citePath,
  fileCitesPath,
  taskCitesPath,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { FileStorageService } from '../src/files/file-storage.service';
import type { Prisma, TaskCite } from '../src/generated/prisma/client';
import { createTestApp } from './create-test-app';
import { loginAs } from './test-users';

/** Tên tổ hợp thử (xóa khi xong). */
const GROUP_TITLE = 'Tổ hợp thử đoạn trích 6g4';

describe('cites', () => {
  let app: INestApplication;
  /** Đoạn trích lúc bắt đầu (seed), để trả lại khi xong. */
  let seedCites: TaskCite[] = [];

  /**
   * Gọi một API dưới /api.
   * @returns  request Supertest đã gắn cookie
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put' | 'delete', path: string) => request(app.getHttpServer())[method](`/api${path}`).set('Cookie', cookie);

  /** Đoạn trích trong df1, đúng FileCitesResponseSchema. */
  const fileCites = async (cookie: string, query = '') => FileCitesResponseSchema.parse((await call(cookie, 'get', `${fileCitesPath('df1')}${query}`).expect(200)).body);

  beforeAll(async () => {
    app = await createTestApp();
    seedCites = await app.get(PrismaService).taskCite.findMany();
  });

  afterAll(async () => {
    const prisma = app.get(PrismaService);
    await prisma.taskSource.deleteMany({ where: { taskId: 7, sourceId: 's1' } });
    await prisma.task.update({ where: { id: 7 }, data: { groupId: null } });
    const groups = await prisma.sourceGroup.findMany({ where: { title: GROUP_TITLE }, include: { files: { include: { file: true } } } });
    await Promise.all(groups.flatMap((group) => group.files.map(({ file }) => app.get(FileStorageService).remove(file.storagePath ?? ''))));
    await prisma.fileObject.deleteMany({ where: { id: { in: groups.flatMap((group) => group.files.map(({ fileId }) => fileId)) } } });
    await prisma.sourceGroup.deleteMany({ where: { id: { in: groups.map((group) => group.id) } } });
    await prisma.taskCite.deleteMany();
    await prisma.taskCite.createMany({ data: seedCites.map((cite) => ({ ...cite, place: cite.place as Prisma.InputJsonValue })) });
    await app.close();
  });

  it('đoạn trích trong tệp: gom theo việc, việc đang mở lên đầu, nhóm giới hạn, việc nhận đoạn trích mới', async () => {
    const owner = await loginAs(app, 'u2');
    const all = await fileCites(owner);
    expect(all.team).toBeNull();
    expect(all.files.map((file) => file.id)).toEqual(['df1']);
    expect(all.groups.map((group) => group.task.id)).toEqual([1, 4]);
    expect(all.groups[0]!.cites[0]).toMatchObject({ place: { page: 1 }, ai: true, by: null });

    const opened = await fileCites(owner, '?taskId=4');
    expect(opened.team).toEqual({ id: 't1', name: 'Phòng Đào tạo', personal: false });
    expect(opened.groups.map((group) => group.task.id)).toEqual([4, 1]);
    expect(opened.groups[0]!.task).toMatchObject({ status: 'assigned', canEditCites: true });
    expect(opened.targets.linked[0]).toEqual({ id: 4, title: expect.any(String) });
    expect(opened.targets.other.map((target) => target.id)).toContain(7);
    expect(opened.targets.linked.concat(opened.targets.other).map((target) => target.id)).not.toContain(8);

    expect((await fileCites(owner, '?teamId=t1')).team?.id).toBe('t1');
    await call(owner, 'get', `${fileCitesPath('df1')}?teamId=khong-co`).expect(404);
  });

  it('không xem được tệp, việc: 404', async () => {
    const outsider = await loginAs(app, 'u7');
    await call(outsider, 'get', fileCitesPath('df1')).expect(404);
    await call(outsider, 'put', citePath('c1')).send({ text: 'Sửa' }).expect(404);
    const owner = await loginAs(app, 'u2');
    await call(owner, 'get', fileCitesPath('khong-co')).expect(404);
  });

  it('thêm vào việc chưa gắn nguồn thì gắn luôn; sửa chữ; xóa', async () => {
    const owner = await loginAs(app, 'u2');
    const added = CiteSchema.parse((await call(owner, 'post', taskCitesPath(7)).send({ fileId: 'df1', place: { page: 2 }, text: '  Câu trích thử  ' }).expect(201)).body);
    expect(added).toMatchObject({ text: 'Câu trích thử', ai: false, by: { id: 'u2' } });
    expect(await app.get(PrismaService).taskSource.count({ where: { taskId: 7, sourceId: 's1' } })).toBe(1);

    const afterAdd = await fileCites(owner, '?taskId=7');
    expect(afterAdd.groups[0]!.cites.map((cite) => cite.id)).toEqual([added.id]);
    expect(afterAdd.targets.linked[0]!.id).toBe(7);

    const edited = CiteSchema.parse((await call(owner, 'put', citePath(added.id)).send({ text: 'Câu đã sửa' }).expect(200)).body);
    expect(edited.text).toBe('Câu đã sửa');
    expect(await app.get(PrismaService).taskCite.findUnique({ where: { id: added.id } })).toMatchObject({ taskId: 7, fileId: 'df1', place: { page: 2 }, text: 'Câu đã sửa', byId: 'u2' });
    await call(owner, 'delete', citePath(added.id)).expect(204);
    expect((await fileCites(owner, '?taskId=7')).groups.map((group) => group.task.id)).not.toContain(7);
    await call(owner, 'put', citePath(added.id)).send({ text: 'Sửa' }).expect(404);
  });

  it('đoạn trích của một việc; lưu đoạn trích của form việc: giữ, sửa chữ, thêm, xóa', async () => {
    const owner = await loginAs(app, 'u2');
    const before = TaskCitesResponseSchema.parse((await call(owner, 'get', taskCitesPath(4)).expect(200)).body);
    expect(before.canEditCites).toBe(true);
    expect(before.cites.map((cite) => cite.fileId)).toEqual(['df1', 'df2']);
    const [kept, dropped] = before.cites;

    const saved = TaskCitesResponseSchema.parse(
      (
        await call(owner, 'put', taskCitesPath(4))
          .send({ cites: [{ ...kept, id: kept!.id, text: 'Chữ đã sửa ở form' }, { id: null, fileId: 'df1', place: { page: 3 }, text: 'Đoạn mới ở form' }] })
          .expect(200)
      ).body,
    );
    expect(saved.cites.map((cite) => [cite.id === kept!.id, cite.text])).toEqual([
      [true, 'Chữ đã sửa ở form'],
      [false, 'Đoạn mới ở form'],
    ]);
    expect(saved.cites.map((cite) => cite.id)).not.toContain(dropped!.id);
    expect(saved.cites[1]!.by?.id).toBe('u2');

    // Trả lại như cũ cho các test khác
    await call(owner, 'put', taskCitesPath(4)).send({ cites: [kept, dropped].map((cite) => ({ id: null, fileId: cite!.fileId, place: cite!.place, text: cite!.text })) }).expect(200);
  });

  it('lưu đoạn trích của form việc bị chặn: việc đã xong 403, tệp không thuộc nguồn của việc 422, vị trí sai 422, không thấy việc 404', async () => {
    const owner = await loginAs(app, 'u2');
    const cite = { id: null, fileId: 'df1', place: { page: 1 }, text: 'Thử' };
    expect((await call(owner, 'put', taskCitesPath(8)).send({ cites: [cite] }).expect(403)).body.message).toBe(CITE_MESSAGES.forbidden);
    expect((await call(owner, 'put', taskCitesPath(4)).send({ cites: [{ ...cite, fileId: 'df3' }] }).expect(422)).body.message).toBe(CITE_MESSAGES.fileNotAllowed);
    expect((await call(owner, 'put', taskCitesPath(4)).send({ cites: [{ ...cite, place: { start: '00:00:01', end: '00:00:02' } }] }).expect(422)).body.message).toBe(
      CITE_MESSAGES.placeNotFit,
    );
    const outsider = await loginAs(app, 'u7');
    await call(outsider, 'get', taskCitesPath(4)).expect(404);
    await call(outsider, 'put', taskCitesPath(4)).send({ cites: [] }).expect(404);
  });

  it('chặn: việc đã xong 403, vị trí sai loại tệp 422, tệp không thuộc nguồn 422, nhóm không dùng được nguồn 422, body sai 422', async () => {
    const owner = await loginAs(app, 'u2');
    expect((await call(owner, 'post', taskCitesPath(8)).send({ fileId: 'df1', place: { page: 1 }, text: 'Thử' }).expect(403)).body.message).toBe(CITE_MESSAGES.forbidden);
    expect((await call(owner, 'post', taskCitesPath(7)).send({ fileId: 'df1', place: { sheet: 'A', range: 'A1' }, text: 'Thử' }).expect(422)).body.message).toBe(
      CITE_MESSAGES.placeNotFit,
    );
    expect((await call(owner, 'post', taskCitesPath(7)).send({ fileId: 'khong-co', place: { page: 1 }, text: 'Thử' }).expect(422)).body.message).toBe(CITE_MESSAGES.fileNotAllowed);
    expect((await call(owner, 'post', taskCitesPath(7)).send({ fileId: 'df1', place: { page: 1 }, text: '  ' }).expect(422)).body.message).toBe('Nhập nội dung đoạn trích');
    await call(owner, 'post', taskCitesPath(7)).send({ fileId: 'df1', place: { page: 0 }, text: 'Thử' }).expect(422);

    // Việc 16 của Cộng tác viên t2 đang gắn s20: mỗi việc một nguồn riêng lẻ, không gắn thêm s1
    const coordinator = await loginAs(app, 'u1');
    expect((await call(coordinator, 'post', taskCitesPath(16)).send({ fileId: 'df1', place: { page: 1 }, text: 'Thử' }).expect(422)).body.message).toBe(CITE_MESSAGES.fileNotAllowed);

    // Bỏ s20 khỏi việc 16: s1 không chia sẻ cho t2
    const prisma = app.get(PrismaService);
    const link = await prisma.taskSource.findUniqueOrThrow({ where: { taskId_sourceId: { taskId: 16, sourceId: 's20' } } });
    await prisma.taskSource.delete({ where: { taskId_sourceId: { taskId: 16, sourceId: 's20' } } });
    try {
      expect((await call(coordinator, 'post', taskCitesPath(16)).send({ fileId: 'df1', place: { page: 1 }, text: 'Thử' }).expect(422)).body.message).toBe(TASK_MESSAGES.sourceNotAllowed);
    } finally {
      await prisma.taskSource.create({ data: link });
    }
  });

  it('tệp riêng của tổ hợp: chỉ việc thuộc tổ hợp nhận đoạn trích; việc thuộc tổ hợp không gắn thêm nguồn ngoài tổ hợp', async () => {
    const owner = await loginAs(app, 'u2');
    const prisma = app.get(PrismaService);
    const created = SourceGroupDetailSchema.parse(
      (
        await call(owner, 'post', ENDPOINTS.sourceGroups.create)
          .field(SOURCE_GROUP_FORM_PARTS.group, JSON.stringify({ teamId: 't1', sharedTeamIds: [], title: GROUP_TITLE, description: EMPTY_RICH_TEXT_DOC, sourceIds: ['s1'] }))
          .attach(SOURCE_GROUP_FORM_PARTS.files, Buffer.from('%PDF-1.4 thử'), 'chi-dao.pdf')
          .expect(201)
      ).body,
    );
    const fileId = created.files[0]!.id;

    // Việc 7 chưa thuộc tổ hợp: không trích được từ tệp riêng, không có ở việc nhận
    expect((await call(owner, 'post', taskCitesPath(7)).send({ fileId, place: { page: 1 }, text: 'Thử' }).expect(422)).body.message).toBe(CITE_MESSAGES.fileNotAllowed);
    expect(FileCitesResponseSchema.parse((await call(owner, 'get', `${fileCitesPath(fileId)}?taskId=7`).expect(200)).body).targets).toEqual({ linked: [], other: [] });

    // Việc 7 vào tổ hợp: nhận được, không có nhóm Việc khác
    await prisma.task.update({ where: { id: 7 }, data: { groupId: created.id } });
    const opened = FileCitesResponseSchema.parse((await call(owner, 'get', `${fileCitesPath(fileId)}?taskId=7`).expect(200)).body);
    expect(opened.targets.linked.map((target) => target.id)).toEqual([7]);
    expect(opened.targets.other).toEqual([]);
    // Việc thuộc tổ hợp chưa có đoạn trích vẫn có ở groupTasks (mục Công việc của tổ hợp)
    expect(opened.groups.map((group) => group.task.id)).not.toContain(7);
    expect(opened.groupTasks?.map((task) => task.id)).toEqual([7]);
    const added = CiteSchema.parse((await call(owner, 'post', taskCitesPath(7)).send({ fileId, place: { page: 1 }, text: 'Trích từ tệp riêng' }).expect(201)).body);

    // Trình Preview của tổ hợp: tệp gốc của mọi nguồn rồi tệp riêng, đoạn trích của mọi tệp, việc thuộc tổ hợp lên trước; tệp riêng không gửi groupId vẫn là của tổ hợp
    const listed = FileCitesResponseSchema.parse((await call(owner, 'get', fileCitesPath(fileId)).expect(200)).body);
    expect(listed.files.map((file) => file.id)).toEqual(['df1', fileId]);
    expect(listed.groups.map((group) => group.task.id)).toEqual([7, 1, 4]);
    expect(listed.groupTasks?.map((task) => task.id)).toEqual([7]);
    expect(FileCitesResponseSchema.parse((await call(owner, 'get', fileCitesPath('df1')).expect(200)).body).groupTasks).toBeNull();
    const fromSource = FileCitesResponseSchema.parse((await call(owner, 'get', `${fileCitesPath('df1')}?taskId=7&groupId=${created.id}`).expect(200)).body);
    expect(fromSource.files.map((file) => file.id)).toEqual(['df1', fileId]);
    expect(fromSource.targets.linked[0]!.id).toBe(7);
    expect((await call(owner, 'get', `${fileCitesPath('df2')}?groupId=${created.id}`).expect(404)).body.message).toBeDefined();
    await call(owner, 'get', `${fileCitesPath('df1')}?groupId=khong-co`).expect(404);
    await call(await loginAs(app, 'u7'), 'get', `${fileCitesPath('df1')}?groupId=${created.id}`).expect(404);

    // Form việc lưu đoạn trích của tệp riêng; việc thuộc tổ hợp không là Việc khác của tệp gốc ngoài tổ hợp
    const saved = TaskCitesResponseSchema.parse(
      (await call(owner, 'put', taskCitesPath(7)).send({ cites: [{ id: added.id, fileId, place: { page: 1 }, text: 'Đã sửa' }] }).expect(200)).body,
    );
    expect(saved.cites.map((cite) => cite.text)).toEqual(['Đã sửa']);
    const s3File = (await prisma.source.findUniqueOrThrow({ where: { id: 's3' } })).fileId;
    expect(FileCitesResponseSchema.parse((await call(owner, 'get', `${fileCitesPath(s3File)}?teamId=t1`).expect(200)).body).targets.other.map((target) => target.id)).not.toContain(7);
    expect((await call(owner, 'post', taskCitesPath(7)).send({ fileId: s3File, place: { page: 1 }, text: 'Thử' }).expect(422)).body.message).toBe(CITE_MESSAGES.fileNotAllowed);
  });

  it('trích từ video: khung hình (thời điểm + khung), lời nói (mốc giờ); thiếu thời điểm 422', async () => {
    const owner = await loginAs(app, 'u2');
    // Việc 7 về chưa gắn nguồn, tổ hợp (mỗi việc một nguồn)
    await app.get(PrismaService).task.update({ where: { id: 7 }, data: { groupId: null } });
    await app.get(PrismaService).taskSource.deleteMany({ where: { taskId: 7 } });
    const add = (place: object, status: number) => call(owner, 'post', taskCitesPath(7)).send({ fileId: 'df15', place, text: 'Câu trích video' }).expect(status);
    const frame = CiteSchema.parse((await add({ at: 3.48, box: [10, 10, 40, 20] }, 201)).body);
    const speech = CiteSchema.parse((await add({ start: '00:00:02', end: '00:00:06' }, 201)).body);
    expect((await add({ box: [10, 10, 40, 20] }, 422)).body.message).toBe(CITE_MESSAGES.placeNotFit);
    const response = FileCitesResponseSchema.parse((await call(owner, 'get', fileCitesPath('df15')).expect(200)).body);
    expect(response.groups.flatMap((group) => group.cites.map((cite) => cite.place))).toEqual([frame.place, speech.place]);
    await Promise.all([frame, speech].map((cite) => call(owner, 'delete', citePath(cite.id)).expect(204)));
    await app.get(PrismaService).taskSource.deleteMany({ where: { taskId: 7, sourceId: 's14' } });
  });
});
