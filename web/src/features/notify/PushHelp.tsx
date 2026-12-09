/* Hai mục thu gọn của khung Thông báo trên thiết bị (chỉ mở một mục một lúc): Vẫn không được? · Quá nhiều thông báo từ trang khác?
   Kèm các bước mở lại khi trình duyệt đang chặn. Máy đang dùng xếp đầu bảng thiết bị, ghi "máy này". */
import type { ReactNode } from 'react';
import { useToast } from '../../components/Toast';
import { PUSH_TEXT, browserName, deviceKind, siteSettingsUrl, type DeviceKind } from './browserPush';
import styles from './Notify.module.css';

/** Biểu tượng "điều chỉnh" cạnh thanh địa chỉ (Chrome, Edge), vẽ nhỏ để người dùng nhận ra. */
const TUNE_ICON = (
  <svg className={styles.key} viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <path d="M2 5h7M12 5h2M2 11h2M7 11h7" />
    <circle cx="10.5" cy="5" r="1.6" />
    <circle cx="5.5" cy="11" r="1.6" />
  </svg>
);

/**
 * Các bước đánh số.
 * @param steps  mỗi bước một dòng
 * @returns      <ol>
 */
function Steps({ steps }: { steps: readonly ReactNode[] }) {
  return (
    <ol className={styles.steps}>
      {steps.map((step, index) => (
        <li key={index}>
          <span>{step}</span>
        </li>
      ))}
    </ol>
  );
}

/** @returns các bước mở lại thông báo cho riêng app này, theo trình duyệt đang dùng */
export function UnblockSteps() {
  const browser = browserName();
  if (browser === 'Safari')
    return (
      <Steps
        steps={[
          <>Mở <b>Safari › Cài đặt › Trang web</b></>,
          <>Chọn <b>Thông báo</b>, tìm app này, chọn <b>Cho phép</b></>,
          'Tải lại trang',
        ]}
      />
    );
  if (browser === 'Firefox')
    return <Steps steps={['Bấm biểu tượng bên trái thanh địa chỉ', <>Ở <b>Gửi thông báo</b>, bấm <b>×</b> để bỏ chặn</>, <>Tải lại trang, bấm <b>Bật thông báo</b></>]} />;
  return (
    <Steps
      steps={[
        <>Bấm {TUNE_ICON} bên trái thanh địa chỉ</>,
        <>Chọn <b>Cài đặt trang web</b></>,
        <>Ở <b>Thông báo</b>, chọn <b>Cho phép</b></>,
        'Tải lại trang',
      ]}
    />
  );
}

/** Một dòng bảng thiết bị: loại thiết bị, tên, đường dẫn cài đặt (bước cuối in đậm). */
type DeviceRow = [DeviceKind, string, readonly string[]];

/**
 * Bảng đường dẫn cài đặt theo từng loại thiết bị, máy đang dùng xếp đầu và tô nhẹ.
 * @param rows  các dòng
 * @returns     bảng thiết bị
 */
