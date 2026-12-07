/* HỢP ĐỒNG nhóm API Nhóm (docs 03, 08): đường dẫn, dữ liệu gửi / nhận, câu thông báo. Frontend và backend cùng theo file này.
   Nhóm cá nhân không có ở nhóm API này (không hiện ở Nhóm của tôi, không sửa, xóa được): mở nhóm cá nhân như nhóm không có (404).
   Người ngoài nhóm mở nhóm cũng 404, kể cả nhóm công khai (nhóm công khai chỉ tìm thấy ở ô tìm nhóm, vào trang nhóm khi đã là thành viên). */
import { z } from 'zod';
import { TEAM_PERMISSION_IDS, TEAM_VISIBILITIES } from '../aux-schema/teams--permissions';
import type { TeamAccess } from '../business-rules/teams--permissions';
import { TEAM_FIELD_MESSAGES, TEAM_TAG_PATTERN } from '../business-rules/teams--basics';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const TEAM_ENDPOINTS = {
  /** GET → MyTeamsResponse: các nhóm mình đang ở (trừ nhóm cá nhân), cũ trước.
      POST TeamRequest → Team (201): tạo nhóm, mình là chủ nhóm, vai trò Trưởng nhóm */
  list: '/teams',
  /** GET ?q=<chữ gõ> → PublicTeamsResponse: nhóm công khai mình chưa ở, khớp tên, "tên#mã" hoặc "#mã" (từ 2 kí tự). Đặt trước /teams/:teamId */
  search: '/teams/search',
  /** GET → Team · PUT TeamRequest → Team (quyền Quản lí nhóm) · DELETE → 204 (chủ nhóm) */
  team: '/teams/:teamId',
  /** PUT TransferOwnerRequest → Team: chuyển chủ nhóm cho thành viên khác (chủ nhóm) */
  owner: '/teams/:teamId/owner',
} as const;

/**
 * Đường dẫn API của một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1'
 */
export function teamPath(teamId: string): string {
  return TEAM_ENDPOINTS.team.replace(':teamId', encodeURIComponent(teamId));
}

/**
 * Đường dẫn chuyển chủ nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/owner'
 */
export function teamOwnerPath(teamId: string): string {
  return TEAM_ENDPOINTS.owner.replace(':teamId', encodeURIComponent(teamId));
}

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Một người, gọn: id và họ tên. */
const PersonSchema = z.object({ id: z.string(), name: z.string() });

/** Phần chung của nhóm mọi người thấy được (thẻ ở kết quả tìm nhóm công khai). */
export const PublicTeamSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** mã sau dấu #, vd "2611" */
  tag: z.string(),
  visibility: z.enum(TEAM_VISIBILITIES),
  /** vào nhóm phải chờ duyệt */
  approveIn: z.boolean(),
  /** rời nhóm phải chờ duyệt */
  approveOut: z.boolean(),
  createdBy: PersonSchema,
  /** giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  createdAt: z.string(),
  memberCount: z.number().int().min(0),
});
export type PublicTeam = z.infer<typeof PublicTeamSchema>;

/** Nhóm mình đang ở: thêm chủ nhóm, số vai trò, vai trò và quyền của mình. */
export const TeamSchema = PublicTeamSchema.extend({
  owner: PersonSchema,
  roleCount: z.number().int().min(1),
  myRole: z.object({ id: z.string(), name: z.string() }),
  myPermissions: z.array(z.enum(TEAM_PERMISSION_IDS)),
});
export type Team = z.infer<typeof TeamSchema>;

/** Trả về từ GET /teams. */
export const MyTeamsResponseSchema = z.object({ teams: z.array(TeamSchema) });
export type MyTeamsResponse = z.infer<typeof MyTeamsResponseSchema>;

/** Trả về từ GET /teams/search. */
export const PublicTeamsResponseSchema = z.object({ teams: z.array(PublicTeamSchema) });
export type PublicTeamsResponse = z.infer<typeof PublicTeamsResponseSchema>;

/** Body của POST /teams, PUT /teams/:teamId (form Tạo nhóm / Sửa nhóm). */
export const TeamRequestSchema = z.object({
  name: z.string().trim().min(1, TEAM_FIELD_MESSAGES.nameRequired),
  tag: z.string().trim().min(1, TEAM_FIELD_MESSAGES.tagRequired).regex(TEAM_TAG_PATTERN, TEAM_FIELD_MESSAGES.tagPattern),
  visibility: z.enum(TEAM_VISIBILITIES),
  approveIn: z.boolean(),
  approveOut: z.boolean(),
});
export type TeamRequest = z.input<typeof TeamRequestSchema>;

/** Body của PUT /teams/:teamId/owner. */
export const TransferOwnerRequestSchema = z.object({ userId: z.string().min(1) });
export type TransferOwnerRequest = z.infer<typeof TransferOwnerRequestSchema>;

/**
 * Quyền của mình ở một nhóm, dựng từ nhóm API trả về (để gọi các hàm can… của shared).
 * @param team    nhóm mình đang ở
 * @param userId  id của mình
 * @returns       quyền của mình ở nhóm
 */
export function teamAccessOf(team: Team, userId: string): TeamAccess {
  return { isOwner: team.owner.id === userId, personal: false, permissions: team.myPermissions };
}

/* ---------- Câu thông báo ---------- */

export const TEAM_MESSAGES = {
  /** POST /teams thành công */
  created: (name: string, tag: string) => `Đã tạo nhóm ${name}#${tag}.`,
  /** PUT /teams/:teamId thành công */
  saved: 'Đã sửa nhóm.',
  /** DELETE /teams/:teamId thành công (hết 10 giây hoàn tác) */
  deleted: (name: string) => `Đã xóa nhóm ${name}.`,
  /** PUT /teams/:teamId/owner thành công */
  ownerTransferred: (name: string) => `Đã chuyển chủ nhóm cho ${name}.`,
  /** Nhóm không có, nhóm cá nhân, hoặc mình không ở nhóm (404) */
  404: 'Không có nhóm này, hoặc bạn không ở nhóm này.',
  /** Body sai định dạng (422) */
  422: 'Thông tin nhóm chưa hợp lệ.',
  /** Chuyển chủ nhóm cho người không ở nhóm, hoặc cho chính mình (422) */
  ownerNotMember: 'Chỉ chuyển được chủ nhóm cho một thành viên khác của nhóm.',
} as const;
