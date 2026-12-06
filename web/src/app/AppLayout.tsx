/* Khung ứng dụng: thanh menu + vùng nội dung của từng trang (chép từ Cổng xử lí đơn, mục menu theo bản mẫu).
   Đủ chỗ: menu nằm ngang trên cùng; thiếu chỗ thì thu gọn; vẫn không đủ: thanh trên cùng + menu trượt ra từ bên trái;
   thanh trên cùng thiếu chỗ thì ẩn dải icon, rồi ẩn tên ứng dụng.
   Chỉ xét theo chỗ trống, không theo bề rộng màn hình cố định.
   Mục Cấu hình chỉ nằm trong menu trượt: menu ngang và dải icon không có; menu ngang có nút ☰ ở đầu để mở menu trượt.
   Bước Đăng nhập thêm: kiểm tra đăng nhập, menu tài khoản (avatar), tên người dùng ở cuối menu. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { NavLink, Outlet } from 'react-router';
import { AppMark } from '../components/AppMark';
import { CloseIcon } from '../components/CloseIcon';
import { ScrollToTopButton } from '../components/ScrollToTopButton';
import { useCloseOnEscape } from '../lib/useCloseOnEscape';
import { Icon, PAGE_ICON } from './pageIcons';
import { BAR_PAGES, PAGE_LABEL, PAGE_PATH, type Page } from './paths';
import styles from './AppLayout.module.css';

/** Tên app trên thanh menu. */
const APP_NAME = 'Quản lý công việc';

/**
 * Khung ứng dụng.
 * @returns  thanh menu + trang hiện tại (Outlet)
 */
export function AppLayout() {
  // Menu ngang đang mở menu trượt bằng nút ☰ ở đầu: tạm dùng kiểu menu trượt, đóng thì trả lại menu ngang
  const [drawerForced, setDrawerForced] = useState(false);

  // Không đủ chỗ thì thu gọn dần: menu ngang gọn → menu trượt → ẩn dải icon → ẩn tên ứng dụng
  const { navRef, iconNavRef, appNameRef, stage: measuredStage } = useMenuStage(drawerForced);
  const stage = drawerForced && !DRAWER_STAGES.includes(measuredStage) ? 'drawer' : measuredStage;
  const narrow = DRAWER_STAGES.includes(stage);
  const menuMode = narrow ? 'drawer' : stage === 'compact' ? 'compact' : 'bar';
  const topbarMode = stage === 'drawerNoIcons' ? 'noIcons' : stage === 'drawerMinimal' ? 'minimal' : 'full';
  const [open, setOpen] = useState(false);
  const drawerOpen = narrow && open;
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const barMenuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const unforceTimerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(unforceTimerRef.current), []);

  // Mở menu: đưa con trỏ bàn phím vào mục đầu tiên; bấm Esc thì đóng
  useEffect(() => {
    if (!drawerOpen) return;
    navRef.current?.querySelector('a')?.focus();
  }, [drawerOpen]);
  useCloseOnEscape(drawerOpen, () => closeDrawer());

  // Menu ngang: các trang "của tôi" và Tôi; menu trượt thêm Cấu hình ở cuối
  const menuPages: readonly Page[] = narrow ? [...BAR_PAGES, 'settings'] : BAR_PAGES;

  /**
   * Đóng menu trượt; mở bằng nút ☰ của menu ngang thì trả lại menu ngang.
   * @param returnFocus  true thì trả con trỏ bàn phím về nút đã mở menu (bấm chọn trang thì không)
   */
  function closeDrawer(returnFocus = true) {
    setOpen(false);
    if (!drawerForced) {
      if (returnFocus) menuButtonRef.current?.focus();
      return;
    }
    // Chờ menu trượt vào hết rồi mới trả lại menu ngang
    unforceTimerRef.current = window.setTimeout(() => {
      setDrawerForced(false);
      if (returnFocus) requestAnimationFrame(() => barMenuButtonRef.current?.focus());
    }, DRAWER_SLIDE_MS);
  }

  /** Nút ☰ ở đầu menu ngang: chuyển sang kiểu menu trượt (đang đóng) rồi mới mở, để menu trượt ra như ở màn hình hẹp. */
  function openDrawerFromBar() {
    window.clearTimeout(unforceTimerRef.current);
    flushSync(() => setDrawerForced(true));
    drawerRef.current?.getBoundingClientRect();
    setOpen(true);
  }

  return (
    <div className={styles.shell} data-menu={menuMode} data-topbar={topbarMode}>
      {/* Thanh trên cùng: chỉ hiện khi dùng menu trượt. ☰ · dấu app · tên · icon các trang */}
      <header className={styles.topbar}>
        <button
          ref={menuButtonRef}
          type="button"
          className={styles.menuButton}
          aria-label="Mở menu"
          aria-controls="drawer"
          aria-expanded={drawerOpen}
          onClick={() => setOpen(true)}
        >
          <MenuIcon />
        </button>
        <AppMark size={30} />
        <span ref={appNameRef} className={styles.appName}>{APP_NAME}</span>

        {/* Các trang dạng icon (rê chuột hiện tên trang), để chuyển trang nhanh mà không cần mở menu trượt */}
        <nav ref={iconNavRef} className={styles.iconNav} aria-label="Chuyển trang nhanh">
          {BAR_PAGES.map((page) => (
            <NavLink key={page} to={PAGE_PATH[page]} aria-label={PAGE_LABEL[page]} title={PAGE_LABEL[page]}>
              {PAGE_ICON[page]}
            </NavLink>
          ))}
        </nav>
      </header>
      {drawerOpen && <div className={styles.backdrop} onClick={() => closeDrawer()} />}

      {/* Menu: các trang */}
      <aside
        ref={drawerRef}
        id="drawer"
        className={`${styles.drawer} ${drawerOpen ? styles.open : ''}`}
        aria-label="Menu"
        inert={narrow && !open}
      >
        {/* Chỉ hiện ở menu ngang: mở menu trượt (có thêm mục Cấu hình) */}
        <button
          ref={barMenuButtonRef}
          type="button"
          className={styles.barMenuButton}
          aria-label="Mở menu"
          aria-controls="drawer"
          aria-expanded={false}
          onClick={openDrawerFromBar}
        >
          <MenuIcon />
        </button>
        <div className={styles.brand}>
          <AppMark />
          <p className={styles.appName}>{APP_NAME}</p>
          <button type="button" className={`${styles.iconButton} ${styles.close}`} aria-label="Đóng menu" onClick={() => closeDrawer()}>
            <CloseIcon />
          </button>
        </div>

        <nav ref={navRef} className={styles.nav} aria-label="Điều hướng">
          {menuPages.map((page) => (
            <NavLink key={page} to={PAGE_PATH[page]} onClick={() => closeDrawer(false)}>
              {PAGE_ICON[page]}
              <span>{PAGE_LABEL[page]}</span>
            </NavLink>
          ))}
        </nav>

        <div className={styles.spacer} />
      </aside>

      <div className={styles.main}>
        <Outlet />
      </div>
      {/* cuộn xuống sâu thì hiện nút lên đầu trang, mọi trang */}
      <ScrollToTopButton />
    </div>
  );
}

