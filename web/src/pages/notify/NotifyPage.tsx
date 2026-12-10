/* Trang Cấu hình › Thông báo (#/cau-hinh/thong-bao, docs 12): nhắc việc ra ngoài app qua thông báo trên thiết bị và lịch (Google Calendar, link iCal). Mỗi người tự chọn, chỉ áp dụng cho mình.
   Đổi gì lưu ngay, không có nút Lưu. */
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { PageHead } from '../../components/PageHead';
import { useCalendarFeed, useCalendarStatus } from '../../api/calendar';
import { useNotifySettings, useSaveNotifySettings } from '../../api/notify';
import { usePushPermission } from '../../features/notify/browserPush';
import { CalendarChannelCard } from '../../features/notify/CalendarChannelCard';
import { NotifyTypeTable } from '../../features/notify/NotifyTypeTable';
import { PushChannelCard } from '../../features/notify/PushChannelCard';
import { QuietCard } from '../../features/notify/QuietCard';
import { RemindCard } from '../../features/notify/RemindCard';
import styles from '../../features/notify/Notify.module.css';
import pageStyles from '../../styles/page.module.css';
import { BackToSettings } from '../settings/BackToSettings';

/**
 * Trang Thông báo: hai khung kênh (thiết bị; Google Calendar, trong đó có mục link iCal), bảng loại tin × kênh, Nhắc hạn chót, Không làm phiền.
 * @returns  trang
 */
export function NotifyPage() {
  const settingsQuery = useNotifySettings();
  const saveSettings = useSaveNotifySettings();
  const [pushState, recheckPush] = usePushPermission();
  // Cột Lịch: đã kết nối Google Calendar hoặc đã bật link iCal
  const calendarConnected = !!useCalendarStatus().data?.account || !!useCalendarFeed().data?.feed;
  const settings = settingsQuery.data;
  const loadError = loadErrorMessage(settingsQuery);

  return (
    <div className={pageStyles.page}>
      <BackToSettings />
      <PageHead title="Thông báo" lead="Nhắc việc ra ngoài app qua thông báo trên thiết bị và lịch. Mỗi người tự chọn, chỉ áp dụng cho bạn." />
      <div className={styles.grid}>
        <PushChannelCard state={pushState} recheck={recheckPush} />
        <CalendarChannelCard />
      </div>
      {loadError && <LoadError message={loadError} />}
      {settings && (
        <>
          <NotifyTypeTable settings={settings} onChange={saveSettings} calendarConnected={calendarConnected} pushOn={pushState === 'granted'} />
          <div className={styles.grid}>
            <RemindCard settings={settings} onChange={saveSettings} />
            <QuietCard settings={settings} onChange={saveSettings} />
          </div>
        </>
      )}
    </div>
  );
}
