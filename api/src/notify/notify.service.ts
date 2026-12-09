/* Cấu hình thông báo của chính người đang đăng nhập (docs 12): đọc (chưa có dòng thì mặc định), lưu cả cấu hình. */
import { Injectable } from '@nestjs/common';
import { defaultNotifySettings, NOTIFY_TYPES, sortRemind, type NotifySettings } from '@qlcv/shared';
import { PrismaService } from '../common/prisma.service';
import type { NotifySetting } from '../generated/prisma/client';

/**
 * Dòng NotifySetting → cấu hình; loại tin thiếu trong JSONB (thêm loại tin mới sau này) lấy mặc định.
 * @param row  dòng của database
 * @returns    cấu hình đủ mọi loại tin
 */
function toNotifySettings(row: NotifySetting): NotifySettings {
  const defaults = defaultNotifySettings();
  const savedTypes = row.types as Partial<NotifySettings['types']>;
  return {
    remind: row.remind,
    types: Object.fromEntries(NOTIFY_TYPES.map((type) => [type, savedTypes[type] ?? defaults.types[type]])) as NotifySettings['types'],
    quiet: { on: row.quietOn, from: row.quietFrom, to: row.quietTo, weekend: row.quietWeekend, overdue: row.quietOverdue },
    batch: row.batch,
  };
}

@Injectable()
export class NotifyService {
  /** @param prisma  đọc, ghi NotifySetting */
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Cấu hình thông báo của một người.
   * @param userId  id người dùng
   * @returns       cấu hình đã lưu, chưa lưu lần nào thì mặc định
   */
  async findSettings(userId: string): Promise<NotifySettings> {
    const row = await this.prisma.notifySetting.findUnique({ where: { userId } });
    return row ? toNotifySettings(row) : defaultNotifySettings();
  }

  /**
   * Lưu cả cấu hình thông báo của một người (tạo dòng nếu chưa có).
   * @param userId    id người dùng
   * @param settings  cấu hình đã kiểm
   * @returns         cấu hình vừa lưu
   */
  async saveSettings(userId: string, settings: NotifySettings): Promise<NotifySettings> {
    const columns = {
      remind: sortRemind(settings.remind),
      types: settings.types,
      quietOn: settings.quiet.on,
      quietFrom: settings.quiet.from,
      quietTo: settings.quiet.to,
      quietWeekend: settings.quiet.weekend,
      quietOverdue: settings.quiet.overdue,
      batch: settings.batch,
    };
    const row = await this.prisma.notifySetting.upsert({ where: { userId }, create: { userId, ...columns }, update: columns });
    return toNotifySettings(row);
  }
}
