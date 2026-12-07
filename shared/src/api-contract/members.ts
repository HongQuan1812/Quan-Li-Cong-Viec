/* HỢP ĐỒNG nhóm API Thành viên (docs 08, thẻ Thành viên): bảng thành viên, Xuất Excel, đổi vai trò.
   Bỏ khỏi nhóm ở memberships.ts (DELETE /teams/:teamId/members/:userId), chuyển chủ nhóm ở teams.ts (PUT /teams/:teamId/owner).
   Đổi vai trò, chuyển chủ nhóm, bỏ khỏi nhóm: giao diện chờ 10 giây hoàn tác rồi mới gọi. */
import { z } from 'zod';
import type { ListQuery, ListSortRule } from '../aux-schema/lists';
import { MEMBER_BLOCKS } from '../aux-schema/teams--requests';
import type { TableField } from '../business-rules/lists--query';
import { LAST_MANAGER_ROLE_MESSAGE } from '../business-rules/teams--membership';
import { ListPageMetaSchema, listQueryParams } from './common';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const MEMBER_ENDPOINTS = {
  /** GET ?<một trang> (listQueryParams ở common.ts) → TeamMembersResponse: một trang thành viên, cột theo MEMBER_LIST_FIELDS
      (quyền Xem danh sách thành viên hoặc Quản lí nhóm) */
  list: '/teams/:teamId/members',
  /** GET ?<tìm, sắp xếp, lọc như list> → file .xlsx: mọi dòng đang khớp, theo thứ tự đang sắp (bỏ qua trang). Không dòng nào khớp: 422 */
  export: '/teams/:teamId/members/export',
  /** PUT ChangeRoleRequest → 204: đổi vai trò một thành viên (quyền Quản lí nhóm) */
  role: '/teams/:teamId/members/:userId/role',
} as const;

/**
 * Đường dẫn API thành viên, điền sẵn id.
 * @param endpoint  tên đường dẫn trong MEMBER_ENDPOINTS
 * @param ids       teamId, và userId khi đường dẫn có
 * @returns         vd memberPath('role', { teamId: 't1', userId: 'u2' }) → '/teams/t1/members/u2/role'
 */
export function memberPath(endpoint: keyof typeof MEMBER_ENDPOINTS, ids: { teamId: string; userId?: string }): string {
  return MEMBER_ENDPOINTS[endpoint].replace(/:(teamId|userId)/g, (_match, name: keyof typeof ids) => encodeURIComponent(ids[name] ?? ''));
}

/**
 * Đường dẫn Xuất Excel kèm tìm kiếm, sắp xếp, lọc đang dùng (không gửi trang).
 * @param teamId     id nhóm
 * @param listQuery  tìm kiếm, sắp xếp, lọc của bảng
 * @returns          vd '/teams/t1/members/export?search=an'
 */
export function membersExportPath(teamId: string, listQuery: ListQuery): string {
  const { page: _page, pageSize: _pageSize, ...params } = listQueryParams(listQuery);
  // shared không có URLSearchParams (không dùng thư viện của trình duyệt / Node): tự ghép tham số
  const search = Object.entries(params)
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    .join('&');
  return `${memberPath('export', { teamId })}${search ? `?${search}` : ''}`;
}

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Một dòng của bảng thành viên. */
export const TeamMemberSchema = z.object({
  /** id tài khoản */
  id: z.string(),
  name: z.string(),
  email: z.string(),
  /** position: thứ tự vai trò ở thẻ Thiết lập (sắp xếp cột Vai trò theo thứ tự này) */
  role: z.object({ id: z.string(), name: z.string(), position: z.number().int() }),
  isOwner: z.boolean(),
  /** vai trò có quyền Quản lí nhóm (biết đổi vai trò có làm nhóm hết người quản lí không) */
  isManager: z.boolean(),
  /** số việc người đó thực hiện hoặc theo dõi, chưa xong; chưa có Công việc (bước 4): null, hiện "—" */
  openTasks: z.number().int().min(0).nullable(),
  /** không bỏ khỏi nhóm được: chủ nhóm, người quản lí cuối cùng (nút Bỏ khỏi nhóm khóa kèm lí do); còn lại null */
  removeBlock: z.enum(MEMBER_BLOCKS).nullable(),
  /** số trường bắt buộc chưa điền (cột Thông tin: Đủ / Thiếu N); không có quyền Xem thông tin thành viên, hoặc nhóm không yêu cầu gì: null */
  missingInfo: z.number().int().min(0).nullable(),
});
export type TeamMember = z.infer<typeof TeamMemberSchema>;

