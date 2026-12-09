/* HỢP ĐỒNG nhóm API Vào, ra nhóm (docs 08): lời mời, xin vào, xin rời, duyệt, rời nhóm, bỏ khỏi nhóm.
   Mỗi người có nhiều nhất một việc chờ ở một nhóm, nên phía người dùng gọi theo nhóm (/teams/:teamId/join, /my-request), không cần id yêu cầu.
   Lưu ngay (docs 09): nhận lời, tham gia, rời nhóm, từ chối lời mời, hủy yêu cầu của mình, gửi lời mời.
   Chờ 10 giây hoàn tác rồi mới gọi: duyệt, từ chối, hủy lời mời ở khung Chờ xử lí; bỏ khỏi nhóm. */
import { z } from 'zod';
import { MEMBER_BLOCKS, MEMBERSHIP_REQUEST_KINDS } from '../aux-schema/teams--requests';
import { TEAM_INVITE_EMAIL_PATTERN } from '../business-rules/teams--membership';
import { SaveMemberInfoRequestSchema } from './member-info';
import { PublicTeamSchema } from './teams';
import { ListPageMetaSchema, PersonSchema } from './common';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const MEMBERSHIP_ENDPOINTS = {
  /** GET → MyMembershipRequestsResponse: lời mời gửi tới mình, nhóm mình đã xin vào đang chờ duyệt (Nhóm của tôi). Đặt trước /teams/:teamId */
  mine: '/teams/my-requests',
  /** POST multipart (MEMBER_INFO_FORM_PARTS: JoinTeamRequest, tệp tự điền mới) → JoinTeamResponse: nhận lời mời, hoặc tham gia nhóm công khai, kèm thông tin nhóm yêu cầu (đủ trường bắt buộc). Vào luôn hoặc gửi yêu cầu chờ duyệt */
  join: '/teams/:teamId/join',
  /** DELETE → 204: bỏ việc chờ của mình ở nhóm: từ chối lời mời, hủy yêu cầu vào, hủy yêu cầu rời */
  myRequest: '/teams/:teamId/my-request',
  /** POST → LeaveTeamResponse: rời nhóm, hoặc gửi yêu cầu rời (nhóm duyệt lúc ra) */
  leave: '/teams/:teamId/leave',
  /** GET ?<một trang> (listQueryParams ở common.ts; chỉ page, pageSize) → TeamMembershipRequestsResponse: một trang của khung Chờ xử lí, cũ trước
      (người duyệt thấy hết; người mời thấy lời mời mình gửi) */
  requests: '/teams/:teamId/requests',
  /** POST InviteRequest → MembershipRequest (201): mời một người bằng Gmail (quyền Mời thành viên hoặc Quản lí nhóm) */
  invites: '/teams/:teamId/invites',
  /** DELETE → 204: từ chối yêu cầu vào / rời, hủy lời mời (người duyệt; người mời hủy được lời mời của mình) */
  request: '/teams/:teamId/requests/:requestId',
  /** POST → 204: duyệt yêu cầu vào / rời (quyền Duyệt thành viên hoặc Quản lí nhóm) */
  approve: '/teams/:teamId/requests/:requestId/approve',
  /** DELETE → 204: bỏ một người khỏi nhóm (quyền Quản lí nhóm) */
  member: '/teams/:teamId/members/:userId',
} as const;

type TeamScopedEndpoint = Exclude<keyof typeof MEMBERSHIP_ENDPOINTS, 'mine'>;

/**
 * Đường dẫn API vào, ra nhóm, điền sẵn id.
 * @param endpoint  tên đường dẫn trong MEMBERSHIP_ENDPOINTS (trừ mine)
 * @param ids       teamId, và requestId / userId khi đường dẫn có
 * @returns         vd membershipPath('approve', { teamId: 't1', requestId: 'q1' }) → '/teams/t1/requests/q1/approve'
 */
