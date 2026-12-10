/* Sao lưu mẫu (docs 13): một nơi lưu trên máy chủ và lịch hằng ngày lưu vào đó, tắt sẵn. Chưa có lần sao lưu nào.
   Seed dev và seed bản thật (chỉ thêm khi chưa có nơi lưu lẫn lịch nào) cùng dùng. Chép Cổng xử lí đơn. */
import type { BackupScheduleItem, BackupTargetInput } from '../api-contract/backups';

/** Nơi lưu ban đầu (id cố định để lịch trỏ tới). */
export const BACKUP_TARGETS_SEED: readonly (Pick<BackupTargetInput, 'name' | 'kind' | 'folder' | 'keepLatest'> & { id: string })[] = [
  { id: 'backup-target-server', name: 'Trên máy chủ', kind: 'serverFolder', folder: 'hang-ngay', keepLatest: 14 },
];

/** Lịch ban đầu: một lịch 02:00 hằng ngày, lưu vào thư mục trên máy chủ. Tắt sẵn: Admin tự bật khi muốn sao lưu định kì. */
export const BACKUP_SCHEDULES_SEED: readonly BackupScheduleItem[] = [
  { id: 'backup-schedule-daily', enabled: false, frequency: 'daily', weekday: 1, time: '02:00', targetIds: ['backup-target-server'] },
];
