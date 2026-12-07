/* Việc chờ xử lí của nhóm (docs 08, khung Chờ xử lí): lời mời chờ người được mời nhận, xin vào chờ duyệt, xin rời chờ duyệt.
   Mỗi người có nhiều nhất một việc chờ ở một nhóm (đã được mời thì không xin vào được, đang xin vào thì không mời được). */

export const MEMBERSHIP_REQUEST_KINDS = ['invite', 'join', 'leave'] as const;
export type MembershipRequestKind = (typeof MEMBERSHIP_REQUEST_KINDS)[number];

/** Nhãn nhỏ sau tên ở khung Chờ xử lí: Vào xanh lá · Rời vàng · Lời mời xám. */
export const MEMBERSHIP_REQUEST_KIND_LABEL: Record<MembershipRequestKind, string> = {
  invite: 'Lời mời',
  join: 'Vào',
  leave: 'Rời',
};

/** Lí do một người không rời / bị bỏ khỏi nhóm được: là chủ nhóm, hoặc là người có quyền Quản lí nhóm cuối cùng. */
export const MEMBER_BLOCKS = ['owner', 'lastManager'] as const;
export type MemberBlock = (typeof MEMBER_BLOCKS)[number];