export function membershipPath(endpoint: TeamScopedEndpoint, ids: { teamId: string; requestId?: string; userId?: string }): string {
  return MEMBERSHIP_ENDPOINTS[endpoint].replace(/:(teamId|requestId|userId)/g, (_match, name: keyof typeof ids) => encodeURIComponent(ids[name] ?? ''));
}

/* ---------- Dữ liệu gửi / nhận ---------- */


/** Lời mời gửi tới mình (Nhóm của tôi, mục Lời mời). Nhóm riêng tư cũng hiện tên ở đây (người được mời thấy được). */
export const InviteToMeSchema = z.object({
  team: PublicTeamSchema,
  invitedBy: PersonSchema,
  /** giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  at: z.string(),
  /** nhận lời xong phải chờ duyệt */
  needsReview: z.boolean(),
});
export type InviteToMe = z.infer<typeof InviteToMeSchema>;

/** Nhóm mình đã xin vào, đang chờ duyệt (Nhóm của tôi, mục Đang chờ duyệt). */
export const MyJoinRequestSchema = z.object({ team: PublicTeamSchema, at: z.string() });
export type MyJoinRequest = z.infer<typeof MyJoinRequestSchema>;

/** Trả về từ GET /teams/my-requests. Cũ trước. */
export const MyMembershipRequestsResponseSchema = z.object({ invites: z.array(InviteToMeSchema), joinRequests: z.array(MyJoinRequestSchema) });
export type MyMembershipRequestsResponse = z.infer<typeof MyMembershipRequestsResponseSchema>;

/** Body của POST /teams/:teamId/join: thông tin nhóm yêu cầu (như PUT my-info); nhóm không yêu cầu gì thì không cần gửi. */
export const JoinTeamRequestSchema = z.object({ answers: SaveMemberInfoRequestSchema.shape.answers.default({}) }).default({ answers: {} });
export type JoinTeamRequest = z.input<typeof JoinTeamRequestSchema>;

/** Trả về từ POST /teams/:teamId/join: joined = đã vào (mở trang nhóm) · pending = đã gửi yêu cầu chờ duyệt. */
export const JoinTeamResponseSchema = z.object({ status: z.enum(['joined', 'pending']) });
export type JoinTeamResponse = z.infer<typeof JoinTeamResponseSchema>;

/** Trả về từ POST /teams/:teamId/leave: left = đã rời · pending = đã gửi yêu cầu rời chờ duyệt. */
export const LeaveTeamResponseSchema = z.object({ status: z.enum(['left', 'pending']) });
export type LeaveTeamResponse = z.infer<typeof LeaveTeamResponseSchema>;

/** Một việc chờ ở khung Chờ xử lí. */
export const MembershipRequestSchema = z.object({
  id: z.string(),
  kind: z.enum(MEMBERSHIP_REQUEST_KINDS),
  /** người được mời / người xin vào / người xin rời */
  user: PersonSchema.extend({ email: z.string() }),
  /** người mời (lời mời; yêu cầu vào sau khi nhận lời mời); không có: null */
  invitedBy: PersonSchema.nullable(),
  /** giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  at: z.string(),
  /** xin rời mà người đó là chủ nhóm / người quản lí cuối cùng: nút Duyệt khóa kèm lí do; còn lại null */
  leaveBlock: z.enum(MEMBER_BLOCKS).nullable(),
});
export type MembershipRequest = z.infer<typeof MembershipRequestSchema>;

/** Trả về từ GET /teams/:teamId/requests: một trang, cũ trước. */
export const TeamMembershipRequestsResponseSchema = ListPageMetaSchema.extend({ requests: z.array(MembershipRequestSchema) });
export type TeamMembershipRequestsResponse = z.infer<typeof TeamMembershipRequestsResponseSchema>;

/* ---------- Câu thông báo ---------- */

