/* HỢP ĐỒNG nhóm API Nhóm (docs 03, 08): đường dẫn, dữ liệu gửi / nhận, câu thông báo. Frontend và backend cùng theo file này.
   Nhóm cá nhân không có ở nhóm API này (không hiện ở Nhóm của tôi, không sửa, xóa được): mở nhóm cá nhân như nhóm không có (404).
   Người ngoài nhóm mở nhóm cũng 404, kể cả nhóm công khai (nhóm công khai chỉ tìm thấy ở ô tìm nhóm, vào trang nhóm khi đã là thành viên). */
import { z } from 'zod';
import { TEAM_PERMISSION_IDS, TEAM_VISIBILITIES } from '../aux-schema/teams--permissions';
import type { MemberBlock } from '../aux-schema/teams--requests';
import { memberBlock } from '../business-rules/teams--membership';
import { TeamInfoFieldSchema, TeamRoleSchema } from './team-settings';
import { canManageTeam, type TeamAccess } from '../business-rules/teams--permissions';
import { TEAM_FIELD_MESSAGES, TEAM_TAG_PATTERN } from '../business-rules/teams--basics';
import { ListPageMetaSchema, PersonSchema } from './common';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const TEAM_ENDPOINTS = {
  /** GET → MyTeamsResponse: các nhóm mình đang ở (trừ nhóm cá nhân), cũ trước.
      POST TeamRequest → Team (201): tạo nhóm, mình là chủ nhóm, vai trò Trưởng nhóm */
  list: '/teams',
  /** GET ?<một trang> (listQueryParams ở common.ts; search là chữ gõ) → PublicTeamsResponse: một trang nhóm công khai mình chưa ở,
      khớp tên, "tên#mã" hoặc "#mã" (từ 2 kí tự), cũ trước. Đặt trước /teams/:teamId */
  search: '/teams/search',
  /** GET → Team · PUT TeamRequest → Team (quyền Quản lí nhóm) ·
      DELETE ?sources=<TeamDeleteSources, mặc định personal> → 204 (chủ nhóm): xóa nhóm, mọi việc; nguồn, tổ hợp của nhóm chuyển về cá nhân hoặc xóa (docs 06, mục Xóa) */
  team: '/teams/:teamId',
  /** GET → TeamDeleteInfo (chủ nhóm): số liệu cho hộp Xóa nhóm */
  deleteInfo: '/teams/:teamId/delete-info',
  /** PUT TransferOwnerRequest → Team: chuyển chủ nhóm cho thành viên khác (chủ nhóm) */
  owner: '/teams/:teamId/owner',
  /** POST OwnerVoteRequest → 204: bầu chủ nhóm (thành viên, nhóm đang bầu, mình chưa bầu; docs 08). Mọi người đã bầu thì chốt luôn.
      404 nhóm không đang bầu · 409 đã bầu · 422 người được bầu không ở nhóm */
  ownerVote: '/teams/:teamId/owner-vote',
} as const;

/**
 * Đường dẫn API bầu chủ nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/owner-vote'
 */
export function teamOwnerVotePath(teamId: string): string {
  return TEAM_ENDPOINTS.ownerVote.replace(':teamId', encodeURIComponent(teamId));
}

/**
 * Đường dẫn API của một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1'
 */
export function teamPath(teamId: string): string {
  return TEAM_ENDPOINTS.team.replace(':teamId', encodeURIComponent(teamId));
}

/**
 * Đường dẫn API số liệu cho hộp Xóa nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/delete-info'
 */
export function teamDeleteInfoPath(teamId: string): string {
  return TEAM_ENDPOINTS.deleteInfo.replace(':teamId', encodeURIComponent(teamId));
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
  /** số thành viên; nhóm riêng tư mà mình chưa ở (lời mời, đang chờ duyệt): null, người ngoài không biết nhóm riêng tư có bao nhiêu người */
  memberCount: z.number().int().min(0).nullable(),
});
export type PublicTeam = z.infer<typeof PublicTeamSchema>;

