/* Màn chào khi mở web: logo động Done thật to giữa màn hình; đánh dấu tích xong thì logo bay, thu nhỏ về chỗ logo trên menu (góc trái trên),
   nền chào mờ dần để lộ trang. Mỗi thẻ trình duyệt chào một lần; máy đặt giảm chuyển động thì không chào. */
import { useEffect, useRef, useState } from 'react';
import { AppLogo, LOGO_RATIO } from '../components/AppLogo';
import styles from './WelcomeSplash.module.css';

/** Lúc bắt đầu bay về menu (ms): logo đã vẽ xong dấu tích và tô đặc ô (giây thứ 3,3 của vòng vẽ). */
const FLY_AT_MS = 3400;
/** Thời gian bay về menu (ms), khớp transition trong CSS; quá lâu chưa xong (tab ẩn…) thì vẫn kết thúc. */
const FLY_MS = 800;
/** Logo to nhất (px chiều cao); không quá 90% bề ngang, 45% chiều cao màn hình. */
const BIG_LOGO_MAX_HEIGHT = 300;
/** Đánh dấu thẻ trình duyệt này đã chào. */
const WELCOME_SHOWN_KEY = 'welcomeShown';

/** Lần mở web này có chào không (tính một lần, React vẽ hai lần ở chế độ dev vẫn ra cùng kết quả); chào xong thì false. */
let welcomePending: boolean | undefined;

/**
 * Có chào không: chưa chào ở thẻ này và máy không đặt giảm chuyển động.
 * Chỉ hỏi, chưa đánh dấu: chưa đăng nhập thì sang trang Đăng nhập (đăng nhập Google tải lại trang), vào lại app vẫn chào.
 * @returns  true thì hiện màn chào
 */
export function takeWelcome(): boolean {
  welcomePending ??= !sessionStorage.getItem(WELCOME_SHOWN_KEY) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return welcomePending;
}

/**
 * Màn chào. Phải vẽ cùng lúc với logo trên menu để hai logo chạy cùng nhịp, đáp xuống là trùng khớp.
 * @param getTarget  trả logo trên menu đang hiện (để bay tới); không có (menu đang ẩn logo) thì chỉ mờ dần
 * @param onDone     xong màn chào (AppLayout bỏ màn chào, hiện lại logo trên menu)
 * @returns          lớp phủ toàn màn hình; bấm vào thì bay về ngay
 */
export function WelcomeSplash({ getTarget, onDone }: { getTarget: () => Element | null | undefined; onDone: () => void }) {
  const logoRef = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState<'fly' | 'fade' | null>(null);
  const leavingRef = useRef(false);
  const [bigHeight] = useState(() => Math.round(Math.min(BIG_LOGO_MAX_HEIGHT, (window.innerWidth * 0.9) / LOGO_RATIO, window.innerHeight * 0.45)));

  // Giữ hàm mới nhất (kiểu menu có thể đổi trong lúc chào) để lúc bay đo đúng logo đang hiện
  const latestRef = useRef({ getTarget, onDone });
  latestRef.current = { getTarget, onDone };

  /** Bay về chỗ logo trên menu: dời và thu nhỏ logo to cho khớp khung logo nhỏ. */
  function leave() {
    const logo = logoRef.current;
    if (!logo || leavingRef.current) return;
    leavingRef.current = true;
    const target = latestRef.current.getTarget()?.getBoundingClientRect();
    const source = logo.getBoundingClientRect();
    if (!target || target.width === 0) {
      setLeaving('fade');
      return;
    }
    const scale = target.width / source.width;
    logo.style.transform = `translate(${target.left - source.left}px, ${target.top - source.top}px) scale(${scale})`;
    setLeaving('fly');
  }

  // Hiện ra thì đánh dấu thẻ này đã chào; vẽ xong dấu tích thì bay (đếm từ lúc hiện, AppLayout vẽ lại cũng không đếm lại)
  const leaveRef = useRef(leave);
  leaveRef.current = leave;
  useEffect(() => {
    sessionStorage.setItem(WELCOME_SHOWN_KEY, '1');
    const timer = window.setTimeout(() => leaveRef.current(), FLY_AT_MS);
    return () => window.clearTimeout(timer);
  }, []);

  // Đang bay / mờ: chờ xong rồi báo (không dựa vào transitionend, tab ẩn thì có khi không chạy)
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => {
      welcomePending = false;
      latestRef.current.onDone();
    }, FLY_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  return (
    <div className={styles.splash} data-leaving={leaving ?? undefined} onClick={leave} aria-hidden="true">
      <div className={styles.backdrop} />
      <div ref={logoRef} className={styles.logo}>
        <AppLogo height={bigHeight} />
      </div>
    </div>
  );
}
