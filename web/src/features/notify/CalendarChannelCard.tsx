/* Khung kênh Google Calendar (docs 12). Chưa kết nối: nút Kết nối Google Calendar.
   Kết nối, lịch Công việc riêng, Nhắc trước, Ngắt kết nối: phần 10e (giờ khóa nút). */
import { Button } from '../../components/Button';
import { Icon } from '../../app/pageIcons';
import pageStyles from '../../styles/page.module.css';
import styles from './Notify.module.css';

/**
 * Khung Google Calendar.
 * @returns  khung kênh
 */
export function CalendarChannelCard() {
  return (
    <section className={`${pageStyles.card} ${styles.channel}`} aria-labelledby="notify-calendar-title">
      <div className={styles.head}>
        <span className={`${styles.icon} ${styles.iconCalendar}`}>
          <Icon>
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M3 10h18M8 3v4M16 3v4" />
            <path d="M8 14h3v3H8z" />
          </Icon>
        </span>
        <div>
          <h2 id="notify-calendar-title">Google Calendar</h2>
          <p className={styles.sub}>Nhắc theo giờ: hạn chót, khung thời gian</p>
        </div>
        <span className={styles.badge}>Chưa kết nối</span>
      </div>
      <p>Việc có hạn chót, khung thời gian, buổi đã đăng kí được ghi thành sự kiện trong Google Calendar của bạn. App Calendar trên điện thoại sẽ nhắc đúng giờ.</p>
      <div className={styles.actions}>
        {/* Bước 10e: kết nối thật (OAuth quyền lịch) */}
        <Button variant="primary" disabled title="Chưa làm: kết nối Google Calendar có ở phần 10e">
          Kết nối Google Calendar
        </Button>
      </div>
    </section>
  );
}