function DeviceTable({ rows }: { rows: readonly DeviceRow[] }) {
  const current = deviceKind();
  const sorted = [...rows].sort((left, right) => Number(right[0] === current) - Number(left[0] === current));
  return (
    <div className={styles.devices}>
      {sorted.map(([kind, name, path]) => (
        <div key={kind} className={`${styles.device} ${kind === current ? styles.deviceCurrent : ''}`}>
          <span className={styles.deviceName}>
            {name}
            {kind === current && <em>máy này</em>}
          </span>
          <span className={styles.path}>
            {path.map((step, index) => (
              <span key={index}>
                {index > 0 && <i>›</i>}
                {index === path.length - 1 ? <b>{step}</b> : step}
              </span>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Một mục thu gọn; mọi mục cùng tên nhóm nên mở mục này thì mục kia đóng.
 * @param title     tiêu đề một dòng
 * @param children  nội dung khi mở
 * @returns         <details>
 */
function HelpBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className={styles.more} name="notify-help">
      <summary>{title}</summary>
      <div className={styles.moreBody}>{children}</div>
    </details>
  );
}

/** @returns mục Vẫn không được?: thiết bị có thể đang tắt thông báo của trình duyệt */
function StillNotWorking() {
  const browser = browserName();
  const appName = browser === 'Chrome' ? 'Google Chrome' : browser;
  return (
    <HelpBox title="Vẫn không được?">
      <p className={styles.helpNote}>Thiết bị có thể đang tắt thông báo của trình duyệt. Bật lại trong cài đặt của thiết bị:</p>
      <DeviceTable
        rows={[
          ['mac', 'Máy Mac', ['Cài đặt hệ thống', 'Thông báo', appName, 'Bật']],
          ['win', 'Máy Windows', ['Cài đặt', 'Hệ thống', 'Thông báo', appName, 'Bật']],
          ['android', 'Android', ['Cài đặt', 'Ứng dụng', browser, 'Thông báo', 'Bật']],
          ['ios', 'iPhone, iPad', ['Cài đặt', 'Thông báo', 'chọn app này', 'Bật']],
        ]}
      />
    </HelpBox>
  );
}

/** @returns mục Quá nhiều thông báo từ trang khác?: tắt thông báo của trang web, ứng dụng khác */
function TooManyNotices() {
  const toast = useToast();
  const browser = browserName();
  const url = siteSettingsUrl();

  /** Sao chép địa chỉ trang cài đặt; trình duyệt không cho thì bôi đen để người dùng tự chép. */
  const copyUrl = (button: HTMLButtonElement) => {
    const selectManually = () => {
      const code = button.parentElement?.querySelector('code');
      if (!code) return;
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      toast(PUSH_TEXT.copyManual);
    };
    if (!navigator.clipboard) return selectManually();
    navigator.clipboard.writeText(url).then(() => toast(PUSH_TEXT.copied, 'success'), selectManually);
  };

  const webSteps =
    browser === 'Safari' || !url ? (
      <Steps steps={[<>Mở <b>Safari › Cài đặt › Trang web › Thông báo</b></>, <>Ở trang muốn tắt, chọn <b>Từ chối</b></>]} />
    ) : (
      <ol className={styles.steps}>
        <li>
          <div>
            Dán địa chỉ này vào thanh địa chỉ, bấm Enter
            <div className={styles.copy}>
              <code>{url}</code>
              <button type="button" className={styles.link} onClick={(event) => copyUrl(event.currentTarget)}>
                Sao chép
              </button>
            </div>
          </div>
        </li>
        <li>
          <span>
            {browser === 'Firefox' ? (
              <>Kéo xuống <b>Quyền › Thông báo › Cài đặt…</b>, ở trang muốn tắt chọn <b>Chặn</b></>
            ) : (
              <>Ở danh sách <b>Được phép gửi thông báo</b>, bấm <b>⋮</b> cạnh trang muốn tắt, chọn <b>Chặn</b></>
            )}
          </span>
        </li>
      </ol>
    );

  return (
    <HelpBox title="Quá nhiều thông báo từ trang khác?">
      <section className={styles.part}>
        <h4 className={styles.subhead}>Trang web khác trong {browser}</h4>
        {webSteps}
        <p className={styles.helpNote}>
          Mẹo: khi thông báo phiền hiện ra, bấm <b>⋯</b> ngay trên thông báo đó để tắt trang đó.
        </p>
      </section>
      <section className={styles.part}>
        <h4 className={styles.subhead}>Ứng dụng khác trên thiết bị</h4>
        <DeviceTable
          rows={[
            ['mac', 'Máy Mac', ['Cài đặt hệ thống', 'Thông báo', 'chọn ứng dụng', 'Tắt']],
            ['win', 'Máy Windows', ['Cài đặt', 'Hệ thống', 'Thông báo', 'Tắt ứng dụng đó']],
            ['android', 'Android', ['Cài đặt', 'Ứng dụng', 'chọn ứng dụng', 'Thông báo', 'Tắt']],
            ['ios', 'iPhone, iPad', ['Cài đặt', 'Thông báo', 'chọn ứng dụng', 'Tắt']],
          ]}
        />
      </section>
    </HelpBox>
  );
}

/** @returns hai mục thu gọn đặt cuối khung Thông báo trên thiết bị */
export function PushHelp() {
  return (
    <div className={styles.helps}>
      <StillNotWorking />
      <TooManyNotices />
    </div>
  );
}