/** Nhóm mình đang ở: thêm chủ nhóm, các vai trò, vai trò và quyền của mình, việc chờ liên quan tới mình. */
export const TeamSchema = PublicTeamSchema.extend({
  /** mình đang ở nhóm: luôn biết số thành viên */
  memberCount: z.number().int().min(0),
  /** chủ nhóm; đang bầu chủ nhóm: null */
  owner: PersonSchema.nullable(),
  /** đang bầu chủ nhóm (chủ nhóm bị xóa tài khoản, docs 08): giờ hết hạn (giờ Việt Nam 'YYYY-MM-DDTHH:mm'), số người đã bầu, mình đã bầu chưa,
      các thành viên (ứng viên, vào nhóm trước đứng trước; mọi thành viên đều thấy, không cần quyền Xem thành viên); không bầu: null */
  ownerVote: z
    .object({
      endsAt: z.string(),
      votedCount: z.number().int().min(0),
      myVoted: z.boolean(),
      candidates: z.array(PersonSchema.extend({ roleName: z.string() })),
    })
    .nullable(),
  /** các vai trò, theo thứ tự ở thẻ Thiết lập (mọi thành viên xem được): chọn vai trò ở hộp Mời vào nhóm, biết vai trò mặc định lúc vào */
  roles: z.array(TeamRoleSchema).min(1),
  /** thông tin thành viên phải cung cấp (ngoài Họ tên, Email luôn có), theo thứ tự ở thẻ Thiết lập */
  infoFields: z.array(TeamInfoFieldSchema),
  /** id các trường mình đã điền (giá trị còn dùng được): thiếu trường bắt buộc thì trang nhóm bị chặn, trang Tôi ghi Đủ / Thiếu */
  myAnsweredFieldIds: z.array(z.string()),
  myRole: z.object({ id: z.string(), name: z.string() }),
  myPermissions: z.array(z.enum(TEAM_PERMISSION_IDS)),
  /** số thành viên có quyền Quản lí nhóm (biết mình có phải người quản lí cuối cùng không) */
  managerCount: z.number().int().min(0),
  /** lúc mình gửi yêu cầu rời nhóm, đang chờ duyệt; không có: null */
  myLeaveRequestAt: z.string().nullable(),
  /** số yêu cầu vào, rời đang chờ mình duyệt (số trên thẻ Thành viên); không duyệt được: 0 */
  reviewCount: z.number().int().min(0),
});
export type Team = z.infer<typeof TeamSchema>;

/** Trả về từ GET /teams. */
export const MyTeamsResponseSchema = z.object({ teams: z.array(TeamSchema) });
export type MyTeamsResponse = z.infer<typeof MyTeamsResponseSchema>;

/** Trả về từ GET /teams/search: một trang. */
export const PublicTeamsResponseSchema = ListPageMetaSchema.extend({ teams: z.array(PublicTeamSchema) });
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

/** Cách xử lí nguồn, tổ hợp của nhóm khi xóa nhóm: chuyển về nhóm cá nhân của người tạo · xóa cùng nhóm (trừ cái đang được việc ở nhóm khác dùng). */
export const TEAM_DELETE_SOURCES = ['personal', 'delete'] as const;
export type TeamDeleteSources = (typeof TEAM_DELETE_SOURCES)[number];

/** Query của DELETE /teams/:teamId. */
export const DeleteTeamQuerySchema = z.object({ sources: z.enum(TEAM_DELETE_SOURCES).default('personal') });
export type DeleteTeamQuery = z.input<typeof DeleteTeamQuerySchema>;

/** Trả về từ GET /teams/:teamId/delete-info: hộp Xóa nhóm (openDeleteTeam của bản mẫu). */
export const TeamDeleteInfoSchema = z.object({
  /** mọi việc của nhóm, số việc chưa xong */
  taskCount: z.number().int().min(0),
  openTaskCount: z.number().int().min(0),
  sourceCount: z.number().int().min(0),
  groupCount: z.number().int().min(0),
  /** nguồn, tổ hợp của nhóm đang được việc ở nhóm khác dùng: Xóa cùng nhóm vẫn chuyển về cá nhân */
  keptCount: z.number().int().min(0),
});
export type TeamDeleteInfo = z.infer<typeof TeamDeleteInfoSchema>;

/** Body của POST /teams/:teamId/owner-vote: người được bầu. */
export const OwnerVoteRequestSchema = z.object({ userId: z.string().min(1) });
export type OwnerVoteRequest = z.infer<typeof OwnerVoteRequestSchema>;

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
  return { isOwner: team.owner?.id === userId, personal: false, permissions: team.myPermissions };
}

/**
 * Mình có rời nhóm được không (nút Rời nhóm khóa kèm lí do).
 * @param team    nhóm mình đang ở
 * @param userId  id của mình
 * @returns       lí do chặn, null = rời được
 */
export function myLeaveBlock(team: Team, userId: string): MemberBlock | null {
  const access = teamAccessOf(team, userId);
  return memberBlock({ isOwner: access.isOwner, isManager: canManageTeam(access) }, team.managerCount);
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
  /** Thông tin nhóm, ô Chủ nhóm khi đang bầu */
  ownerVoting: 'Đang bầu',
  /** Hộp Bầu chủ nhóm */
  voteTitle: 'Bầu chủ nhóm',
  voteIntro: (endsAt: string) => `Tài khoản của chủ nhóm đã bị xóa. Chọn chủ nhóm mới, hết hạn lúc ${endsAt}. Nhiều phiếu nhất làm chủ nhóm, hòa thì bốc ngẫu nhiên.`,
  voteProgress: (voted: number, total: number) => `${voted}/${total} người đã bầu`,
  /** POST /teams/:teamId/owner-vote thành công */
  voted: (name: string) => `Đã bầu ${name}.`,
  /** Nhóm không đang bầu (404) */
  voteClosed: 'Nhóm không còn bầu chủ nhóm.',
  /** Đã bầu rồi (409) */
  alreadyVoted: 'Bạn đã bầu rồi.',
  /** Người được bầu không ở nhóm (422) */
  voteNotMember: 'Chỉ bầu được thành viên của nhóm.',
} as const;
