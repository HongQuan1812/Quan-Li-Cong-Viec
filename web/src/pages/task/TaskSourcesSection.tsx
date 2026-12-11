/* Mục Nguồn ở trang việc (task-detail.js của bản mẫu): mỗi nguồn một dòng: ô biểu tượng loại nguồn, tên (sang trang nguồn, dòng của việc này mở sẵn đoạn trích;
   không có quyền xem nguồn ở nhóm của việc thì chỉ là chữ), dòng phụ loại · chủ thể · ngày ban hành kèm nhãn Mất tệp / Tệp đã sửa.
   Dưới nguồn: đoạn trích của việc trong tệp gốc (bấm mở Trình Preview chọn sẵn đoạn đó; × xóa, chờ 10 giây); + Thêm đoạn trích mở Trình Preview ở chế độ Thêm
   (khi sửa được đoạn trích của việc). Việc thuộc tổ hợp: dòng tổ hợp đứng đầu (biểu tượng thư mục, tên sang trang tổ hợp, "Tổ hợp · N nguồn · K tệp riêng"),
   rồi các nguồn của tổ hợp, rồi các tệp riêng (bấm tên mở Trình Preview của tổ hợp, không có quyền xem nguồn thì chỉ là chữ; đoạn trích, + Thêm đoạn trích như nguồn).
   Việc thuộc tổ hợp xem được: đoạn trích, + Thêm đoạn trích của nguồn cũng mở Trình Preview của tổ hợp (dải tab tệp gốc của mọi nguồn rồi tệp riêng).
   Việc có tệp riêng: một dòng tệp (ai xem được việc cũng mở được, bấm tên mở Trình Preview), "<loại> · Tệp riêng của việc", đoạn trích, + Thêm đoạn trích như nguồn.
   Việc không gắn nguồn, tổ hợp, tệp riêng thì không có mục. */
