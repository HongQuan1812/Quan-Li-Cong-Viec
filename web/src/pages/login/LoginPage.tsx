/* Trang Đăng nhập (chép từ Cổng xử lí đơn: một khung ở giữa, nút Google; logo Done của app, không có logo, tên trường). */
import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router';
import { AUTH_MESSAGES, GOOGLE_LOGIN_ERRORS, GOOGLE_LOGIN_ERROR_PARAM, type GoogleLoginError } from '@qlcv/shared';
import { useDemoUsers, useLogin, useSession } from '../../api/auth';
import { HOME_PATH } from '../../app/paths';
import { AppLogo } from '../../components/AppLogo';
import { useToast } from '../../components/Toast';
import { SHOW_DEMO } from '../../lib/env';
import styles from './LoginPage.module.css';

/**
 * Câu báo cho một lần đăng nhập Google không thành công (máy chủ chuyển về trang này kèm mã lỗi).
 * @param error  mã lỗi trên đường dẫn
 * @returns      câu báo hiện trong toast đỏ
 */
function googleLoginErrorMessage(error: GoogleLoginError): string {
  return error === 'notConfigured' ? AUTH_MESSAGES.googleNotConfigured : AUTH_MESSAGES.googleFailed;
}

const POINTS = ['Giao việc, theo dõi việc trong các nhóm', 'Mỗi việc truy được về nguồn đã sinh ra nó', 'Lịch, tin tức của mọi nhóm ở một chỗ'];

/**
 * Trang Đăng nhập: một nút Đăng nhập bằng Google. Đăng nhập cách nào là do máy chủ quyết định (bản giả hay bản thật):
 * bản giả thì đăng nhập thử luôn, bản thật thì sang Google.
 * VITE_APP_ENV = "dev" và máy chủ đăng nhập thử thì hiện thêm ô chọn người dùng (gửi kèm khi bấm nút).
 * @returns  giao diện trang; đã đăng nhập thì chuyển vào ứng dụng
 */
export function LoginPage() {
  const session = useSession();
  const login = useLogin();
  const location = useLocation();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const googleErrorShown = useRef(false);
  /* JUST FOR DEMO: START · người dùng mẫu muốn đăng nhập thử; '' = mặc định của máy chủ */
  const demoUsers = useDemoUsers();
  const [demoUserId, setDemoUserId] = useState('');
  const demoUserList = SHOW_DEMO ? (demoUsers.data?.users ?? []) : [];
  /* JUST FOR DEMO: END */

  // Trang cần mở sau khi đăng nhập (AppLayout gửi kèm khi chuyển về đây)
  const from = (location.state as { from?: string } | null)?.from;

  // Máy chủ chuyển về kèm mã lỗi đăng nhập Google: báo một lần rồi xóa khỏi đường dẫn
  useEffect(() => {
    const error = searchParams.get(GOOGLE_LOGIN_ERROR_PARAM);
    if (!error || googleErrorShown.current) return;
    googleErrorShown.current = true;
    const knownError = (GOOGLE_LOGIN_ERRORS as readonly string[]).includes(error) ? (error as GoogleLoginError) : 'failed';
    toast(googleLoginErrorMessage(knownError), 'error');
    setSearchParams({}, { replace: true, state: location.state });
  }, [searchParams, setSearchParams, toast, location.state]);

  /** Bấm đăng nhập; không đăng nhập được (vd chưa bật đăng nhập Google, máy chủ lỗi) thì báo bằng toast đỏ. */
  const logIn = () =>
    login.mutate(
      {
        from,
        /* JUST FOR DEMO: START · tài khoản thử chỉ gửi khi có ô chọn; máy chủ chỉ dùng ở bản giả */
        ...(demoUserId ? { userId: demoUserId } : {}),
        /* JUST FOR DEMO: END */
      },
      { onError: (error) => toast(error.message, 'error') },
    );

  // Đang chuyển sang Google, hoặc đang đăng nhập thử
  const loggingIn = login.isPending || login.data?.kind === 'redirect';

  // Đang kiểm tra phiên: chưa vẽ gì, tránh nháy trang đăng nhập
  if (session.isPending) return null;

  // Đã đăng nhập: mở trang trong link nếu có (AppLayout gửi kèm), không thì trang chính
  if (session.data) return <Navigate to={from ?? HOME_PATH} replace />;

  return (
    <main className={styles.login}>
      <section className={styles.signin}>
        <span className={styles.logo}>
          <AppLogo height={56} />
        </span>
        <h1>Quản lý công việc</h1>
        <p className={styles.lead}>Đăng nhập để xem việc, lịch và tin của các nhóm bạn tham gia.</p>

        <button type="button" className={styles.googleButton} disabled={loggingIn} onClick={logIn}>
          <GoogleIcon />
          {loggingIn ? 'Đang đăng nhập…' : 'Đăng nhập bằng Google'}
        </button>

        <ul className={styles.points}>
          {POINTS.map((point) => (
            <li key={point}>
              <CheckIcon />
              {point}
            </li>
          ))}
        </ul>

        {/* JUST FOR DEMO: START · chọn người dùng mẫu gửi kèm nút Đăng nhập ở trên, chỉ hiện khi VITE_APP_ENV = "dev"
            và máy chủ đăng nhập thử. Bản thật thì người dùng theo tài khoản Google. */}
        {demoUserList.length > 0 && (
          <label className={styles.userPick}>
            <span>Bản thử nghiệm · chọn người dùng rồi bấm Đăng nhập ở trên</span>
            <select value={demoUserId} onChange={(event) => setDemoUserId(event.target.value)}>
              <option value="">Mặc định</option>
              {demoUserList.map((demoUser) => (
                <option key={demoUser.id} value={demoUser.id}>
                  {demoUser.name}
                  {demoUser.role === 'admin' ? ' · Admin' : ''}
                </option>
              ))}
            </select>
          </label>
        )}
        {/* JUST FOR DEMO: END */}
      </section>
    </main>
  );
}

/** Logo Google trên nút đăng nhập. */
function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z" />
      <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

/** Dấu tích trước mỗi ý trong danh sách lợi ích. */
function CheckIcon() {
  return (
    <span className={styles.check} aria-hidden="true">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="m6 12 4 4 8-8" />
      </svg>
    </span>
  );
}
