/* Mục Báo cáo tiến độ ở trang việc (reportSec của bản mẫu; docs 04, mục Báo cáo tiến độ): mỗi báo cáo một mốc (ai, lúc nào, nội dung), cũ nhất ở trên;
   nút Thêm báo cáo cho người theo dõi, người thực hiện khi việc Đã giao / Đang làm. Tệp đính kèm thêm ở bước 7. */
import type { TaskDetail } from '@qlcv/shared';
import { RichTextView } from '../../components/rich-text/RichTextView';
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
                <RichTextView value={report.content} />
              </div>
            ),
          }))}
        />
      ) : (
        <p className={styles.muted}>Chưa có báo cáo.</p>
      )}
    </section>
  );
}
