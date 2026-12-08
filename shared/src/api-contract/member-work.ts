/* HỢP ĐỒNG khung Công việc theo thành viên (docs 08, thẻ Thành viên; member-work.js của bản mẫu): lưới nhiệt người × thời gian, Xuất Excel.
   Quyền Xem thành viên (hoặc Quản lí nhóm). Chỉ là số liệu, đếm mọi việc của nhóm; mở được việc nào vẫn theo quyền xem việc.
   Máy chủ đếm (memberWorkTable của business-rules/member-work.ts), khung trên trang và file Excel ra cùng số. */
import { z } from 'zod';
import { PERIOD_VIEWS } from '../business-rules/periods';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const MEMBER_WORK_ENDPOINTS = {
  /** GET ?<MemberWorkQuery: memberWorkParams> → MemberWorkResponse */
  table: '/teams/:teamId/member-work',
  /** GET ?<như table> → file .xlsx: sheet "Tổng" rồi mỗi việc đang chọn một sheet. Chưa chọn việc nào: 422 */
  export: '/teams/:teamId/member-work/export',
} as const;

/** Vai trò được đếm: Thực hiện · Theo dõi · Cả hai (vừa thực hiện vừa theo dõi một việc tính 1). */
export const MEMBER_WORK_ROLES = ['doer', 'follower', 'both'] as const;
export type MemberWorkRole = (typeof MEMBER_WORK_ROLES)[number];
export const MEMBER_WORK_ROLE_LABEL: Record<MemberWorkRole, string> = { doer: 'Thực hiện', follower: 'Theo dõi', both: 'Cả hai' };

/** Trạng thái được đếm: Tất cả · Chưa xong · Đã xong. */
export const MEMBER_WORK_STATUSES = ['all', 'open', 'done'] as const;
export type MemberWorkStatus = (typeof MEMBER_WORK_STATUSES)[number];
export const MEMBER_WORK_STATUS_LABEL: Record<MemberWorkStatus, string> = { all: 'Tất cả', open: 'Chưa xong', done: 'Đã xong' };

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Các lựa chọn của khung (tham số GET). */
export const MemberWorkQuerySchema = z.object({
  view: z.enum(PERIOD_VIEWS),
  /** ngày mốc của kì 'YYYY-MM-DD' */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** tab Tháng: cột theo ngày thay cho theo tuần (ô Xem theo ngày) */
  byDay: z.boolean(),
  role: z.enum(MEMBER_WORK_ROLES),
  status: z.enum(MEMBER_WORK_STATUSES),
  /** tên các việc đang chọn ở ô Việc; null = tất cả việc (việc thêm sau cũng được tính) */
  tasks: z.array(z.string()).nullable(),
});
export type MemberWorkQuery = z.infer<typeof MemberWorkQuerySchema>;

/**
 * Tham số GET của các lựa chọn (tasks gửi dạng JSON; tất cả việc thì không gửi).
 * @param query  các lựa chọn
 * @returns      tham số
 */
export function memberWorkParams(query: MemberWorkQuery): Record<string, string> {
  return {
    view: query.view,
    date: query.date,
    role: query.role,
    status: query.status,
    ...(query.byDay ? { byDay: '1' } : {}),
    ...(query.tasks ? { tasks: JSON.stringify(query.tasks) } : {}),
  };
}

/**
 * Đọc tham số GET thành các lựa chọn.
 * @param params  tham số (chuỗi)
 * @returns       các lựa chọn; sai thì null
 */
export function parseMemberWorkQuery(params: Record<string, string | undefined>): MemberWorkQuery | null {
  let tasks: unknown = null;
  try {
    if (params.tasks !== undefined) tasks = JSON.parse(params.tasks);
  } catch {
    return null;
  }
  const parsed = MemberWorkQuerySchema.safeParse({ view: params.view, date: params.date, role: params.role, status: params.status, byDay: params.byDay === '1', tasks });
  return parsed.success ? parsed.data : null;
}

/**
 * Đường dẫn khung / Xuất Excel kèm các lựa chọn.
 * @param endpoint  table | export
 * @param teamId    id nhóm
 * @param query     các lựa chọn
 * @returns         vd '/teams/t1/member-work?view=month&date=2026-12-08&role=doer&status=all'
 */
export function memberWorkPath(endpoint: keyof typeof MEMBER_WORK_ENDPOINTS, teamId: string, query: MemberWorkQuery): string {
  // shared không có URLSearchParams: tự ghép tham số
  const search = Object.entries(memberWorkParams(query))
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    .join('&');
  return `${MEMBER_WORK_ENDPOINTS[endpoint].replace(':teamId', encodeURIComponent(teamId))}?${search}`;
}

/** Một cột của lưới: khoảng ngày [from, to), chữ tiêu đề (head: chữ chính, note: chữ nhỏ, noteFirst: chữ nhỏ đứng trên), chữ trong file Excel. */
export const MemberWorkColumnSchema = z.object({
  from: z.string(),
  to: z.string(),
  head: z.string(),
  note: z.string(),
  noteFirst: z.boolean(),
  text: z.string(),
});
export type MemberWorkColumn = z.infer<typeof MemberWorkColumnSchema>;

/** Một hàng: thành viên, số việc từng cột, tổng, lượt đăng kí (số việc tự đăng kí trong kì người đó đã đăng kí; không đếm thì 0). */
export const MemberWorkRowSchema = z.object({
  user: z.object({ id: z.string(), name: z.string() }),
  cells: z.array(z.number().int().min(0)),
  total: z.number().int().min(0),
  regs: z.number().int().min(0),
});
export type MemberWorkRow = z.infer<typeof MemberWorkRowSchema>;

/** Trả về từ GET /teams/:teamId/member-work. */
export const MemberWorkResponseSchema = z.object({
  /** tên các việc của nhóm để chọn ở ô Việc (A → Z) */
  names: z.array(z.string()),
  /** tên các việc đang xem (đã bỏ tên không còn) */
  picks: z.array(z.string()),
  /** chữ kì trong câu "Đang đếm", vd 'tháng 12/2026' */
  period: z.string(),
  /** đơn vị của một ô: tháng · tuần · ngày */
  unit: z.enum(['tháng', 'tuần', 'ngày']),
  cols: z.array(MemberWorkColumnSchema),
  /** có cột Lượt đăng kí: khi đếm Thực hiện hoặc Cả hai */
  showRegs: z.boolean(),
  /** nhiều việc lên trước, bằng nhau thì nhiều lượt đăng kí lên trước, rồi theo tên */
  rows: z.array(MemberWorkRowSchema),
});
export type MemberWorkResponse = z.infer<typeof MemberWorkResponseSchema>;

/* ---------- Câu thông báo ---------- */

export const MEMBER_WORK_MESSAGES = {
  /** Tham số sai (422) */
  badQuery: 'Lựa chọn của khung Công việc theo thành viên không hợp lệ.',
  /** Xuất Excel khi chưa chọn việc nào (422); cũng là lí do nút Xuất Excel khóa */
  exportNoPick: 'Chưa chọn việc nào ở ô Việc.',
} as const;
