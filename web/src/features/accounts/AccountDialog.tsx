/* Hộp thoại "Tạo tài khoản mới" / "Sửa thông tin tài khoản" của trang Quản lí tài khoản (chép từ Cổng, theo docs 08):
   Họ và tên, Email, Số CCCD, Số điện thoại, Vai trò. Email không đổi được sau khi tạo; vai trò của chính mình bị khóa.
   Bấm Lưu thì hộp đóng ngay, việc lưu chờ 10 giây hoàn tác (trang Quản lí tài khoản hẹn giờ qua onSubmit). */
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  APP_ROLE_IDS,
  APP_ROLE_LABEL,
  CreateAccountRequestSchema,
  UpdateAccountRequestSchema,
  accountRoleLockReason,
  type Account,
  type CreateAccountRequest,
} from '@qlcv/shared';
import { useAccountCccds } from '../../api/accounts';
import { Button } from '../../components/Button';
import { Field, RequiredMark } from '../../components/Field';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { Modal } from '../../components/Modal';
import { useAuth } from '../auth/useAuth';
import styles from './AccountDialog.module.css';
import { Form } from '../../components/Form';

/** Ghi chú dưới ô Vai trò khi đổi được. */
const ROLE_HINT = 'Admin quản lí tài khoản. Việc trong nhóm do nhóm tự đặt vai trò.';

/* Sửa tài khoản: kiểm tra như máy chủ (UpdateAccountRequestSchema); ô email chỉ để xem nên nhận mọi chuỗi. */
const EDIT_FORM_SCHEMA = UpdateAccountRequestSchema.extend({ email: z.string() });

interface AccountDialogProps {
  open: boolean;
  /** Tài khoản cần sửa; null = tạo tài khoản mới */
  account: Account | null;
  /** Gọi khi đóng (bấm Đóng, Esc, nền mờ) */
  onClose: () => void;
  /** Gọi khi bấm Tạo tài khoản / Lưu thay đổi, với dữ liệu đã kiểm tra (đã chuẩn hóa); nơi mở hộp lo việc gửi */
  onSubmit: (accountInput: CreateAccountRequest) => void;
}

/**
 * Hộp thoại tạo / sửa tài khoản. Sửa tài khoản có CCCD thì tải số đầy đủ trước để điền sẵn (bảng chỉ có số đã che).
 * @param props  xem AccountDialogProps
 * @returns      hộp thoại
 */
export function AccountDialog({ open, account, onClose, onSubmit }: AccountDialogProps) {
  const hasCccd = account?.maskedCccd != null;
  const fullCccdQuery = useAccountCccds(open && hasCccd, account ? [account.id] : []);
  const fullCccdError = loadErrorMessage(fullCccdQuery);

  // Chờ số CCCD đầy đủ (nếu có CCCD) rồi mới vẽ form, để ô CCCD có sẵn giá trị đúng
  const cccdReady = !hasCccd || fullCccdQuery.isSuccess;

  return (
    <Modal open={open} onClose={onClose} title={account ? 'Sửa thông tin tài khoản' : 'Tạo tài khoản mới'}>
      {cccdReady ? (
        <AccountForm
          key={account?.id ?? 'new'}
          account={account}
          fullCccd={account ? (fullCccdQuery.data?.[account.id] ?? '') : ''}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      ) : fullCccdError ? (
        <>
          <LoadError message={`${fullCccdError} Đóng hộp này rồi mở lại để tải lại.`} />
          <div className={styles.actions}>
            <Button onClick={onClose}>Đóng</Button>
          </div>
        </>
      ) : (
        <p className={styles.muted}>Đang tải…</p>
      )}
    </Modal>
  );
}

/**
 * Form tạo / sửa tài khoản: Họ và tên · Email · Số CCCD, Số điện thoại · Vai trò.
 * @param account   tài khoản cần sửa; null = tạo mới
 * @param fullCccd  số CCCD đầy đủ hiện tại; "" nếu chưa có hoặc tạo mới
 * @param onClose   gọi khi bấm Đóng
 * @param onSubmit  gọi với dữ liệu đã kiểm tra khi bấm Tạo tài khoản / Lưu thay đổi
 * @returns         form
 */
