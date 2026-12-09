/* Khung "Không làm phiền" (docs 12): giờ yên lặng (Từ, Đến, cả thứ Bảy, Chủ nhật, tin Đã quá hạn vẫn gửi ngay), gom tin. Đổi là lưu ngay.
   Giờ yên lặng: Từ trùng Đến thì không lưu (giữ giờ cũ). */
import type { NotifySettings } from '@qlcv/shared';
import { TimeInput } from '../../components/TimeInput';
import pageStyles from '../../styles/page.module.css';
import styles from './Notify.module.css';

/**
 * Khung Không làm phiền.
 * @param settings  cấu hình đang có
 * @param onChange  gọi với cấu hình mới khi đổi
 * @returns         khung
 */
export function QuietCard({ settings, onChange }: { settings: NotifySettings; onChange: (settings: NotifySettings) => void }) {
  const { quiet } = settings;

  /** Đổi một ô của giờ yên lặng; Từ trùng Đến thì bỏ qua. */
  const changeQuiet = (patch: Partial<NotifySettings['quiet']>) => {
    const next = { ...quiet, ...patch };
    if (next.from === next.to) return;
    onChange({ ...settings, quiet: next });
  };

  return (
    <section className={pageStyles.card} aria-labelledby="notify-quiet-title">
      <h2 id="notify-quiet-title" className={styles.cardTitle}>
        Không làm phiền
      </h2>
      <label className={styles.row}>
        <input type="checkbox" className={styles.checkbox} checked={quiet.on} onChange={(event) => changeQuiet({ on: event.target.checked })} />
        <span>
          <b>Giờ yên lặng</b>
          <small>Trong khoảng này không đẩy thông báo lên thiết bị. Hết giờ, các tin đang chờ hiện chung một thông báo. Google Calendar vẫn nhắc đúng giờ.</small>
        </span>
      </label>
      {quiet.on && (
        <div className={styles.times}>
          <label>
            Từ <span className={styles.timeInput}>
              <TimeInput value={quiet.from} onValueChange={(from) => changeQuiet({ from })} aria-label="Giờ yên lặng từ" />
            </span>
          </label>
          <label>
            đến <span className={styles.timeInput}>
              <TimeInput value={quiet.to} onValueChange={(to) => changeQuiet({ to })} aria-label="Giờ yên lặng đến" />
            </span>
          </label>
          <label>
            <input type="checkbox" className={styles.checkbox} checked={quiet.weekend} onChange={(event) => changeQuiet({ weekend: event.target.checked })} /> Cả ngày thứ Bảy, Chủ nhật
          </label>
          <label className={styles.subRow}>
            <input type="checkbox" className={styles.checkbox} checked={quiet.overdue} onChange={(event) => changeQuiet({ overdue: event.target.checked })} />
            <span>
              Tin "Đã quá hạn" vẫn gửi ngay
              <small>Không chọn: chờ hết giờ yên lặng như các tin khác.</small>
            </span>
          </label>
        </div>
      )}
      <label className={styles.row}>
        <input type="checkbox" className={styles.checkbox} checked={settings.batch} onChange={(event) => onChange({ ...settings, batch: event.target.checked })} />
        <span>
          <b>Gom tin</b>
          <small>Nhiều tin tới liền nhau thì gộp thành một thông báo, VD: "3 việc mới được giao cho bạn". Mỗi 10 phút nhiều nhất một thông báo. Tắt: mỗi tin một thông báo.</small>
        </span>
      </label>
    </section>
  );
}
