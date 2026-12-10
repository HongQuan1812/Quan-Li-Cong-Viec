/* Trang Cấu hình (#/cau-hinh): mỗi trang trong SETTINGS_PAGES một thẻ, bấm thì mở trang đó.
   Thẻ Quản lí tài khoản, Sao lưu chỉ Admin thấy. */
import { Link } from 'react-router';
import { PAGE_ICON } from '../../app/pageIcons';
import { ADMIN_PAGES, PAGE_LABEL, PAGE_PATH, SETTINGS_PAGES } from '../../app/paths';
import { useIsAdmin } from '../../features/auth/useAuth';
import pageStyles from '../../styles/page.module.css';
import styles from './SettingsPage.module.css';

/** Dòng mô tả dưới tên mỗi thẻ */
const SETTINGS_PAGE_DESCRIPTION: Record<(typeof SETTINGS_PAGES)[number], string> = {
  accounts: 'Tạo, sửa tài khoản, phân vai trò',
  backups: 'Nơi lưu, sao lưu ngay, lịch định kì, lịch sử',
  appearance: 'Nền sáng, nền tối hoặc theo máy',
  notify: 'Nhắc việc qua thông báo trên thiết bị và lịch (Google Calendar, link iCal)',
};

/**
 * Trang Cấu hình: các thẻ dẫn tới những trang cấu hình.
 * @returns  lưới thẻ
 */
export function SettingsPage() {
  const isAdmin = useIsAdmin();
  const visiblePages = SETTINGS_PAGES.filter((page) => isAdmin || !ADMIN_PAGES.includes(page));
  return (
    <div className={pageStyles.page}>
      {/* Mỗi trang một thẻ: biểu tượng, tên, mô tả */}
      <nav className={styles.grid} aria-label="Các trang cấu hình">
        {visiblePages.map((page) => (
          <Link key={page} to={PAGE_PATH[page]} className={styles.card}>
            <span className={styles.icon}>{PAGE_ICON[page]}</span>
            <strong className={styles.title}>{PAGE_LABEL[page]}</strong>
            <span className={styles.description}>{SETTINGS_PAGE_DESCRIPTION[page]}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