export const MEMBERSHIP_MESSAGES = {
  /** POST join: vào luôn · gửi yêu cầu */
  joined: (teamName: string) => `Đã tham gia nhóm ${teamName}.`,
  joinRequested: (teamName: string) => `Đã gửi yêu cầu tham gia nhóm ${teamName}.`,
  /** DELETE my-request, theo loại việc chờ */
  inviteDeclined: (teamName: string) => `Đã từ chối lời mời vào ${teamName}.`,
  joinCanceled: (teamName: string) => `Đã hủy yêu cầu vào ${teamName}.`,
  leaveCanceled: 'Đã hủy yêu cầu rời nhóm.',
  /** POST leave: rời luôn · gửi yêu cầu */
  left: (teamName: string) => `Đã rời nhóm ${teamName}.`,
  leaveRequested: 'Đã gửi yêu cầu rời nhóm.',
  /** POST invites */
  invited: (name: string, email: string) => `Đã mời ${name} (${email}).`,
  /** khung Chờ xử lí */
  joinApproved: (name: string) => `Đã duyệt ${name} vào nhóm.`,
  leaveApproved: (name: string) => `Đã duyệt ${name} rời nhóm.`,
  rejected: (name: string) => `Đã từ chối yêu cầu của ${name}.`,
  inviteCanceled: (name: string) => `Đã hủy lời mời ${name}.`,
  /** DELETE members/:userId */
  removed: (name: string) => `Đã bỏ ${name} khỏi nhóm.`,

  /** Ô Gmail ở hộp Mời vào nhóm (422) */
  emailRequired: 'Nhập địa chỉ Gmail.',
  emailInvalid: 'Địa chỉ Gmail không hợp lệ.',
  noAccount: 'Chưa có tài khoản dùng Gmail này.',
  alreadyMember: (name: string) => `${name} đã ở trong nhóm.`,
  alreadyInvited: (name: string) => `${name} đã được mời, đang chờ nhận lời.`,
  alreadyRequested: (name: string) => `${name} đang xin vào nhóm, duyệt ở khung Chờ xử lí.`,
  /** Vai trò chọn ở hộp mời không có trong nhóm (422) */
  roleNotFound: 'Vai trò này không có trong nhóm.',

  /** POST join vào nhóm riêng tư không có lời mời, nhóm không có (404) */
  cannotJoin: 'Không có nhóm này, hoặc nhóm chỉ nhận người được mời.',
  /** POST join khi đã ở nhóm (409) */
  alreadyInTeam: 'Bạn đã ở nhóm này.',
  /** POST join khi đã xin vào, đang chờ duyệt (409) */
  joinPending: 'Bạn đã gửi yêu cầu tham gia, đang chờ duyệt.',
  /** POST leave khi đã gửi yêu cầu rời (409) */
  leavePending: 'Bạn đã gửi yêu cầu rời nhóm, đang chờ duyệt.',
  /** Yêu cầu đã được xử lí, đã hủy, hoặc không có (404) */
  requestGone: 'Yêu cầu này không còn (đã được xử lí hoặc đã hủy).',
  /** Người mời (không phải người duyệt) hủy lời mời của người khác, hoặc từ chối yêu cầu (403) */
  onlyOwnInvites: 'Bạn chỉ hủy được lời mời mình đã gửi.',
  /** Bỏ khỏi nhóm người không ở nhóm (404) */
  notMember: 'Người này không ở nhóm.',
  /** Body sai định dạng (422) */
  422: 'Thông tin chưa hợp lệ.',
} as const;

/** Body của POST /teams/:teamId/invites. roleId chỉ người có quyền Quản lí nhóm gửi; không gửi = vai trò mặc định lúc vào. */
export const InviteRequestSchema = z.object({
  email: z.string().trim().min(1, MEMBERSHIP_MESSAGES.emailRequired).regex(TEAM_INVITE_EMAIL_PATTERN, MEMBERSHIP_MESSAGES.emailInvalid),
  roleId: z.string().min(1).optional(),
});
export type InviteRequest = z.input<typeof InviteRequestSchema>;