/* Các mức thu gọn, theo thứ tự: menu ngang đủ cả · menu ngang gọn (ẩn tên tài khoản, nhãn ô vai trò) ·
   menu trượt (thanh trên cùng đủ cả) · menu trượt, thanh trên cùng ẩn dải icon · menu trượt, thanh trên cùng ẩn cả tên ứng dụng */
const MENU_STAGES = ['full', 'compact', 'drawer', 'drawerNoIcons', 'drawerMinimal'] as const;
type MenuStage = (typeof MENU_STAGES)[number];
/** Thời gian menu trượt vào / ra (ms), như transition của .drawer trong AppLayout.module.css */
const DRAWER_SLIDE_MS = 220;
/** Các mức dùng menu trượt */
const DRAWER_STAGES: readonly MenuStage[] = ['drawer', 'drawerNoIcons', 'drawerMinimal'];

/**
 * Chọn mức thu gọn của menu theo chỗ trống, thu gọn theo một chiều qua MENU_STAGES.
 * Ở mỗi mức, đo phần sẽ bị ẩn ở mức sau (menu ngang: nav các trang; menu trượt: dải icon, rồi tên ứng dụng trên thanh trên cùng);
 * phần đó bị bóp (nội dung tràn ra ngoài khung) thì xuống mức tiếp theo.
 * Đây là luật duy nhất, không có mốc bề rộng màn hình cố định: màn hình điện thoại cũng ra menu trượt vì đo thấy hết chỗ.
 * Đổi bề ngang cửa sổ thì thử lại từ mức "đủ cả" rồi đo;
 * việc thử chạy trước khi vẽ nên không nháy.
 * @param drawerForced  menu ngang đang tạm dùng kiểu menu trượt (mở bằng nút ☰): không đo, đóng lại thì đo tiếp
 * @returns             navRef gắn vào nav các trang; iconNavRef, appNameRef gắn vào dải icon và tên ứng dụng trên thanh trên cùng;
 *                      stage = mức thu gọn hiện tại
 */
function useMenuStage(drawerForced: boolean) {
  const navRef = useRef<HTMLElement>(null);
  const iconNavRef = useRef<HTMLElement>(null);
  const appNameRef = useRef<HTMLElement>(null);
  const [stage, setStage] = useState<MenuStage>('full');
  const measuredWidthRef = useRef(window.innerWidth);

  // Đo khi mới vẽ, khi đổi bề ngang cửa sổ và khi font tải xong (chữ rộng ra)
  useLayoutEffect(() => {
    // Phần đang đo bị tràn: xuống mức tiếp theo (mức cuối thì thôi, không còn gì để ẩn)
    const check = () => {
      if (drawerForced) return;
      const measuredElement = { full: navRef, compact: navRef, drawer: iconNavRef, drawerNoIcons: appNameRef, drawerMinimal: null }[stage]?.current;
      const nextStage = MENU_STAGES[MENU_STAGES.indexOf(stage) + 1];
      if (nextStage && measuredElement && measuredElement.scrollWidth > measuredElement.clientWidth) setStage(nextStage);
    };

    // Đổi bề ngang: đang thu gọn thì thử lại mức đủ cả (lần vẽ sau đo lại); đang đủ cả thì đo luôn.
    // Chỉ đổi chiều cao (điện thoại ẩn / hiện thanh địa chỉ khi cuộn) thì bỏ qua
    const retry = () => {
      if (window.innerWidth === measuredWidthRef.current) return;
      measuredWidthRef.current = window.innerWidth;
      if (stage === 'full') check();
      else setStage('full');
    };

    check();
    window.addEventListener('resize', retry);
    document.fonts?.ready.then(check);
    return () => window.removeEventListener('resize', retry);
  }, [stage, drawerForced]);

  return { navRef, iconNavRef, appNameRef, stage };
}

/* ---------- biểu tượng ---------- */

function MenuIcon() {
  return (
    <Icon size={22} strokeWidth={2}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </Icon>
  );
}

