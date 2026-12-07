/* Màu của từng trạng thái việc (statusColor của bản mẫu): chấm ở mục Lịch sử, sau này biểu đồ, lịch. Cùng màu chữ của nhãn trạng thái (StatusPill). */
import type { TaskStatus } from '@qlcv/shared';

/** Màu trạng thái, giá trị CSS. */
export const TASK_STATUS_COLOR: Record<TaskStatus, string> = {
  proposed: 'var(--gray-dot)',
  signup: 'var(--s-reg-fg)',
  assigned: 'var(--s-xet-fg)',
  doing: 'var(--s-bsg-fg)',
  soon: 'var(--s-bs-fg)',
  late: 'var(--s-tc-fg)',
  ontime: 'var(--s-duyet-fg)',
  overdone: 'var(--s-nop-fg)',
};

/** Màu chấm của sự kiện không đổi trạng thái (báo xong phần việc…), như chấm mặc định của bản mẫu. */
export const NEUTRAL_EVENT_COLOR = 'var(--faint)';