function AccountForm({
  account,
  fullCccd,
  onClose,
  onSubmit,
}: {
  account: Account | null;
  fullCccd: string;
  onClose: () => void;
  onSubmit: (accountInput: CreateAccountRequest) => void;
}) {
  const { user } = useAuth();

  // Vai trò của chính mình bị khóa (tránh tự khóa mình khỏi trang này)
  const roleLockReason = account ? accountRoleLockReason(user.id, account.id) : null;

  // Tạo mới kiểm tra cả email; sửa thì email chỉ để xem
  const {
    register,
    handleSubmit,
    reset,
    setFocus,
    formState: { errors, isDirty },
  } = useForm<CreateAccountRequest>({
    resolver: zodResolver(account ? EDIT_FORM_SCHEMA : CreateAccountRequestSchema),
    defaultValues: {
      name: account?.name ?? '',
      email: account?.email ?? '',
      role: account?.role ?? 'user',
      cccd: fullCccd,
      phone: account?.phone ?? '',
    },
  });

  // Form hiện ra (có thể sau lúc chờ tải số CCCD) thì đưa con trỏ vào ô Họ và tên
  useEffect(() => setFocus('name'), [setFocus]);

  // Ô CCCD chỉ nhận chữ số: bỏ kí tự khác ngay khi gõ hoặc dán
  const digitsOnly = (event: { target: { value: string } }) => {
    event.target.value = event.target.value.replace(/\D/g, '');
  };

  /** Bỏ thay đổi: các ô về như lúc mở hộp (bỏ cả câu báo lỗi), con trỏ về ô Họ và tên. */
  const discardChanges = () => {
    reset();
    setFocus('name');
  };

  return (
    <Form className={styles.form} onSubmit={handleSubmit((accountInput) => onSubmit(accountInput))}>
      <Field label="Họ và tên" required hint="Ghi đầy đủ, có dấu, đúng như trên CCCD" error={errors.name?.message}>
        <input autoComplete="off" aria-required="true" aria-invalid={!!errors.name} {...register('name')} />
      </Field>

      <Field
        label="Email"
        required
        hint={account ? 'Lấy từ tài khoản Google, không sửa được' : 'Dùng để đăng nhập, không đổi được sau khi tạo'}
        error={errors.email?.message}
      >
        <input
          type="email"
          autoComplete="off"
          placeholder="VD: ten@gmail.com"
          readOnly={!!account}
          aria-required="true"
          aria-invalid={!!errors.email}
          {...register('email')}
        />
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
          <input inputMode="tel" autoComplete="off" placeholder="VD: 0901234567" aria-invalid={!!errors.phone} {...register('phone')} />
        </Field>
      </div>

      {/* Vai trò: chọn một; vai trò của chính mình bị khóa, lí do ghi dưới ô */}
      <fieldset className={styles.rolePick} disabled={roleLockReason !== null} title={roleLockReason ?? undefined}>
        <legend>
          Vai trò
          <RequiredMark />
        </legend>
        {APP_ROLE_IDS.map((roleId) => (
          <label key={roleId}>
            <input type="radio" value={roleId} {...register('role')} />
            <span>{APP_ROLE_LABEL[roleId]}</span>
          </label>
        ))}
        <p className={styles.roleHint}>{roleLockReason ?? ROLE_HINT}</p>
      </fieldset>

      {/* Góc dưới bên phải: chưa nhập / chưa sửa thì nút Đóng; đã nhập thì thay bằng Bỏ thay đổi · Tạo tài khoản / Lưu thay đổi */}
      <div className={styles.actions}>
        {isDirty ? (
          <>
            <Button variant="ghost" onClick={discardChanges}>
              Bỏ thay đổi
            </Button>
            <Button variant="primary" type="submit">
              {account ? 'Lưu thay đổi' : 'Tạo tài khoản'}
            </Button>
          </>
        ) : (
          <Button onClick={onClose}>Đóng</Button>
        )}
      </div>
    </Form>
  );
}
