/* Mục Lịch sử của trang việc: đổi sự kiện máy chủ trả về sang mốc của dòng thời gian (chữ, người, màu chấm). */
import { TASK_EVENT_LABEL, taskEventTone, taskGoneText, type TaskDetail } from '@qlcv/shared';
import type { TimelineEvent } from '../../components/Timeline';
import { NEUTRAL_EVENT_COLOR, TASK_STATUS_COLOR } from './taskStatusColor';

/**
 * Các mốc Lịch sử của việc, cũ nhất trước (máy chủ đã xếp).
 * @param task  việc kèm lịch sử
 * @returns     mốc của Timeline; người: AI đề xuất ghi "AI", Về Chờ duyệt ghi ai đã rời nhóm, tài khoản đã xóa ghi "—"
 */
export function taskHistoryEvents(task: TaskDetail): TimelineEvent[] {
  return task.history.map((event) => {
    const tone = taskEventTone(event.kind, task);
    const who = event.kind === 'sendBack' ? `${taskGoneText(event.gone)} rời nhóm` : (event.by?.name ?? (event.kind === 'aiPropose' ? 'AI' : '—'));
    return {
      what: TASK_EVENT_LABEL[event.kind],
      who,
      at: event.at,
      color: tone ? TASK_STATUS_COLOR[tone] : NEUTRAL_EVENT_COLOR,
    };
  });
}
