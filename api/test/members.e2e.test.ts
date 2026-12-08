/* Test nhóm API members (thẻ Thành viên): bảng thành viên (kèm Việc chưa xong), Xuất Excel, đổi vai trò, khung Công việc theo thành viên. Cần database đã migrate và seed (nhóm mẫu t1–t4).
   Nhóm mẫu chỉ đọc; đổi vai trò thử trên nhóm do tài khoản test tạo (xóa khi xong). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import ExcelJS from 'exceljs';
import request from 'supertest';
import {
  COMMON_MESSAGES,
  MEMBER_MESSAGES,
  MEMBER_WORK_MESSAGES,
  MEMBERSHIP_MESSAGES,
  MemberWorkResponseSchema,
  TEAM_PERMISSION_MESSAGES,
  TeamMembersResponseSchema,
  TeamSchema,
  listQueryParams,
  memberWorkPath,
  membersExportPath,
  vietnamNow,
  type ListQuery,
  type MemberWorkQuery,
} from '@qlcv/shared';
import { PrismaService } from '../src/common/prisma.service';
import { createTestApp } from './create-test-app';
import { createTestUser, deleteTestUsers, loginAs } from './test-users';

/** Email của các tài khoản test tạo ra (xóa sau khi xong) */
const TEST_EMAIL_PREFIX = 'thu-thanh-vien-';

/** Lần hỏi trang mặc định: trang 1, chưa tìm, sắp xếp, lọc. */
const FIRST_PAGE: ListQuery = { page: 1, pageSize: 20, search: '', sort: [], filters: { join: 'and', children: [] } };

