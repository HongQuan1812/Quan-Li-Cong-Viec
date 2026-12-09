/* Mục Báo cáo tiến độ ở trang việc (reportSec của bản mẫu; docs 04, mục Báo cáo tiến độ): mỗi báo cáo một mốc (ai, lúc nào, nội dung, tệp đính kèm), cũ nhất ở trên;
   bấm tên tệp mở trình xem tệp. Nút Thêm báo cáo cho người theo dõi, người thực hiện khi việc Đã giao / Đang làm. */
import { useState } from 'react';
import { isRichTextEmpty, type SourceFile, type TaskDetail } from '@qlcv/shared';
import { RichTextView } from '../../components/rich-text/RichTextView';
import { FilePreview } from '../../features/file-preview/FilePreview';
import { FileList, FileRow } from '../../features/files/FileRow';
import { Timeline } from '../../components/Timeline';
import styles from './TaskPage.module.css';

interface TaskReportsSectionProps {
  task: TaskDetail;
  /** hiện nút Thêm báo cáo (canReportTask) */
  canReport: boolean;
  /** việc đang chờ một thao tác 10 giây: khóa nút */
  pending: boolean;
  onAdd: () => void;
}

/**
 * Mục Báo cáo tiến độ.
 * @param props  xem TaskReportsSectionProps
 * @returns      <section>
 */
export function TaskReportsSection({ task, canReport, pending, onAdd }: TaskReportsSectionProps) {
  const [previewing, setPreviewing] = useState<SourceFile | null>(null);
  return (
    <section className={styles.section}>
      <div className={styles.sectionHeadRow}>
        <h2>Báo cáo tiến độ</h2>
        {canReport && (
          <button type="button" className={styles.sectionAction} disabled={pending} onClick={onAdd}>
            Thêm báo cáo
          </button>
        )}
      </div>
      {task.reports.length ? (
        <Timeline
          roomy
          events={task.reports.map((report) => ({
            what: report.by?.name ?? '—',
            at: report.at,
            body: (
              <div className={styles.reportBody}>
                {!isRichTextEmpty(report.content) && (
                  <div className={styles.reportText}>
                    <RichTextView value={report.content} />
                  </div>
                )}
                {report.files.length > 0 && (
                  <FileList label="Tệp đính kèm">
                    {report.files.map((file) => (
                      <FileRow key={file.id} file={file} onOpen={() => setPreviewing(file)} />
                    ))}
                  </FileList>
                )}
              </div>
            ),
          }))}
        />
      ) : (
        <p className={styles.muted}>Chưa có báo cáo.</p>
      )}
      <FilePreview file={previewing} onClose={() => setPreviewing(null)} />
    </section>
  );
}
