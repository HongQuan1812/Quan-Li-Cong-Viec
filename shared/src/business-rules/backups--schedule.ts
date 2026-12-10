/* Luật của trang Sao lưu (docs 13): lịch định kì chạy lúc nào, tên tệp sao lưu. Giờ đều là giờ Việt Nam, dạng chữ 'YYYY-MM-DDTHH:mm…'.
   Chép Cổng xử lí đơn; thứ, cộng ngày dùng hàm có sẵn của app (tasks--time, periods). */
import type { BackupSchedule } from '../api-contract/backups';
import { addDays } from './periods';
import { weekdayOf } from './tasks--time';

/**
 * Ngày này có chạy theo lịch không (chưa xét giờ).
 * @param schedule  lịch
 * @param date      ngày 'YYYY-MM-DD'
 * @returns         hằng ngày: luôn có · hằng tuần: đúng thứ (lịch ghi 1 = Thứ Hai … 7 = Chủ nhật)
 */
function runsOn(schedule: Pick<BackupSchedule, 'frequency' | 'weekday'>, date: string): boolean {
  return schedule.frequency === 'daily' || weekdayOf(date) + 1 === schedule.weekday;
}

/**
 * Phút này có phải lúc chạy theo lịch không. Máy chủ kiểm mỗi 30 giây.
 * @param schedule  lịch
 * @param minute    phút đang xét, giờ Việt Nam 'YYYY-MM-DDTHH:mm' (phần giây trở đi bỏ qua)
 * @returns         true khi lịch đang bật, có nơi lưu, đúng ngày và đúng giờ
 */
export function isScheduledMinute(schedule: BackupSchedule, minute: string): boolean {
  if (!schedule.enabled || !schedule.targetIds.length) return false;
  return minute.slice(11, 16) === schedule.time && runsOn(schedule, minute.slice(0, 10));
}

/**
 * Lần chạy định kì tới, tính từ một lúc (không tính chính phút đó).
 * @param schedule  lịch
 * @param now       lúc tính, giờ Việt Nam 'YYYY-MM-DDTHH:mm'
 * @returns         'YYYY-MM-DDTHH:mm'; null khi lịch tắt hoặc chưa chọn nơi lưu
 */
export function nextScheduledAt(schedule: BackupSchedule, now: string): string | null {
  if (!schedule.enabled || !schedule.targetIds.length) return null;

  // Xét từ hôm nay tới 7 ngày sau: ngày đầu tiên có chạy mà giờ chạy còn sau lúc này
  const today = now.slice(0, 10);
  for (let days = 0; days <= 7; days++) {
    const date = addDays(today, days);
    const at = `${date}T${schedule.time}`;
    if (runsOn(schedule, date) && at > now.slice(0, 16)) return at;
  }
  return null;
}

/**
 * Lần chạy định kì tới của nhiều lịch: sớm nhất trong các lịch đang bật.
 * @param schedules  các lịch
 * @param now        lúc tính, giờ Việt Nam 'YYYY-MM-DDTHH:mm'
 * @returns          'YYYY-MM-DDTHH:mm'; null khi không lịch nào chạy
 */
export function nextScheduledAtOf(schedules: readonly BackupSchedule[], now: string): string | null {
  const upcoming = schedules.map((schedule) => nextScheduledAt(schedule, now)).filter((at): at is string => at !== null);
  return upcoming.length ? upcoming.sort()[0]! : null;
}

/**
 * Tên tệp sao lưu theo lúc bắt đầu.
 * @param startedAt  giờ Việt Nam 'YYYY-MM-DDTHH:mm:ss'
 * @returns          vd 'sao-luu-20261116-093000.tar.gz'
 */
export function backupFileName(startedAt: string): string {
  const digits = startedAt.replace(/\D/g, '');
  return `sao-luu-${digits.slice(0, 8)}-${digits.slice(8, 14).padEnd(6, '0')}.tar.gz`;
}
