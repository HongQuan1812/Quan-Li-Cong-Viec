/* Sự kiện của việc (docs 04, mục Lịch sử việc): mỗi thao tác ghi một dòng lúc làm, mục Lịch sử ở trang việc đọc lại.
   Bản mẫu dựng lịch sử từ các mốc thời gian; bản thật ghi bảng TaskEvent. Các mốc của bước sau (đăng kí, đã đọc, chốt người) thêm vào đây khi làm. */
import { TASK_ACCEPT_LABEL, type TaskAcceptRole } from './tasks--status';

/** Các loại sự kiện. */
export const TASK_EVENT_KINDS = [
  'propose',
  'aiPropose',
  'createAssign',
  'createSignup',
  'savePlan',
  'approveAssign',
  'approveSignup',
  'acceptFollow',
  'acceptDo',
  'finish',
  'complete',
  'sendBack',
] as const;
export type TaskEventKind = (typeof TASK_EVENT_KINDS)[number];

/** Chữ của sự kiện ở mục Lịch sử (như bản mẫu). */
export const TASK_EVENT_LABEL: Record<TaskEventKind, string> = {
  propose: 'Thêm việc, chờ duyệt',
  aiPropose: 'AI đề xuất',
  createAssign: 'Tạo và giao',
  createSignup: 'Mở đăng kí',
  savePlan: 'Lưu dự kiến giao việc',
  approveAssign: 'Duyệt và giao',
  approveSignup: 'Duyệt và mở đăng kí',
  acceptFollow: TASK_ACCEPT_LABEL.follow,
  acceptDo: TASK_ACCEPT_LABEL.do,
  finish: 'Báo xong phần việc',
  complete: 'Xác nhận hoàn thành',
  sendBack: 'Về Chờ duyệt',
};

/** Sự kiện của mỗi phần tiếp nhận. */
export const TASK_ACCEPT_EVENT: Record<TaskAcceptRole, TaskEventKind> = { follow: 'acceptFollow', do: 'acceptDo' };
