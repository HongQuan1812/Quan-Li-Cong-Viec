/* Dữ liệu mẫu: các nhóm (theo bản mẫu artifact, SEED_TEAMS). Seed dev nạp lại mỗi lần bật / restart api.
   Có nhóm, vai trò, thành viên, việc chờ xử lí (lời mời, xin vào, xin rời), thông tin thành viên phải cung cấp.
   Trường kiểu Tệp (Ảnh CCCD của Cộng tác viên ở bản mẫu) thêm ở bước Nguồn, khi có chỗ lưu tệp; giá trị thành viên đã điền: 3e.
   Nhóm cá nhân của từng người không nằm ở đây: tạo cùng tài khoản (api/src/teams/personal-team.ts). */
import type { TeamInfoFieldKind } from '../aux-schema/teams--info-fields';
import type { TeamPermission, TeamVisibility } from '../aux-schema/teams--permissions';
import type { MembershipRequestKind } from '../aux-schema/teams--requests';
import { ALL_TEAM_PERMISSIONS } from '../business-rules/teams--permissions';

export interface SeedTeamRole {
  /** id trong nhóm, vd 'r1'; id thật trong database ghép thêm id nhóm */
  key: string;
  name: string;
  permissions: readonly TeamPermission[];
}

export interface SeedMembershipRequest {
  id: string;
  kind: MembershipRequestKind;
  /** người được mời / xin vào / xin rời */
  userId: string;
  /** người mời (lời mời) */
  invitedBy?: string;
  /** giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  at: string;
}

export interface SeedTeamInfoField {
  /** id trong nhóm, vd 'tf1'; id thật trong database ghép thêm id nhóm */
  key: string;
  label: string;
  kind: TeamInfoFieldKind;
  required: boolean;
  /** các lựa chọn (Chọn một / Chọn nhiều) */
  options?: readonly string[];
}

export interface SeedTeam {
  id: string;
  name: string;
  tag: string;
  /** người tạo nhóm, cũng là chủ nhóm */
  createdBy: string;
  /** giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  createdAt: string;
  visibility: TeamVisibility;
  approveIn: boolean;
  approveOut: boolean;
  roles: readonly SeedTeamRole[];
  /** [id người dùng, key vai trò], theo thứ tự vào nhóm */
  members: readonly (readonly [string, string])[];
  /** việc chờ xử lí */
  requests: readonly SeedMembershipRequest[];
  /** thông tin thành viên phải cung cấp, theo thứ tự */
  infoFields: readonly SeedTeamInfoField[];
}

/** Hai vai trò "Thành viên" của các nhóm mẫu có cùng quyền. */
const MEMBER_PERMISSIONS: readonly TeamPermission[] = ['invite', 'viewMembers', 'create', 'postNews'];

export const SEED_TEAMS: readonly SeedTeam[] = [
  {
    id: 't1',
    name: 'Phòng Đào tạo',
    tag: '2611',
    createdBy: 'u2',
    createdAt: '2026-11-01T08:00',
    visibility: 'private',
    approveIn: true,
    approveOut: true,
    roles: [
      { key: 'r1', name: 'Trưởng phòng', permissions: ALL_TEAM_PERMISSIONS },
      {
        key: 'r2',
        name: 'Người phê duyệt',
        permissions: ['invite', 'approveMembers', 'viewMembers', 'create', 'approve', 'viewSources', 'editSources', 'shareSources', 'postNews', 'manageNews'],
      },
      { key: 'r3', name: 'Chuyên viên', permissions: ['invite', 'viewMembers', 'create', 'viewSources', 'postNews'] },
    ],
    members: [
      ['u1', 'r1'],
      ['u2', 'r1'],
      ['u3', 'r2'],
      ['u4', 'r3'],
      ['u5', 'r3'],
      ['u6', 'r3'],
      ['u9', 'r3'],
      ['u10', 'r3'],
      ['u11', 'r3'],
      ['u12', 'r3'],
      ['u13', 'r3'],
      ['u14', 'r3'],
      ['u15', 'r3'],
      ['u16', 'r3'],
    ],
    requests: [{ id: 'q1', kind: 'leave', userId: 'u12', at: '2026-12-06T16:20' }],
    infoFields: [
      { key: 'tf1', label: 'Số điện thoại', kind: 'phone', required: true },
      { key: 'tf2', label: 'Ngày sinh', kind: 'date', required: false },
    ],
  },
  {
    id: 't2',
    name: 'Cộng tác viên',
    tag: '1120',
    createdBy: 'u1',
    createdAt: '2026-11-20T09:00',
    visibility: 'public',
    approveIn: true,
    approveOut: false,
    roles: [
      { key: 'r1', name: 'Điều phối', permissions: ALL_TEAM_PERMISSIONS },
      { key: 'r2', name: 'Cộng tác viên', permissions: ['invite', 'viewMembers', 'postNews'] },
    ],
    members: [
      ['u1', 'r1'],
      ['u3', 'r2'],
      ['u7', 'r2'],
      ['u8', 'r2'],
    ],
    requests: [
      { id: 'q2', kind: 'join', userId: 'u5', at: '2026-12-07T08:15' },
      { id: 'q3', kind: 'invite', userId: 'u9', invitedBy: 'u7', at: '2026-12-05T10:00' },
    ],
    // Cùng ý với trường của Phòng Đào tạo nhưng đặt tên khác (SĐT / Số điện thoại, Năm sinh / Ngày sinh), như bản mẫu
    infoFields: [
      { key: 'tf1', label: 'SĐT', kind: 'phone', required: true },
      { key: 'tf2', label: 'CCCD', kind: 'number', required: true },
      { key: 'tf3', label: 'Năm sinh', kind: 'date', required: true },
      { key: 'tf4', label: 'Số tài khoản nhận thù lao', kind: 'number', required: true },
      { key: 'tf5', label: 'Cỡ áo đồng phục', kind: 'choice', required: false, options: ['S', 'M', 'L', 'XL'] },
      { key: 'tf6', label: 'Buổi có thể làm', kind: 'multi', required: false, options: ['Sáng', 'Chiều', 'Tối'] },
    ],
  },
  {
    id: 't3',
    name: 'Tình nguyện viên tuyển sinh',
    tag: '2511',
    createdBy: 'u4',
    createdAt: '2026-11-25T14:00',
    visibility: 'public',
    approveIn: false,
    approveOut: false,
    roles: [
      { key: 'r1', name: 'Trưởng nhóm', permissions: ALL_TEAM_PERMISSIONS },
      { key: 'r2', name: 'Thành viên', permissions: MEMBER_PERMISSIONS },
    ],
    members: [
      ['u4', 'r1'],
      ['u6', 'r2'],
    ],
    requests: [{ id: 'q4', kind: 'invite', userId: 'u1', invitedBy: 'u4', at: '2026-12-06T09:00' }],
    infoFields: [],
  },
  {
    id: 't4',
    name: 'CLB Pháp luật cộng đồng',
    tag: 'CLB',
    createdBy: 'u13',
    createdAt: '2026-11-28T10:00',
    visibility: 'public',
    approveIn: true,
    approveOut: true,
    roles: [
      { key: 'r1', name: 'Chủ nhiệm', permissions: ALL_TEAM_PERMISSIONS },
      { key: 'r2', name: 'Thành viên', permissions: MEMBER_PERMISSIONS },
    ],
    members: [
      ['u13', 'r1'],
      ['u14', 'r2'],
    ],
    requests: [],
    infoFields: [],
  },
];