/** Trả về từ GET /teams/:teamId/members: một trang thành viên, kèm tổng số dòng khớp và lựa chọn lọc. */
export const TeamMembersResponseSchema = ListPageMetaSchema.extend({ members: z.array(TeamMemberSchema) });
export type TeamMembersResponse = z.infer<typeof TeamMembersResponseSchema>;

/** Các cột của bảng thành viên (tìm theo họ tên, vai trò). Lựa chọn lọc Vai trò lấy từ dữ liệu. */
export const MEMBER_LIST_FIELDS: TableField<TeamMember>[] = [
  { key: 'name', label: 'Họ tên', type: 'text', getValue: (member) => member.name },
  {
    key: 'role',
    label: 'Vai trò',
    type: 'select',
    getValue: (member) => member.role.id,
    getLabel: (member) => member.role.name,
    getOrder: (member) => member.role.position,
  },
  { key: 'openTasks', label: 'Việc chưa xong', type: 'number', getValue: (member) => member.openTasks },
  {
    key: 'info',
    label: 'Thông tin',
    type: 'select',
    getValue: (member) => (member.missingInfo === null ? null : member.missingInfo > 0 ? 'miss' : 'ok'),
    getLabel: (member) => (member.missingInfo ? 'Thiếu thông tin' : 'Đủ thông tin'),
    options: [
      { value: 'miss', label: 'Thiếu thông tin' },
      { value: 'ok', label: 'Đủ thông tin' },
    ],
    getOrder: (member) => member.missingInfo ?? 0,
  },
];

/**
 * Các cột của bảng thành viên mình thấy: cột Thông tin chỉ khi có quyền Xem thông tin thành viên và nhóm có yêu cầu thông tin.
 * @param showInfo  có cột Thông tin không
 * @returns         các cột
 */
export const memberListFields = (showInfo: boolean): TableField<TeamMember>[] => (showInfo ? MEMBER_LIST_FIELDS : MEMBER_LIST_FIELDS.filter((field) => field.key !== 'info'));

/** Thứ tự bảng thành viên khi chưa chọn sắp xếp: theo vai trò (thứ tự ở thẻ Thiết lập), rồi họ tên A → Z. */
export const MEMBER_LIST_DEFAULT_SORTING: ListSortRule[] = [
  { id: 'role', desc: false },
  { id: 'name', desc: false },
];

/** Body của PUT /teams/:teamId/members/:userId/role. */
export const ChangeRoleRequestSchema = z.object({ roleId: z.string().min(1) });
export type ChangeRoleRequest = z.infer<typeof ChangeRoleRequestSchema>;

/* ---------- Câu thông báo ---------- */

export const MEMBER_MESSAGES = {
  /** PUT role thành công */
  roleChanged: (name: string) => `Đã đổi vai trò của ${name}.`,
  /** Đổi vai trò làm nhóm hết người quản lí (422) */
  lastManager: LAST_MANAGER_ROLE_MESSAGE,
  /** Xuất Excel khi không có dòng nào khớp (422); cũng là lí do nút Xuất Excel khóa */
  exportEmpty: 'Không có thành viên nào khớp tìm kiếm hoặc bộ lọc.',
} as const;
/* Vai trò không có trong nhóm, người không ở nhóm, body sai: dùng câu của MEMBERSHIP_MESSAGES (roleNotFound, notMember, 422). */
