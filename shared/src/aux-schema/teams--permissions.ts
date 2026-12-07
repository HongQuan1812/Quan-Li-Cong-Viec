/* Quyền trong nhóm (docs 03): 14 quyền, nhóm tự chọn quyền cho từng vai trò. Tên, mô tả hiện đúng như trong form vai trò.
   Khác vai trò ứng dụng (Admin / Người dùng, accounts--roles.ts): Admin không có quyền gì thêm trong nhóm. */

export const TEAM_PERMISSION_IDS = [
  'manage',
  'invite',
  'approveMembers',
  'viewMembers',
  'viewInfo',
  'settings',
  'seeAll',
  'create',
  'approve',
  'viewSources',
  'editSources',
  'shareSources',
  'postNews',
  'manageNews',
] as const;
export type TeamPermission = (typeof TEAM_PERMISSION_IDS)[number];

/** Tên quyền. */
export const TEAM_PERMISSION_LABEL: Record<TeamPermission, string> = {
  manage: 'Quản lí nhóm',
  invite: 'Mời thành viên',
  approveMembers: 'Duyệt thành viên',
  viewMembers: 'Xem thành viên',
  viewInfo: 'Xem thông tin thành viên',
  settings: 'Sửa thiết lập',
  seeAll: 'Xem mọi việc',
  create: 'Thêm việc',
  approve: 'Duyệt và giao việc',
  viewSources: 'Xem nguồn',
  editSources: 'Thêm, sửa nguồn',
  shareSources: 'Chia sẻ nguồn',
  postNews: 'Đăng tin',
  manageNews: 'Quản lí tin',
};