describe('members', () => {
  let app: INestApplication;

  /**
   * Gọi một API dưới /api/teams.
   * @returns  request Supertest đã gắn cookie
   */
  const call = (cookie: string, method: 'get' | 'post' | 'put', path: string) => request(app.getHttpServer())[method](`/api/teams${path}`).set('Cookie', cookie);

  /**
   * Gọi một đường dẫn đầy đủ (sau /api), vd đường dẫn Xuất Excel dựng bằng membersExportPath.
   * @returns  request Supertest đã gắn cookie
   */
  const download = (cookie: string, path: string) => request(app.getHttpServer()).get(`/api${path}`).set('Cookie', cookie);

  /**
   * Một trang thành viên.
   * @param cookie     người xem
   * @param teamId     id nhóm
   * @param listQuery  tìm, sắp xếp, lọc, trang
   * @returns          trang đã kiểm schema
   */
  const membersPage = async (cookie: string, teamId: string, listQuery: Partial<ListQuery> = {}) =>
    TeamMembersResponseSchema.parse(
      (await call(cookie, 'get', `/${teamId}/members?${new URLSearchParams(listQueryParams({ ...FIRST_PAGE, ...listQuery }))}`).expect(200)).body,
    );

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await deleteTestUsers(app, TEST_EMAIL_PREFIX);
    await app.close();
  });

  it('bảng thành viên: xếp theo vai trò rồi họ tên, tìm, lọc theo vai trò, khóa bỏ chủ nhóm', async () => {
    const viewer = await loginAs(app, 'u4');
    const page = await membersPage(viewer, 't1', { pageSize: 5 });
    expect(page.total).toBe(14);
    expect(page.members).toHaveLength(5);
    expect(page.members.map((member) => member.role.name)).toEqual(['Trưởng phòng', 'Trưởng phòng', 'Người phê duyệt', 'Chuyên viên', 'Chuyên viên']);
    expect(page.filterOptions.role?.map((option) => option.label)).toEqual(['Trưởng phòng', 'Người phê duyệt', 'Chuyên viên']);
    const owner = page.members.find((member) => member.id === 'u2');
    expect(owner).toMatchObject({ isOwner: true, isManager: true, removeBlock: 'owner' });
    expect(page.members.find((member) => member.id === 'u1')?.removeBlock).toBeNull();

    // Tìm theo vai trò; lọc Vai trò = Người phê duyệt
    expect((await membersPage(viewer, 't1', { search: 'phe duyet' })).members.map((member) => member.id)).toEqual(['u3']);
    const filtered = await membersPage(viewer, 't1', {
      filters: { join: 'and', children: [{ fieldKey: 'role', operator: 'equals', value: 't1-r2', from: '', to: '' }] },
    });
    expect(filtered.members.map((member) => member.id)).toEqual(['u3']);

    // Tham số sai: 422; người ngoài nhóm: 404
    expect((await call(viewer, 'get', '/t1/members?sort=khongco:asc').expect(422)).body.message).toBe(COMMON_MESSAGES.listQuery);
    await call(await loginAs(app, 'u7'), 'get', '/t1/members').expect(404);
  });

  it('Việc chưa xong: số việc Đã giao / Đang làm người đó theo dõi hoặc thực hiện; sắp xếp được', async () => {
    const viewer = await loginAs(app, 'u4');
    const prisma = app.get(PrismaService);
    const page = await membersPage(viewer, 't1', { sort: [{ id: 'openTasks', desc: true }] });
    for (const member of page.members) {
      const expected = await prisma.task.count({
        where: { teamId: 't1', status: { in: ['assigned', 'doing'] }, OR: [{ followerId: member.id }, { doers: { some: { userId: member.id } } }] },
      });
      expect(member.openTasks, member.name).toBe(expected);
    }
    expect(page.members.some((member) => member.openTasks > 0)).toBe(true);
    const counts = page.members.map((member) => member.openTasks);
    expect(counts).toEqual([...counts].sort((first, second) => second - first));
  });

  it('Xuất Excel: đúng các dòng đang khớp, đầu sheet ghi tìm kiếm; không dòng nào khớp thì 422', async () => {
    const viewer = await loginAs(app, 'u4');
    const response = await download(viewer, membersExportPath('t1', { ...FIRST_PAGE, search: 'trưởng phòng' }))
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(response.headers['content-disposition']).toContain("filename*=UTF-8''thanh-vien-phong-dao-tao.xlsx");

    // Đọc lại file: tiêu đề, đầu sheet, hàng tiêu đề cột, hai Trưởng phòng (chủ nhóm có ghi chú)
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(response.body as Parameters<typeof workbook.xlsx.load>[0]);
    const sheet = workbook.getWorksheet('Thành viên')!;
    const rowValues = (rowNumber: number) => (sheet.getRow(rowNumber).values as unknown[]).slice(1);
    expect(rowValues(1)[0]).toBe('DANH SÁCH THÀNH VIÊN');
    expect(rowValues(2).slice(0, 2)).toEqual(['Nhóm', 'Phòng Đào tạo']);
    expect(rowValues(3).slice(0, 2)).toEqual(['Tìm kiếm', 'trưởng phòng']);
    expect(rowValues(4).slice(0, 2)).toEqual(['Số thành viên', '2/14']);
    expect(rowValues(7)).toEqual(['STT', 'Họ tên', 'Email', 'Vai trò', 'Việc chưa xong']);
    expect(rowValues(8)[3]).toBe('Trưởng phòng');
    expect([rowValues(8)[1], rowValues(9)[1]]).toContain(`${(await app.get(PrismaService).user.findUniqueOrThrow({ where: { id: 'u2' } })).name} (Chủ nhóm)`);

    // Không dòng nào khớp
    expect((await download(viewer, membersExportPath('t1', { ...FIRST_PAGE, search: 'khong ai ten nay' })).expect(422)).body.message).toBe(MEMBER_MESSAGES.exportEmpty);
  });

  it('đổi vai trò: chỉ người Quản lí nhóm; nhóm phải còn người quản lí; vai trò phải có trong nhóm; thiếu quyền xem thì không thấy bảng', async () => {
    const owner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const joiner = await createTestUser(app, TEST_EMAIL_PREFIX);
    const team = TeamSchema.parse(
      (
        await call(owner.cookie, 'post', '')
          .send({ name: 'Nhóm thành viên', tag: `T${Math.random().toString(36).slice(2, 8)}`, visibility: 'public', approveIn: false, approveOut: false })
          .expect(201)
      ).body,
    );
    const [leaderRole, memberRole] = team.roles;
    await call(joiner.cookie, 'post', `/${team.id}/join`).expect(200);
    const rolePath = (userId: string) => `/${team.id}/members/${userId}/role`;

    // Người không có quyền Quản lí nhóm: 403
    expect((await call(joiner.cookie, 'put', rolePath(joiner.userId)).send({ roleId: leaderRole!.id }).expect(403)).body.message).toBe(TEAM_PERMISSION_MESSAGES.manage);

    // Người quản lí cuối cùng không tự hạ vai trò được; vai trò lạ, người ngoài nhóm
    expect((await call(owner.cookie, 'put', rolePath(owner.userId)).send({ roleId: memberRole!.id }).expect(422)).body.message).toBe(MEMBER_MESSAGES.lastManager);
    expect((await call(owner.cookie, 'put', rolePath(joiner.userId)).send({ roleId: 'khong-co' }).expect(422)).body.message).toBe(MEMBERSHIP_MESSAGES.roleNotFound);
    expect((await call(owner.cookie, 'put', rolePath('u1')).send({ roleId: memberRole!.id }).expect(404)).body.message).toBe(MEMBERSHIP_MESSAGES.notMember);

    // Lên Trưởng nhóm: có hai người quản lí, chủ nhóm hạ mình được
    await call(owner.cookie, 'put', rolePath(joiner.userId)).send({ roleId: leaderRole!.id }).expect(204);
    await call(owner.cookie, 'put', rolePath(owner.userId)).send({ roleId: memberRole!.id }).expect(204);
    const page = await membersPage(joiner.cookie, team.id);
    expect(page.members.map((member) => [member.id, member.role.id])).toEqual([
      [joiner.userId, leaderRole!.id],
      [owner.userId, memberRole!.id],
    ]);

    // Vai trò không có quyền xem thành viên: không xem bảng, không xuất được
    await app.get(PrismaService).role.update({ where: { id: memberRole!.id }, data: { permissions: [] } });
    expect((await call(owner.cookie, 'get', `/${team.id}/members`).expect(403)).body.message).toBe(TEAM_PERMISSION_MESSAGES.viewMembers);
    await call(owner.cookie, 'get', `/${team.id}/members/export`).expect(403);
  });

  it('Công việc theo thành viên: mỗi thành viên một hàng, cột theo kì; Xuất Excel sheet Tổng + mỗi việc; tham số sai, chưa chọn việc thì 422', async () => {
    const viewer = await loginAs(app, 'u4');
    const query: MemberWorkQuery = { view: 'year', date: vietnamNow().slice(0, 10), byDay: false, role: 'both', status: 'all', tasks: null };
    const table = MemberWorkResponseSchema.parse((await download(viewer, memberWorkPath('table', 't1', query)).expect(200)).body);
    expect(table.cols).toHaveLength(12);
    expect(table.rows).toHaveLength(await app.get(PrismaService).member.count({ where: { teamId: 't1' } }));
    expect(table.names.length).toBeGreaterThan(0);
    expect(table.rows.map((row) => row.total)).toEqual(table.rows.map((row) => row.total).sort((first, second) => second - first));
    // Cả hai: có cột Lượt đăng kí; seed có việc tự đăng kí trong năm nên có người có lượt đăng kí; Theo dõi thì không
    expect(table.showRegs).toBe(true);
    expect(table.rows.some((row) => row.regs > 0)).toBe(true);
    const following = MemberWorkResponseSchema.parse((await download(viewer, memberWorkPath('table', 't1', { ...query, role: 'follower' })).expect(200)).body);
    expect(following.showRegs).toBe(false);

    // Xuất Excel một việc: sheet Tổng và sheet của việc đó
    const [name] = table.names;
    const response = await download(viewer, memberWorkPath('export', 't1', { ...query, tasks: [name!] }))
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(response.headers['content-disposition']).toContain(`cong-viec-theo-thanh-vien-phong-dao-tao-${query.date.slice(0, 4)}.xlsx`);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(response.body as Parameters<typeof workbook.xlsx.load>[0]);
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(['Tổng', name!.slice(0, 31).trimEnd()]);

    // Sai tham số, chưa chọn việc, người ngoài nhóm
    expect((await download(viewer, `/teams/t1/member-work?view=day`).expect(422)).body.message).toBe(MEMBER_WORK_MESSAGES.badQuery);
    expect((await download(viewer, memberWorkPath('export', 't1', { ...query, tasks: [] })).expect(422)).body.message).toBe(MEMBER_WORK_MESSAGES.exportNoPick);
    await download(await loginAs(app, 'u7'), memberWorkPath('table', 't1', query)).expect(404);
  });
});
