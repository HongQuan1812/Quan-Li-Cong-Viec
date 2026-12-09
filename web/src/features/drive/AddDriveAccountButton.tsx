/* Nút thêm tài khoản Google Drive (trang Tôi; form nguồn, tổ hợp ở 7b, 7c). Lưu ngay, không chờ hoàn tác (docs 09).
   Máy chủ quyết định cách kết nối (GET /drive/accounts trả connectMode): bản thật mở cửa sổ đăng nhập Google (popup);
   bản giả dev-google-drive mở hộp gõ email (như bản mẫu); chưa bật Google thì báo lỗi. */
import { useState, type FormEvent, type ReactNode } from 'react';
import { DRIVE_MESSAGES, type DriveAccount } from '@qlcv/shared';
import { useConnectDrive, useDriveAccounts } from '../../api/drive';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { Form } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { useAuth } from '../auth/useAuth';
import styles from './Drive.module.css';

/**
 * Nút thêm tài khoản kèm hộp gõ email của bản giả.
 * @param className    class của nút (theo chỗ đặt)
 * @param children     chữ / biểu tượng trên nút
 * @param onConnected  gọi khi kết nối xong (vd chọn tệp ngay bằng tài khoản đó)
 * @returns            <button> và hộp thoại
 */
export function AddDriveAccountButton({ className, children, onConnected }: { className?: string; children: ReactNode; onConnected?: (account: DriveAccount) => void }) {
  const toast = useToast();
  const accountsQuery = useDriveAccounts();
  const connectDrive = useConnectDrive();
  const [askingEmail, setAskingEmail] = useState(false);

  /**
   * Kết nối xong: báo, gọi onConnected.
   * @param account  tài khoản vừa kết nối
   */
  const finish = (account: DriveAccount) => {
    toast(DRIVE_MESSAGES.connected(account.email), 'success');
    onConnected?.(account);
  };

  /** Bấm nút: bản giả hỏi email; bản thật mở popup Google; chưa bật Google thì báo. */
  const start = async () => {
    const connectMode = accountsQuery.data?.connectMode;
    if (connectMode === 'demo') return setAskingEmail(true);
    if (connectMode === 'unavailable') return toast(DRIVE_MESSAGES.notConfigured, 'error');
    try {
      finish(await connectDrive.mutateAsync({}));
    } catch (connectError) {
      toast(connectError instanceof Error ? connectError.message : DRIVE_MESSAGES.connectError.failed, 'error');
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={() => void start()} disabled={connectDrive.isPending || !accountsQuery.data}>
        {connectDrive.isPending && !askingEmail ? 'Đang kết nối…' : children}
      </button>
      {/* JUST FOR DEMO: START · hộp gõ email thay cho cửa sổ đăng nhập Google, chỉ khi máy chủ dùng bản giả dev-google-drive */}
      <Modal open={askingEmail} onClose={() => setAskingEmail(false)} title="Thêm tài khoản Google Drive">
        {askingEmail && (
          <DemoEmailForm
            defaultEmail={accountsQuery.data?.accounts.length ? '' : undefined}
            onClose={() => setAskingEmail(false)}
            onConnected={(account) => {
              setAskingEmail(false);
              finish(account);
            }}
          />
        )}
      </Modal>
      {/* JUST FOR DEMO: END */}
    </>
  );
}

/* JUST FOR DEMO: START · form gõ email của bản giả; bản thật không có */
/**
 * Form gõ email tài khoản Google (giả lập cửa sổ đăng nhập Google). Lỗi của máy chủ (email sai dạng, đã kết nối) hiện dưới ô.
 * @param defaultEmail  email điền sẵn; undefined = email đăng nhập (chưa có tài khoản nào), '' = để trống
 * @param onClose       bấm Hủy
 * @param onConnected   kết nối xong
 * @returns             form
 */
function DemoEmailForm({ defaultEmail, onClose, onConnected }: { defaultEmail?: string; onClose: () => void; onConnected: (account: DriveAccount) => void }) {
  const { user } = useAuth();
  const connectDrive = useConnectDrive();
  const [email, setEmail] = useState(defaultEmail ?? user.email);
  const [error, setError] = useState<string | null>(null);

  /**
   * Bấm Kết nối: gửi email, lỗi hiện dưới ô.
   * @param event  sự kiện gửi form
   */
  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      onConnected(await connectDrive.mutateAsync({ email }));
    } catch (connectError) {
      setError(connectError instanceof Error ? connectError.message : DRIVE_MESSAGES.invalidEmail);
    }
  }

  return (
    <Form className={styles.form} onSubmit={submit}>
      <Field label="Email tài khoản Google" required hint="Giả lập. Bản thật mở cửa sổ đăng nhập của Google." error={error ?? undefined}>
        <input
          type="email"
          value={email}
          aria-invalid={!!error}
          autoFocus
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            setEmail(event.target.value);
            setError(null);
          }}
        />
      </Field>
      <div className={styles.actions}>
        <Button variant="ghost" onClick={onClose} disabled={connectDrive.isPending}>
          Hủy
        </Button>
        <Button variant="primary" type="submit" disabled={connectDrive.isPending}>
          {connectDrive.isPending ? 'Đang kết nối…' : 'Kết nối'}
        </Button>
      </div>
    </Form>
  );
}
/* JUST FOR DEMO: END */
