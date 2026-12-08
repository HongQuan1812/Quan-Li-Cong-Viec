/* Mục Nguồn ở trang việc (task-detail.js của bản mẫu): mỗi nguồn một dòng: ô biểu tượng loại nguồn, tên (sang trang nguồn; không có quyền xem nguồn ở nhóm của việc thì chỉ là chữ),
   dòng phụ loại · chủ thể · ngày ban hành kèm nhãn Mất tệp / Tệp đã sửa. Việc không gắn nguồn thì không có mục.
   Chưa có ở đây: tổ hợp (6g), đoạn trích, + Thêm đoạn trích (6f). */
import { Link } from 'react-router';
import { SOURCE_TYPE_LABEL, formatDateTime, type TaskDetail } from '@qlcv/shared';
import { sourcePagePath, taskPagePath } from '../../app/paths';
import { FileStateBadge } from '../../features/files/FileRow';
import { SourceTypeIcon } from '../../features/sources/SourceTypeIcon';
import styles from './TaskPage.module.css';

/**
 * Mục Nguồn.
 * @param task  việc
 * @returns     <section>, hoặc null khi việc không gắn nguồn
 */
export function TaskSourcesSection({ task }: { task: TaskDetail }) {
  if (!task.sources.length) return null;
  const backTo = { label: `Công việc #${task.id}`, path: taskPagePath(task.id) };
  return (
    <section className={styles.section}>
      <h2>Nguồn</h2>
      <ul className={styles.sources}>
        {task.sources.map((source) => (
          <li key={source.id} className={styles.sourceItem}>
            <span className={styles.sourceIcon}>
              <SourceTypeIcon type={source.type} size={18} />
            </span>
            {source.viewable ? (
              <Link to={sourcePagePath(source.id)} state={{ backTo }} className={styles.sourceName}>
                {source.title}
              </Link>
            ) : (
              <b className={styles.sourceName}>{source.title}</b>
            )}
            <small>
              {SOURCE_TYPE_LABEL[source.type]} · {source.issuer} · {formatDateTime(source.date)} <FileStateBadge file={source.file} />
            </small>
          </li>
        ))}
      </ul>
    </section>
  );
}
