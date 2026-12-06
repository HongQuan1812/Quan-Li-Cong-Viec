/* Trang Cấu hình (#/cau-hinh): mỗi trang trong SETTINGS_PAGES một thẻ, bấm thì mở trang đó.
   Thêm thẻ theo từng bước: Quản lí tài khoản (bước 2, chỉ Admin), Thông báo (bước 10). */
import { Link } from 'react-router';
import { PAGE_ICON } from '../../app/pageIcons';
import { PAGE_LABEL, PAGE_PATH, SETTINGS_PAGES } from '../../app/paths';
import pageStyles from '../../styles/page.module.css';
import styles from './SettingsPage.module.css';

/** Dòng mô tả dưới tên mỗi thẻ */
const SETTINGS_PAGE_DESCRIPTION: Record<(typeof SETTINGS_PAGES)[number], string> = {
  appearance: 'Nền sáng, nền tối hoặc theo máy',
};

/**
 * Trang Cấu hình: các thẻ dẫn tới những trang cấu hình.
 * @returns  lưới thẻ
 */
export function SettingsPage() {
  return (
    <div className={pageStyles.page}>
      {/* Mỗi trang một thẻ: biểu tượng, tên, mô tả */}
      <nav className={styles.grid} aria-label="Các trang cấu hình">
        {SETTINGS_PAGES.map((page) => (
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
