/* Khung kênh Google Calendar (docs 12, mục Kênh Google Calendar). Chưa kết nối: nút Kết nối Google Calendar (bản thật: popup Google;
   bản giả dev-google-calendar: hộp gõ email). Đã kết nối: tài khoản, lịch Công việc, số sự kiện đã ghi; 🔌 Ngắt kết nối cạnh nhãn (hỏi lại).
   Cuối khung: mục thu gọn Dùng Apple Calendar, Outlook? (link iCal). Nhắc trước: khung Nhắc hạn chót (dùng chung với thiết bị). Lưu ngay, không chờ hoàn tác (docs 09). */
import { useState } from 'react';
import { CALENDAR_MESSAGES, CALENDAR_NAME, formatDateTime, type CalendarStatusResponse } from '@qlcv/shared';
import { useCalendarStatus, useConnectCalendar, useDisconnectCalendar } from '../../api/calendar';
import { Button } from '../../components/Button';
import buttonStyles from '../../components/Button.module.css';
import { IconButton } from '../../components/FieldList';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import pageStyles from '../../styles/page.module.css';
import { UnplugIcon } from '../drive/driveIcons';
import { GoogleDemoEmailForm } from '../google/GoogleDemoEmailForm';
import { GoogleCalendarLogo } from './GoogleCalendarLogo';
import { IcalFeedBox } from './IcalFeedBox';
import styles from './Notify.module.css';

/** Trang Google Calendar trên web. */
const GOOGLE_CALENDAR_URL = 'https://calendar.google.com/calendar/r';

/**
 * Khung Google Calendar.
 * @returns  khung kênh
 */
export function CalendarChannelCard() {
  const toast = useToast();
  const statusQuery = useCalendarStatus();
  const connectCalendar = useConnectCalendar();
  const [askingEmail, setAskingEmail] = useState(false);
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false);
  const status = statusQuery.data;
  const account = status?.account ?? null;

  /** Bấm Kết nối: bản giả hỏi email; bản thật mở popup Google; chưa bật Google thì báo. */
  const start = async () => {
    if (status?.connectMode === 'demo') return setAskingEmail(true);
    if (status?.connectMode === 'unavailable') return toast(CALENDAR_MESSAGES.notConfigured, 'error');
    try {
      const connected = await connectCalendar.mutateAsync({});
      toast(CALENDAR_MESSAGES.connected(connected.email), 'success');
    } catch (connectError) {
      toast(connectError instanceof Error ? connectError.message : CALENDAR_MESSAGES.connectError.failed, 'error');
    }
  };

  return (
    <section className={`${pageStyles.card} ${styles.channel}`} aria-labelledby="notify-calendar-title">
      <div className={styles.head}>
        <span className={`${styles.icon} ${styles.iconCalendar}`}>
          <GoogleCalendarLogo size={26} />
        </span>
        <div>
          <h2 id="notify-calendar-title">Google Calendar</h2>
          <p className={styles.sub}>Nhắc theo giờ: hạn chót, khung thời gian</p>
        </div>
        <span className={styles.headEnd}>
          {account && (
            <IconButton label="Ngắt kết nối" danger onClick={() => setConfirmingDisconnect(true)}>
              <UnplugIcon />
            </IconButton>
          )}
          {account?.problem ? (
            <span className={`${styles.badge} ${styles.badgeOff}`}>Mất quyền</span>
          ) : account ? (
            <span className={`${styles.badge} ${styles.badgeOn}`}>Đã kết nối</span>
          ) : (
            <span className={styles.badge}>Chưa kết nối</span>
          )}
        </span>
      </div>

      {account ? (
        <ConnectedBody account={account} demo={status?.connectMode === 'demo'} />
      ) : (
        <>
          <p>Việc có hạn chót, khung thời gian, buổi đã đăng kí được ghi thành sự kiện trong Google Calendar của bạn. App Calendar trên điện thoại sẽ nhắc đúng giờ.</p>
          <div className={styles.actions}>
            <Button variant="primary" onClick={() => void start()} disabled={!status || connectCalendar.isPending}>
              {connectCalendar.isPending && !askingEmail ? 'Đang kết nối…' : 'Kết nối Google Calendar'}
            </Button>
          </div>
        </>
      )}

      <IcalFeedBox />

      {/* JUST FOR DEMO: START · hộp gõ email thay cho cửa sổ đăng nhập Google, chỉ khi máy chủ dùng bản giả dev-google-calendar */}
      <Modal open={askingEmail} onClose={() => setAskingEmail(false)} title="Kết nối Google Calendar">
        {askingEmail && (
          <GoogleDemoEmailForm
            pending={connectCalendar.isPending}
            onClose={() => setAskingEmail(false)}
            connect={async (email) => {
              const connected = await connectCalendar.mutateAsync({ email });
              setAskingEmail(false);
              toast(CALENDAR_MESSAGES.connected(connected.email), 'success');
            }}
          />
        )}
      </Modal>
      {/* JUST FOR DEMO: END */}
      <DisconnectCalendarDialog email={confirmingDisconnect ? (account?.email ?? null) : null} onClose={() => setConfirmingDisconnect(false)} />
    </section>
  );
}

