/* Dòng thời gian (chép FormHistory của Cổng, .timeline của bản mẫu), cũ nhất ở trên: mục Lịch sử trong khung thông tin nhóm, việc;
   mục Báo cáo tiến độ ở trang việc (.timeline.reports của bản mẫu: dưới mỗi mốc là nội dung báo cáo). */
import type { ReactNode } from 'react';
import { formatDateTime } from '../lib/format';
import styles from './Timeline.module.css';

/** Một mốc: việc gì (có thể kèm liên kết, vd "Gắn vào việc #12 …"), ai làm, lúc nào, màu chấm, nội dung bên dưới. */
export interface TimelineEvent {
  what: ReactNode;
  /** ai làm; không có: chỉ ghi giờ (vd báo cáo tiến độ: tên người đã ở dòng trên) */
  who?: string;
  /** giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  at: string;
  /** màu chấm (giá trị CSS, vd 'var(--s-xet-fg)'); không có: màu nhấn */
  color?: string;
  /** nội dung dưới mốc, vd nội dung báo cáo */
  body?: ReactNode;
}

/**
 * Dòng thời gian.
 * @param events  các mốc, cũ nhất trước
 * @param roomy   mốc thưa, chữ to hơn (mục Báo cáo tiến độ ở cột nội dung)
 * @returns       <ol>
 */
export function Timeline({ events, roomy = false }: { events: readonly TimelineEvent[]; roomy?: boolean }) {
  return (
    <ol className={`${styles.timeline} ${roomy ? styles.roomy : ''}`}>
      {events.map((event, i) => (
        <li key={i} className={styles.event}>
          <span className={styles.dot} style={event.color ? { background: event.color } : undefined} aria-hidden="true" />
          <div className={styles.text}>
            <span className={styles.what}>{event.what}</span>
            <span className={styles.who}>
              {event.who && `${event.who} · `}
              <time dateTime={event.at}>{formatDateTime(event.at)}</time>
            </span>
            {event.body && <div className={styles.body}>{event.body}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