import { useState } from 'react';
import { Link } from 'react-router';
import { SOURCE_TYPE_LABEL, formatDateTime, sourceTypeOf, type TaskDetail, type TaskSource } from '@qlcv/shared';
import { useTaskCites } from '../../api/cites';
import { sourceGroupPagePath, sourcePagePath, taskPagePath } from '../../app/paths';
import { useCiteRemover } from '../../features/file-preview/useCiteRemover';
import { FilePreview } from '../../features/file-preview/FilePreview';
import type { CitePreviewOptions } from '../../features/file-preview/useCitePreview';
import { FileStateBadge } from '../../features/files/FileRow';
import { FolderIcon } from '../../features/source-groups/FolderIcon';
import { GroupFilePreview, groupPreviewFiles, type GroupPreviewTarget } from '../../features/source-groups/GroupFilePreview';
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
  const citesQuery = useTaskCites(task.id, task.sources.length > 0 || !!task.group || !!task.file);
  const remover = useCiteRemover();
  const [preview, setPreview] = useState<SourcePreviewTarget | null>(null);
  const [groupPreview, setGroupPreview] = useState<GroupPreviewTarget | null>(null);
  const [filePreview, setFilePreview] = useState<CitePreviewOptions | null>(null);
  const { group, file: taskFile } = task;
  if (!task.sources.length && !group && !taskFile) return null;

  // Đoạn đang chờ xóa (thanh Hoàn tác) thì ẩn
  const cites = (citesQuery.data?.cites ?? []).filter((cite) => !remover.isRemoving(cite.id));
  const canEditCites = citesQuery.data?.canEditCites ?? false;
  const backTo = { label: `Công việc #${task.id}`, path: taskPagePath(task.id) };

  /**
   * Mở Trình Preview của tổ hợp của việc (tệp gốc của mọi nguồn rồi tệp riêng), giới hạn nhóm của việc, việc này lên đầu.
   * @param fileId   tệp mở trước
   * @param options  đoạn chọn sẵn, mở sẵn chế độ Thêm
   */
  const openGroupFile = (fileId: string, options: CitePreviewOptions) =>
    group && setGroupPreview({ groupId: group.id, files: groupPreviewFiles(task.sources, group.files), fileId, cites: { taskId: task.id, ...options } });

  /**
   * Mở Trình Preview tệp gốc của một nguồn, giới hạn nhóm của việc, việc này lên đầu. Việc thuộc tổ hợp xem được: Trình Preview của tổ hợp.
   * @param source   nguồn
   * @param options  đoạn chọn sẵn, mở sẵn chế độ Thêm
   */
  const open = (source: TaskSource, options: CitePreviewOptions) =>
    group?.viewable ? openGroupFile(source.file.id, options) : setPreview({ sourceId: source.id, file: source.file, cites: { taskId: task.id, ...options } });

  return (
    <section className={styles.section}>
      <h2>Nguồn</h2>
      <ul className={styles.sources}>
        {group && (
          <li className={styles.sourceItem}>
            <span className={styles.sourceIcon}>
              <FolderIcon size={18} />
            </span>
            {group.viewable ? (
              <Link to={sourceGroupPagePath(group.id)} state={{ backTo }} className={styles.sourceName}>
                {group.title}
              </Link>
            ) : (
              <b className={styles.sourceName}>{group.title}</b>
            )}
            <small>
              Tổ hợp · {group.sourceCount} nguồn
              {group.files.length ? ` · ${group.files.length} tệp riêng` : ''}
            </small>
          </li>
        )}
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
        {group?.files.map((file) => {
          const type = sourceTypeOf(file.name) ?? 'text';
          return (
            <li key={file.id} className={styles.sourceItem}>
              <span className={styles.sourceIcon}>
                <SourceTypeIcon type={type} size={18} />
              </span>
              {group.viewable ? (
                <button type="button" className={`${styles.sourceName} ${styles.fileLink}`} onClick={() => openGroupFile(file.id, {})}>
                  {file.name}
                </button>
              ) : (
                <b className={styles.sourceName}>{file.name}</b>
              )}
              <small>
                {SOURCE_TYPE_LABEL[type]} · Tệp riêng của tổ hợp <FileStateBadge file={file} />
              </small>
              <div className={styles.sourceCites}>
                <SourceCiteList
                  cites={cites.filter((cite) => cite.fileId === file.id)}
                  onOpen={(cite) => openGroupFile(file.id, { selectedCiteId: cite.id })}
                  onRemove={canEditCites ? remover.remove : undefined}
                />
              </div>
              {canEditCites && <AddCiteButton className={styles.sourceAddCite} missing={file.missing} onClick={() => openGroupFile(file.id, { startAdding: true })} />}
            </li>
          );
        })}
        {taskFile && (
          <li className={styles.sourceItem}>
            <span className={styles.sourceIcon}>
              <SourceTypeIcon type={sourceTypeOf(taskFile.name) ?? 'text'} size={18} />
            </span>
            <button type="button" className={`${styles.sourceName} ${styles.fileLink}`} onClick={() => setFilePreview({})}>
              {taskFile.name}
            </button>
            <small>
              {SOURCE_TYPE_LABEL[sourceTypeOf(taskFile.name) ?? 'text']} · Tệp riêng của việc <FileStateBadge file={taskFile} />
            </small>
            <div className={styles.sourceCites}>
              <SourceCiteList
                cites={cites.filter((cite) => cite.fileId === taskFile.id)}
                onOpen={(cite) => setFilePreview({ selectedCiteId: cite.id })}
                onRemove={canEditCites ? remover.remove : undefined}
              />
            </div>
            {canEditCites && <AddCiteButton className={styles.sourceAddCite} missing={taskFile.missing} onClick={() => setFilePreview({ startAdding: true })} />}
          </li>
        )}
      </ul>
      <SourceFilePreview target={preview} onClose={() => setPreview(null)} />
      <FilePreview file={filePreview && taskFile} cites={filePreview ? { taskId: task.id, ...filePreview } : undefined} onClose={() => setFilePreview(null)} />
      <GroupFilePreview target={groupPreview} onClose={() => setGroupPreview(null)} />
    </section>
  );
}
