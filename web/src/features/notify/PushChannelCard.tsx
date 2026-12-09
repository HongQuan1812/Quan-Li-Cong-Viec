/* Khung kênh Thông báo trên thiết bị (docs 12): một câu, một việc cần làm theo tình trạng quyền của trình duyệt, phần phụ thu gọn.
   Chưa bật: Bật thông báo (trình duyệt hỏi quyền), Xem mẫu · Đang bật: Gửi thử (máy chủ gửi qua Web Push) · Đang chặn: các bước mở lại, Tôi đã mở xong · iPhone chưa thêm vào màn hình chính · không hỗ trợ. */
import { useState } from 'react';
import { NOTIFY_MESSAGES } from '@qlcv/shared';
import { usePushDevice, useSendTestPush } from '../../api/notify';
import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import pageStyles from '../../styles/page.module.css';
import { PAGE_ICON } from '../../app/pageIcons';
import { PUSH_TEXT, browserName, showTestNotice, type PushPermissionState } from './browserPush';
import { NoticePreview } from './NoticePreview';
import { webPushSupported } from './pushDevice';
import { PushHelp, UnblockSteps } from './PushHelp';
import styles from './Notify.module.css';

/** Nhãn tình trạng ở góc khung. */
function StateBadge({ state }: { state: PushPermissionState }) {
  if (state === 'granted') return <span className={`${styles.badge} ${styles.badgeOn}`}>Đang bật</span>;
  if (state === 'denied') return <span className={`${styles.badge} ${styles.badgeOff}`}>Đang chặn</span>;
  return <span className={styles.badge}>Chưa bật</span>;
}

/**
 * Khung Thông báo trên thiết bị.
 * @param state    tình trạng quyền thông báo của trình duyệt này
 * @param recheck  kiểm lại quyền, trả tình trạng mới
 * @returns        khung kênh
 */
export function PushChannelCard({ state, recheck }: { state: PushPermissionState; recheck: () => PushPermissionState }) {
  const toast = useToast();
  const [previewing, setPreviewing] = useState(false);
  const browser = browserName();
  const pushable = webPushSupported();
  const device = usePushDevice(state === 'granted' && pushable);
  const sendTest = useSendTestPush();

  /** Bật thông báo: trình duyệt hỏi quyền. */
  const ask = async () => {
    try {
      const permission = await Notification.requestPermission();
      recheck();
      if (permission === 'granted') toast(PUSH_TEXT.granted, 'success');
      else if (permission === 'denied') toast(PUSH_TEXT.denied(browser), 'error');
    } catch {
      toast(PUSH_TEXT.askBlocked, 'error');
    }
  };

  /** Gửi thử: máy chủ gửi thông báo thật tới thiết bị này; trình duyệt không có Web Push thì hiện ngay trên trình duyệt, không được nữa thì bản xem trước trong trang. */
  const test = async () => {
    if (!pushable) {
      if (showTestNotice()) return toast(PUSH_TEXT.testSent, 'success');
      setPreviewing(true);
      return toast(PUSH_TEXT.testPreview);
    }
    const endpoint = device.data ?? (await device.refetch()).data;
    if (!endpoint) return toast(NOTIFY_MESSAGES.subscribeFailed, 'error');
    sendTest.mutate(endpoint, {
      onSuccess: () => toast(PUSH_TEXT.testSent, 'success'),
      onError: (error) => toast(error.message, 'error'),
    });
  };

  /** Tôi đã mở xong: kiểm lại quyền. */
  const confirmUnblocked = () => {
    if (recheck() === 'granted') toast(PUSH_TEXT.granted, 'success');
    else toast(PUSH_TEXT.stillDenied, 'error');
  };

  const peek = (
    <button type="button" className={styles.link} onClick={() => setPreviewing(true)}>
      Xem mẫu
    </button>
  );

  let body;
  if (state === 'granted')
    body = (
      <>
        <p>Máy này đang nhận thông báo, kể cả khi đã đóng tab. Điện thoại cần bật riêng.</p>
        <div className={styles.actions}>
          <Button onClick={() => void test()} disabled={sendTest.isPending || device.isFetching}>
            {sendTest.isPending ? 'Đang gửi…' : 'Gửi thử'}
          </Button>
        </div>
        <PushHelp />
      </>
    );
  else if (state === 'denied')
    body = (
      <>
        <p>{browser} đang chặn app này. Mở lại:</p>
        <UnblockSteps />
        <div className={styles.actions}>
          <Button variant="primary" onClick={confirmUnblocked}>
            Tôi đã mở xong
          </Button>
          {peek}
        </div>
        <PushHelp />
      </>
    );
  else if (state === 'ios')
    body = (
      <>
        <p>Trên iPhone, cần thêm app vào màn hình chính trước:</p>
        <ol className={styles.steps}>
          <li>
            <span>Mở trang này bằng <b>Safari</b></span>
          </li>
          <li>
            <span>Bấm <b>Chia sẻ</b> → <b>Thêm vào MH chính</b></span>
          </li>
          <li>
            <span>Mở app từ màn hình chính, vào lại đây</span>
          </li>
        </ol>
        <div className={styles.actions}>{peek}</div>
      </>
    );
  else if (state === 'unsupported') body = <p>Trình duyệt này không hỗ trợ. Dùng Chrome, Edge, Firefox hoặc Safari bản mới.</p>;
  else
    body = (
      <>
        <p>Nhận tin ngay khi có việc cần bạn, kể cả khi đã đóng tab.</p>
        <div className={styles.actions}>
          <Button variant="primary" onClick={() => void ask()}>
            Bật thông báo
          </Button>
          {peek}
        </div>
        <PushHelp />
      </>
    );

  return (
    <section className={`${pageStyles.card} ${styles.channel}`} aria-labelledby="notify-push-title">
      <div className={styles.head}>
        <span className={styles.icon}>{PAGE_ICON.notify}</span>
        <div>
          <h2 id="notify-push-title">Thông báo trên thiết bị</h2>
          <p className={styles.sub}>Góc màn hình máy tính, màn hình khóa điện thoại</p>
        </div>
        <StateBadge state={state} />
      </div>
      {body}
      {previewing && <NoticePreview onDone={() => setPreviewing(false)} />}
    </section>
  );
}