/** Tài khoản đã kết nối của khung. */
type ConnectedAccount = NonNullable<CalendarStatusResponse['account']>;

/**
 * Phần thân khi đã kết nối: tài khoản, lịch, số sự kiện; mất quyền thì báo; nút Mở Google Calendar (bản thật).
 * Ngắt kết nối là nút biểu tượng cạnh nhãn ở đầu khung.
 * @param account  tài khoản
 * @param demo     bản giả dev-google-calendar: không có lịch Google thật để mở
 * @returns        phần thân
 */
function ConnectedBody({ account, demo }: { account: ConnectedAccount; demo: boolean }) {
  return (
    <>
      <dl className={styles.details}>
        <dt>Tài khoản</dt>
        <dd className={styles.email}>{account.email}</dd>
        <dt>Ghi vào lịch</dt>
        <dd>
          <b>{CALENDAR_NAME}</b>
          <small className={styles.ddNote}>Lịch riêng, không lẫn vào lịch chính. Tắt hoặc đổi màu được trong Google Calendar.</small>
        </dd>
        <dt>Đã ghi</dt>
        <dd>
          {account.events} sự kiện
          {account.syncedAt && <small className={styles.ddNote}>Cập nhật lúc {formatDateTime(account.syncedAt)}. Đổi việc thì lịch đổi theo trong vài phút.</small>}
        </dd>
      </dl>
      {account.problem && <p className={styles.problem}>{CALENDAR_MESSAGES.revoked}</p>}
      {!demo && (
        <div className={styles.actions}>
          <a className={buttonStyles.btn} href={GOOGLE_CALENDAR_URL} target="_blank" rel="noreferrer">
            Mở Google Calendar
          </a>
        </div>
      )}
    </>
  );
}

/**
 * Hộp hỏi lại khi ngắt kết nối.
 * @param email    tài khoản đang ngắt; null = đang đóng
 * @param onClose  gọi khi đóng
 * @returns        hộp thoại
 */
function DisconnectCalendarDialog({ email, onClose }: { email: string | null; onClose: () => void }) {
  const toast = useToast();
  const disconnectCalendar = useDisconnectCalendar();

  /** Bấm Ngắt kết nối: gửi, báo, đóng hộp. */
  const confirm = async () => {
    if (!email) return;
    try {
      await disconnectCalendar.mutateAsync();
      toast(CALENDAR_MESSAGES.disconnected(email), 'success');
      onClose();
    } catch (disconnectError) {
      toast(disconnectError instanceof Error ? disconnectError.message : CALENDAR_MESSAGES.notConnected, 'error');
    }
  };

  return (
    <Modal open={email !== null} onClose={onClose} title="Ngắt kết nối Google Calendar?">
      <p className={styles.dialogNote}>
        Lịch <b>{CALENDAR_NAME}</b> cùng các sự kiện ứng dụng đã ghi sẽ bị xóa khỏi Google Calendar <b>{email}</b>. Lịch khác của bạn giữ nguyên.
      </p>
      <div className={styles.dialogActions}>
        <Button variant="ghost" onClick={onClose} disabled={disconnectCalendar.isPending}>
          Hủy
        </Button>
        <Button variant="danger" onClick={() => void confirm()} disabled={disconnectCalendar.isPending}>
          {disconnectCalendar.isPending ? 'Đang ngắt…' : 'Ngắt kết nối'}
        </Button>
      </div>
    </Modal>
  );
}
