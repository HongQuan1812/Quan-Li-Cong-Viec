/* Bảng "Nhận tin gì, qua kênh nào" (docs 12): loại tin × kênh, mỗi ô một ô tích, đổi là lưu ngay.
   Tin không có mốc giờ không ghi lên Google Calendar ("—"). Kênh chưa kết nối / chưa bật thì đầu cột ghi nhỏ. */
import { NOTIFY_TYPES, NOTIFY_TYPE_INFO, type NotifyChannel, type NotifySettings } from '@qlcv/shared';
import pageStyles from '../../styles/page.module.css';
import styles from './Notify.module.css';

/**
 * Bảng loại tin × kênh.
 * @param settings          cấu hình đang có
 * @param onChange          gọi với cấu hình mới khi tích / bỏ tích
 * @param calendarConnected đã kết nối Google Calendar
 * @param pushOn            trình duyệt này đang bật thông báo
 * @returns                 khung bảng
 */
export function NotifyTypeTable({
  settings,
  onChange,
  calendarConnected,
  pushOn,
}: {
  settings: NotifySettings;
  onChange: (settings: NotifySettings) => void;
  calendarConnected: boolean;
  pushOn: boolean;
}) {
  /** Tích / bỏ tích một ô. */
  const toggle = (type: (typeof NOTIFY_TYPES)[number], channel: NotifyChannel, checked: boolean) =>
    onChange({ ...settings, types: { ...settings.types, [type]: { ...settings.types[type], [channel]: checked } } });

  return (
    <section className={pageStyles.card} aria-labelledby="notify-types-title">
      <h2 id="notify-types-title" className={styles.cardTitle}>
        Nhận tin gì, qua kênh nào
      </h2>
      <p className={styles.lead}>Mọi tin vẫn luôn có trong app. Ở đây chỉ chọn tin nào được nhắc thêm ra ngoài. Chỉ tin có mốc giờ mới ghi lên Google Calendar được.</p>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Loại tin</th>
              <th scope="col">
                Google Calendar{!calendarConnected && <small>chưa kết nối</small>}
              </th>
              <th scope="col">Thiết bị{!pushOn && <small>chưa bật</small>}</th>
            </tr>
          </thead>
          <tbody>
            {NOTIFY_TYPES.map((type) => {
              const { label, description, timed } = NOTIFY_TYPE_INFO[type];
              return (
                <tr key={type}>
                  <th scope="row">
                    <b>{label}</b>
                    <small>{description}</small>
                  </th>
                  <td>
                    {timed ? (
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={settings.types[type].calendar}
                        onChange={(event) => toggle(type, 'calendar', event.target.checked)}
                        aria-label={`${label} qua Google Calendar`}
                      />
                    ) : (
                      <span className={styles.none} title="Tin này không có mốc giờ">
                        —
                      </span>
                    )}
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      className={styles.checkbox}
                      checked={settings.types[type].push}
                      onChange={(event) => toggle(type, 'push', event.target.checked)}
                      aria-label={`${label} qua thông báo trên thiết bị`}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
