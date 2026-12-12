/* Trạng thái công việc (docs 04, task-status.js của bản mẫu).
   Trạng thái lưu: 5 giá trị, đổi qua các bước của vòng đời. Trạng thái hiện: 8 giá trị, tính từ trạng thái lưu và thời gian (business-rules/tasks--status.ts). */

/** Trạng thái lưu: Chờ duyệt · Đang mở đăng kí · Đã giao · Đang làm · Hoàn thành. */
export const TASK_STORED_STATUSES = ['proposed', 'signup', 'assigned', 'doing', 'done'] as const;
export type TaskStoredStatus = (typeof TASK_STORED_STATUSES)[number];

/** Trạng thái hiện, theo thứ tự ở thống kê, bộ lọc. */
export const TASK_STATUSES = ['proposed', 'signup', 'assigned', 'doing', 'soon', 'late', 'ontime', 'overdone'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** Tên trạng thái hiện. */
export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  proposed: 'Chờ duyệt',
  signup: 'Đang mở đăng kí',
  assigned: 'Đã giao',
  doing: 'Đang làm',
  soon: 'Sắp tới hạn',
  late: 'Quá hạn',
  ontime: 'Hoàn thành đúng hạn',
  overdone: 'Hoàn thành trễ hạn',
};

/** Tình trạng của mình ở việc đang mở đăng kí (docs 05): đã đăng kí · đã đọc (đã mở trang việc, hoặc đã hủy đăng kí); chưa làm gì: null. */
export const TASK_SIGNUP_MARKS = ['registered', 'read'] as const;
export type TaskSignupMark = (typeof TASK_SIGNUP_MARKS)[number];

/** Phần tiếp nhận (docs 04, mục Tiếp nhận): theo dõi · thực hiện. */
export const TASK_ACCEPT_ROLES = ['follow', 'do'] as const;
export type TaskAcceptRole = (typeof TASK_ACCEPT_ROLES)[number];

/** Chữ trên nút tiếp nhận, cũng là chữ ở Lịch sử. */
export const TASK_ACCEPT_LABEL: Record<TaskAcceptRole, string> = {
  follow: 'Tiếp nhận (theo dõi)',
  do: 'Tiếp nhận (thực hiện)',
};
