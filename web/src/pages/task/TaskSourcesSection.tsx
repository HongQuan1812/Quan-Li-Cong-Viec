/* Mục Nguồn ở trang việc (task-detail.js của bản mẫu): mỗi nguồn một dòng: ô biểu tượng loại nguồn, tên (sang trang nguồn, dòng của việc này mở sẵn đoạn trích;
   không có quyền xem nguồn ở nhóm của việc thì chỉ là chữ), dòng phụ loại · chủ thể · ngày ban hành kèm nhãn Mất tệp / Tệp đã sửa.
   Dưới nguồn: đoạn trích của việc trong tệp gốc (bấm mở Trình Preview chọn sẵn đoạn đó; × xóa, chờ 10 giây); + Thêm đoạn trích mở Trình Preview ở chế độ Thêm
   (khi sửa được đoạn trích của việc). Việc không gắn nguồn thì không có mục. Chưa có ở đây: tổ hợp (6g). */
import { useState } from 'react';
import { Link } from 'react-router';
import { SOURCE_TYPE_LABEL, formatDateTime, type TaskDetail, type TaskSource } from '@qlcv/shared';
import { useTaskCites } from '../../api/cites';
import { sourcePagePath, taskPagePath } from '../../app/paths';
import { useCiteRemover } from '../../features/file-preview/useCiteRemover';
import type { CitePreviewOptions } from '../../features/file-preview/useCitePreview';
import { FileStateBadge } from '../../features/files/FileRow';
import { AddCiteButton, SourceCiteList } from '../../features/sources/SourceCites';
import { SourceFilePreview, type SourcePreviewTarget } from '../../features/sources/SourceFilePreview';
import { SourceTypeIcon } from '../../features/sources/SourceTypeIcon';
import styles from './TaskPage.module.css';

/**
 * Mục Nguồn.
 * @param task  việc
 * @returns     <section>, hoặc null khi việc không gắn nguồn
 */
export function TaskSourcesSection({ task }: { task: TaskDetail }) {
  const citesQuery = useTaskCites(task.id, task.sources.length > 0);
  const remover = useCiteRemover();
  const [preview, setPreview] = useState<SourcePreviewTarget | null>(null);
  if (!task.sources.length) return null;

  // Đoạn đang chờ xóa (thanh Hoàn tác) thì ẩn
  const cites = (citesQuery.data?.cites ?? []).filter((cite) => !remover.isRemoving(cite.id));
  const canEditCites = citesQuery.data?.canEditCites ?? false;
  const backTo = { label: `Công việc #${task.id}`, path: taskPagePath(task.id) };

  /**
   * Mở Trình Preview tệp gốc của một nguồn, giới hạn nhóm của việc, việc này lên đầu.
   * @param source   nguồn
   * @param options  đoạn chọn sẵn, mở sẵn chế độ Thêm
   */
  const open = (source: TaskSource, options: CitePreviewOptions) => setPreview({ sourceId: source.id, file: source.file, cites: { taskId: task.id, ...options } });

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
              <Link to={sourcePagePath(source.id)} state={{ backTo, openCitesOf: task.id }} className={styles.sourceName}>
                {source.title}
              </Link>
            ) : (
              <b className={styles.sourceName}>{source.title}</b>
            )}
            <small>
              {SOURCE_TYPE_LABEL[source.type]} · {source.issuer} · {formatDateTime(source.date)} <FileStateBadge file={source.file} />
            </small>
            <div className={styles.sourceCites}>
              <SourceCiteList
                cites={cites.filter((cite) => cite.fileId === source.file.id)}
                onOpen={(cite) => open(source, { selectedCiteId: cite.id })}
                onRemove={canEditCites ? remover.remove : undefined}
              />
            </div>
            {canEditCites && <AddCiteButton className={styles.sourceAddCite} missing={source.file.missing} onClick={() => open(source, { startAdding: true })} />}
          </li>
        ))}
      </ul>
      <SourceFilePreview target={preview} onClose={() => setPreview(null)} />
    </section>
  );
}