/** Mô tả quyền: mỗi dòng một việc được làm (form vai trò). */
export const TEAM_PERMISSION_DESCRIPTION: Record<TeamPermission, readonly string[]> = {
  manage: [
    'Bỏ người khỏi nhóm (trừ chủ nhóm); đổi vai trò của từng người',
    'Đổi tên nhóm; đặt nhóm công khai hoặc riêng tư, duyệt vào, ra nhóm',
    'Làm được mọi thứ của quyền Mời thành viên, Duyệt thành viên',
    'Luôn xem được thành viên và thông tin thành viên đã cung cấp',
  ],
  invite: [
    'Mời người khác vào nhóm bằng địa chỉ Gmail; người được mời nhận lời, điền thông tin nhóm yêu cầu rồi mới vào',
    'Nhóm duyệt khi vào: người được mời vẫn phải chờ duyệt, trừ khi người mời có quyền Duyệt thành viên',
    'Hủy lời mời mình đã gửi',
  ],
  approveMembers: [
    'Duyệt, từ chối yêu cầu tham gia, rời nhóm (khi nhóm bật xét duyệt)',
    'Xem thông tin người yêu cầu tham gia đã điền',
    'Hủy mọi lời mời đang chờ',
  ],
  viewMembers: [
    'Vào thẻ Thành viên: danh sách thành viên, vai trò của từng người',
    'Xuất danh sách thành viên ra Excel',
    'Xem khung Công việc theo thành viên: số việc của mọi người trong nhóm theo thời gian (chỉ là số liệu; mở được việc nào vẫn theo quyền Xem mọi việc)',
    'Có quyền Quản lí nhóm thì luôn xem được',
  ],
  viewInfo: [
    'Xem thông tin từng người đã cung cấp cho nhóm (SĐT, CCCD, tệp…): nút Xem thông tin ở thẻ Thành viên, chỉ xem',
    'Thấy cột Thông tin (Đủ / Thiếu) để biết ai còn thiếu',
    'Xuất Excel danh sách thành viên kèm thông tin đã cung cấp',
    'Cần thêm quyền Xem thành viên để vào thẻ Thành viên',
    'Có quyền Quản lí nhóm thì luôn xem được',
    'Thông tin của chính mình thì luôn xem, điền được; thông tin của người khác không ai sửa được',
  ],
  settings: [
    'Sửa mọi thứ ở thẻ Thiết lập: tạo, sửa, xóa vai trò và chọn quyền cho từng vai trò; thêm, sửa, bỏ thông tin thành viên phải cung cấp',
    'Không có quyền này thì chỉ xem thẻ Thiết lập',
  ],
  seeAll: [
    'Thấy và mở được mọi việc của nhóm, kể cả việc đang Chờ duyệt (chỉ xem, không duyệt)',
    'Không có quyền này thì chỉ thấy việc mình làm, mình theo dõi hoặc mình thêm',
  ],
  create: [
    'Thêm việc mới bằng tay, hoặc dùng AI trích việc từ nguồn: việc được giao trong nguồn, hoặc việc làm trên nguồn theo yêu cầu',
    'Chỉ có quyền này: việc thêm vào phải chờ người khác duyệt; chưa chọn được người thực hiện, hạn chót',
    'Có cả quyền Duyệt và giao việc: tự chọn người thực hiện, hạn chót và giao ngay',
    'Muốn gắn nguồn vào việc thì cần thêm quyền Xem nguồn',
  ],
  approve: [
    'Duyệt việc đang Chờ duyệt (cả việc về Chờ duyệt vì có người rời nhóm): chọn người thực hiện, người theo dõi, hạn chót rồi giao',
    'Sửa việc đang Chờ duyệt; đổi người thực hiện của việc đã giao',
    'Xóa việc do người khác thêm; thêm, bớt đoạn trích nguồn gắn với việc',
  ],
  viewSources: [
    'Vào trang Kho nguồn của nhóm và trang Nguồn của tôi',
    'Mở xem nguồn, tổ hợp và tệp gốc',
    'Gắn nguồn, tổ hợp có sẵn vào việc (không tạo nguồn mới)',
  ],
  editSources: [
    'Làm được mọi thứ của quyền Xem nguồn',
    'Thêm, sửa, xóa nguồn và tổ hợp',
    'Dùng AI tóm tắt nguồn; sửa, xóa transcript (lời nói chép thành chữ)',
    'Tạo nguồn, tổ hợp mới ngay lúc đang thêm việc',
    'Chia sẻ cho nhóm khác cần thêm quyền Chia sẻ nguồn',
  ],
  shareSources: [
    'Làm được mọi thứ của quyền Xem nguồn',
    'Chọn nhóm khác được xem, trích dẫn nguồn và tổ hợp của nhóm',
    'Nhóm được chia sẻ chỉ xem, trích dẫn vào việc; không sửa, xóa, chia sẻ tiếp được',
  ],
  postNews: [
    'Viết tin ở thẻ Tin tức, kèm ảnh, PDF, Word, Excel, ghi âm; tệp hiện ngay trên tin',
    'Sửa, xóa tin của mình',
    'Đọc tin, thả cảm xúc không cần quyền: ai trong nhóm cũng làm được',
  ],
  manageNews: ['Xóa tin của người khác (tin sai, tin cũ)', 'Không sửa được tin của người khác'],
};

/** Các mục quyền ở form vai trò: [tên mục, các quyền]. */
export const TEAM_PERMISSION_GROUPS: readonly (readonly [string, readonly TeamPermission[]])[] = [
  ['Nhóm', ['manage', 'invite', 'approveMembers', 'viewMembers', 'viewInfo', 'settings']],
  ['Công việc', ['seeAll', 'create', 'approve']],
  ['Nguồn', ['viewSources', 'editSources', 'shareSources']],
  ['Tin tức', ['postNews', 'manageNews']],
];

/** Hiển thị của nhóm: private = chỉ vào khi được mời, chỉ thành viên thấy · public = ai cũng tìm thấy, vào hoặc xin vào được. */
export const TEAM_VISIBILITIES = ['private', 'public'] as const;
export type TeamVisibility = (typeof TEAM_VISIBILITIES)[number];

export const TEAM_VISIBILITY_LABEL: Record<TeamVisibility, string> = {
  private: 'Riêng tư',
  public: 'Công khai',
};
