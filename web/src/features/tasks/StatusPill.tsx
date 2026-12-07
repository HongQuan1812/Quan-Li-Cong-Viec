/* Nhãn trạng thái công việc (pill của bản mẫu): danh sách việc, trang việc, sau này bảng việc. */
import { TASK_STATUS_LABEL, type TaskStatus } from '@qlcv/shared';
import styles from './StatusPill.module.css';

/**
 * Nhãn trạng thái.
 * @param status  trạng thái hiện (taskStatusOf)
 * @param small   chữ nhỏ hơn (dòng việc ở danh sách)
 * @returns       <span>
 */
export function StatusPill({ status, small = false }: { status: TaskStatus; small?: boolean }) {
  return <span className={`${styles.pill} ${styles[status]} ${small ? styles.small : ''}`}>{TASK_STATUS_LABEL[status]}</span>;
}
