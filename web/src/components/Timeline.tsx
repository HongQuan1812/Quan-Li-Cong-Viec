/* Dòng thời gian (chép FormHistory của Cổng, .timeline của bản mẫu): mục Lịch sử trong khung thông tin nhóm, sau này việc, nguồn. Cũ nhất ở trên. */
import { formatDateTime } from '../lib/format';
import styles from './Timeline.module.css';

/** Một mốc: việc gì, ai làm, lúc nào, màu chấm. */
export interface TimelineEvent {
  what: string;
  who: string;
  /** giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  at: string;
  /** màu chấm (giá trị CSS, vd 'var(--s-xet-fg)'); không có: màu nhấn */
  color?: string;
}

/**
 * Dòng thời gian.
 * @param events  các mốc, cũ nhất trước
 * @returns       <ol>
 */
export function Timeline({ events }: { events: readonly TimelineEvent[] }) {
  return (
    <ol className={styles.timeline}>
      {events.map((event, i) => (
        <li key={i} className={styles.event}>
          <span className={styles.dot} style={event.color ? { background: event.color } : undefined} aria-hidden="true" />
          <div className={styles.text}>
            <span className={styles.what}>{event.what}</span>
            <span className={styles.who}>
              {event.who} · <time dateTime={event.at}>{formatDateTime(event.at)}</time>
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}
