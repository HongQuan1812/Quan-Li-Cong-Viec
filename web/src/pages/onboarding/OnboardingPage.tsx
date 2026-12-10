/* Màn Bổ sung thông tin lần đầu đăng nhập (chép Cổng xử lí đơn; docs 10, mục Bổ sung thông tin): xác nhận họ tên,
   CCCD và SĐT không bắt buộc. Nằm ngoài khung ứng dụng; chưa lưu thì AppLayout không cho vào trang nào khác. */
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation } from 'react-router';
import { OnboardingRequestSchema, PROFILE_MESSAGES, type OnboardingRequest, type Session } from '@qlcv/shared';
import { useSession } from '../../api/auth';
import { useCompleteOnboarding } from '../../api/profile';
import { HOME_PATH, LOGIN_PATH } from '../../app/paths';
import { AppLogo } from '../../components/AppLogo';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { useToast } from '../../components/Toast';
import { useLogoutAction } from '../../features/auth/useLogoutAction';
import styles from './OnboardingPage.module.css';

/**
 * Chặn theo phiên: chưa đăng nhập thì về Đăng nhập; đã bổ sung thông tin rồi thì vào trang định mở (AppLayout gửi kèm).
 * @returns  form bổ sung thông tin, hoặc chuyển trang
 */
export function OnboardingPage() {
  const session = useSession();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  // Đang kiểm tra phiên: chưa vẽ gì
  if (session.isPending) return null;

  if (!session.data) return <Navigate to={LOGIN_PATH} replace />;
  if (session.data.profileCompleted) return <Navigate to={from ?? HOME_PATH} replace />;
  return <OnboardingForm session={session.data} />;
}

/**
 * Form bổ sung thông tin. Họ tên bắt buộc; CCCD và SĐT có nhập thì phải đúng định dạng, bỏ trống thì giữ giá trị đang có.
 * @param session  phiên đăng nhập hiện tại (lấy email và họ tên đang có: Admin đã nhập, tự tạo thì trống)
 * @returns        giao diện màn hình
 */
function OnboardingForm({ session }: { session: Session }) {
  const { user } = session;
  const toast = useToast();
  const logout = useLogoutAction();
  const completeOnboarding = useCompleteOnboarding();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<OnboardingRequest>({
    resolver: zodResolver(OnboardingRequestSchema),
    defaultValues: { name: user.name, cccd: '', phone: '' },
  });

  // Ô CCCD và SĐT chỉ nhận chữ số: bỏ ký tự khác ngay khi gõ hoặc dán
  const digitsOnly = (event: { target: { value: string } }) => {
    event.target.value = event.target.value.replace(/\D/g, '');
  };

  // Lưu ngay (chưa vào app thì chưa có gì để hoàn tác); thành công thì phiên đổi sang "đã bổ sung", trang tự chuyển vào ứng dụng
  const onSubmit = handleSubmit(async (onboardingInput) => {
    try {
      await completeOnboarding.mutateAsync(onboardingInput);
      toast(PROFILE_MESSAGES.onboardingSaved, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : PROFILE_MESSAGES[422], 'error');
    }
  });

  return (
    <div className={styles.screen}>
      <header className={styles.top}>
        <AppLogo height={36} />
      </header>

      <form className={styles.onb} onSubmit={onSubmit} noValidate>
        <ol className={styles.steps} aria-label="Các bước">
          <li className={styles.done}>Đăng nhập</li>
          <li className={styles.current} aria-current="step">
            Bổ sung thông tin
          </li>
          <li>Bắt đầu sử dụng</li>
        </ol>

        <section className={styles.card}>
          <h2>Bổ sung thông tin</h2>
          <p className={styles.muted}>Lần đầu đăng nhập, bạn cần xác nhận họ và tên. CCCD và số điện thoại có thể bổ sung sau ở trang Tôi.</p>

          <Field label="Email" required hint="Lấy từ tài khoản Google, không sửa được">
            <input value={user.email} readOnly aria-required="true" />
          </Field>

          <Field label="Họ và tên" required hint="Ghi đầy đủ, có dấu, đúng như trên CCCD" error={errors.name?.message}>
            <input autoComplete="name" aria-required="true" aria-invalid={!!errors.name} {...register('name')} />
          </Field>

          <div className={styles.grid2}>
            <Field label="Số CCCD" error={errors.cccd?.message}>
              <input
                inputMode="numeric"
                maxLength={12}
                autoComplete="off"
                placeholder="VD: 079206001234"
                aria-invalid={!!errors.cccd}
                {...register('cccd', { onChange: digitsOnly })}
              />
            </Field>
            <Field label="Số điện thoại" error={errors.phone?.message}>
              <input
                inputMode="tel"
                maxLength={11}
                autoComplete="tel"
                placeholder="VD: 0901234567"
                aria-invalid={!!errors.phone}
                {...register('phone', { onChange: digitsOnly })}
              />
            </Field>
          </div>

          <div className={styles.actions}>
            <Button variant="ghost" disabled={logout.isPending} onClick={logout.logOut}>
              Đăng xuất
            </Button>
            <Button variant="primary" type="submit" disabled={completeOnboarding.isPending}>
              {completeOnboarding.isPending ? 'Đang lưu…' : 'Lưu và tiếp tục'}
            </Button>
          </div>
        </section>
      </form>
    </div>
  );
}
