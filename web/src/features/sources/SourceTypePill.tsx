/* Nhãn loại nguồn (srcTypeChip của bản mẫu): Văn bản xanh dương, Ghi âm tím, Video hồng, Hình ảnh xanh ngọc; cùng kiểu nhãn trạng thái việc. */
import type { ReactNode } from 'react';
import type { SourceType } from '@qlcv/shared';
import styles from '../tasks/StatusPill.module.css';

/** Màu theo loại (lớp của StatusPill, như SRC_TYPE_CLS của bản mẫu); dùng cả cho ô biểu tượng loại nguồn ở dòng việc. */
export const SOURCE_TYPE_CLASS: Record<SourceType, string> = { text: styles.assigned!, audio: styles.doing!, video: styles.signup!, image: styles.overdone! };

/**
 * Nhãn loại nguồn.
 * @param type      loại
 * @param children  chữ (tô sáng chữ tìm)
 * @returns         <span>
 */
export function SourceTypePill({ type, children }: { type: SourceType; children: ReactNode }) {
  return <span className={`${styles.pill} ${SOURCE_TYPE_CLASS[type]}`}>{children}</span>;
}
