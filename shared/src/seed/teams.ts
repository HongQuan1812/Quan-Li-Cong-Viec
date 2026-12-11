/* Dữ liệu mẫu: các nhóm (theo bản mẫu artifact, SEED_TEAMS). Seed dev nạp lại mỗi lần bật / restart api.
   Có nhóm, vai trò, thành viên, việc chờ xử lí (lời mời, xin vào, xin rời), thông tin thành viên phải cung cấp.
   Cộng tác viên có trường kiểu Tệp Ảnh CCCD (như bản mẫu); Nguyễn Văn Khoa đã nộp, lấy từ trang Tôi.
   Thông tin thành viên đã điền (theo seed-member-info.js của bản mẫu): đều lấy từ trang Tôi, trỏ tới mã giá trị trong SEED_PROFILES.
   Nhóm cá nhân của từng người không nằm ở đây: tạo cùng tài khoản (api/src/teams/personal-team.ts). */
import type { InfoFileFormat, TeamInfoFieldKind } from '../aux-schema/teams--info-fields';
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
  /** Tệp: các định dạng nhận, dung lượng tối đa (MB); không có thì mặc định */
  accept?: readonly InfoFileFormat[];
  maxMB?: number;
}

/** Một câu trả lời thành viên đã điền: nối tới một giá trị trong hồ sơ (SEED_PROFILES). */
export interface SeedMemberInfo {
  userId: string;
  /** key của trường trong nhóm, vd 'tf1' */
  fieldKey: string;
  /** id giá trị trong hồ sơ, vd 'v-u1-p2' */
  profileValueId: string;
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
  /** thông tin thành viên đã điền */
  memberInfo: readonly SeedMemberInfo[];
  /** tag công việc, theo thứ tự tạo; không có thì nhóm chưa có tag công việc nào */
  taskTags?: readonly SeedTag[];
  /** tag nguồn (nguồn, tổ hợp), theo thứ tự tạo */
  sourceTags?: readonly SeedTag[];
}

/** Một tag mẫu. */
export interface SeedTag {
  /** id trong nhóm, vd 'tag1'; id thật trong database ghép thêm id nhóm */
  key: string;
  name: string;
}

/**
 * Thông tin đã điền của các thành viên Phòng Đào tạo: đủ cả, trừ Võ Quốc Huy, Đặng Ngọc Mai (như bản mẫu);
 * Lê Minh Anh dùng SĐT cơ quan, người khác SĐT cá nhân.
 * @param userIds  thành viên của nhóm
 * @returns        các câu trả lời
 */
function trainingOfficeInfo(userIds: readonly string[]): SeedMemberInfo[] {
  return userIds
    .filter((userId) => !['u5', 'u6'].includes(userId))
    .flatMap((userId) => [
      { userId, fieldKey: 'tf1', profileValueId: userId === 'u1' ? 'v-u1-p2' : `v-${userId}-p1` },
      { userId, fieldKey: 'tf2', profileValueId: `v-${userId}-d` },
    ]);
}

/**
 * SĐT, CCCD, Năm sinh của một thành viên Cộng tác viên (SĐT cá nhân).
 * @param userId  thành viên
 * @returns       ba câu trả lời
 */
const collaboratorBasics = (userId: string): SeedMemberInfo[] => [
  { userId, fieldKey: 'tf1', profileValueId: `v-${userId}-p1` },
  { userId, fieldKey: 'tf2', profileValueId: `v-${userId}-c` },
  { userId, fieldKey: 'tf3', profileValueId: `v-${userId}-d` },
];

/** Thành viên Phòng Đào tạo. */
const TRAINING_OFFICE_MEMBERS = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u9', 'u10', 'u11', 'u12', 'u13', 'u14', 'u15', 'u16'] as const;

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
    members: TRAINING_OFFICE_MEMBERS.map((userId) => [userId, userId === 'u1' || userId === 'u2' ? 'r1' : userId === 'u3' ? 'r2' : 'r3'] as const),
    requests: [{ id: 'q1', kind: 'leave', userId: 'u12', at: '2026-12-06T16:20' }],
    infoFields: [
      { key: 'tf1', label: 'Số điện thoại', kind: 'phone', required: true },
      { key: 'tf2', label: 'Ngày sinh', kind: 'date', required: false },
    ],
    memberInfo: trainingOfficeInfo(TRAINING_OFFICE_MEMBERS),
    taskTags: [
      { key: 'tag1', name: 'Khảo thí' },
      { key: 'tag2', name: 'Tốt nghiệp' },
      { key: 'tag3', name: 'Đăng ký học phần' },
    ],
    sourceTags: [
      { key: 'stag1', name: 'Kết luận' },
      { key: 'stag2', name: 'Khảo thí' },
      { key: 'stag3', name: 'Tuyển sinh' },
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
    sourceTags: [{ key: 'stag1', name: 'Tư vấn tuyển sinh' }],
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
      { key: 'tf7', label: 'Ảnh CCCD', kind: 'file', required: false },
    ],
    // Lê Minh Anh thiếu số tài khoản · Nguyễn Văn Khoa đủ · Bùi Gia Bảo chỉ có SĐT · Hồ Thanh Tâm chưa điền gì
    memberInfo: [
      ...collaboratorBasics('u1'),
      ...collaboratorBasics('u3'),
      { userId: 'u3', fieldKey: 'tf4', profileValueId: 'v-u3-b' },
      { userId: 'u3', fieldKey: 'tf7', profileValueId: 'v-u3-i' },
      { userId: 'u7', fieldKey: 'tf1', profileValueId: 'v-u7-p1' },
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
    memberInfo: [],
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
    memberInfo: [],
  },
];
