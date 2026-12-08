/* Nhãn trạng thái trích việc của nguồn (srcPill của bản mẫu): Chưa trích việc vàng, Đã trích việc xanh lá; cùng kiểu nhãn trạng thái việc. */
import type { ReactNode } from 'react';
import { SOURCE_EXTRACT_LABEL, type SourceExtractStatus } from '@qlcv/shared';
import styles from '../tasks/StatusPill.module.css';

/** Màu theo trạng thái (lớp của StatusPill, như SRC_STS của bản mẫu). */
const EXTRACT_CLASS: Record<SourceExtractStatus, string> = { new: styles.soon!, done: styles.ontime! };

/**
 * Nhãn trạng thái trích việc.
 * @param status    trạng thái
 * @param children  chữ (tô sáng chữ tìm); bỏ trống: tên trạng thái
 * @returns         <span>
 */
export function SourceExtractPill({ status, children }: { status: SourceExtractStatus; children?: ReactNode }) {
  return <span className={`${styles.pill} ${EXTRACT_CLASS[status]}`}>{children ?? SOURCE_EXTRACT_LABEL[status]}</span>;
}
