/* JUST FOR DEMO: START · form gõ email của bản giả dev-google-drive, dev-google-calendar (giả lập cửa sổ đăng nhập Google); bản thật không có */
import { useState, type FormEvent } from 'react';
import { GOOGLE_CONNECT_MESSAGES } from '@qlcv/shared';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { Form } from '../../components/Form';
import { useAuth } from '../auth/useAuth';
import styles from './GoogleDemoEmailForm.module.css';

/**
 * Form gõ email tài khoản Google. Lỗi của máy chủ (email sai dạng, đã kết nối) hiện dưới ô.
 * @param defaultEmail  email điền sẵn; undefined = email đăng nhập, '' = để trống
 * @param pending       đang gửi
 * @param connect       gửi email, kết nối; lỗi thì ném Error có câu báo
 * @param onClose       bấm Hủy
 * @returns             form
 */
export function GoogleDemoEmailForm({
  defaultEmail,
  pending,
  connect,
  onClose,
}: {
  defaultEmail?: string;
  pending: boolean;
  connect: (email: string) => Promise<void>;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const [email, setEmail] = useState(defaultEmail ?? user.email);
  const [error, setError] = useState<string | null>(null);

  /**
   * Bấm Kết nối: gửi email, lỗi hiện dưới ô.
   * @param event  sự kiện gửi form
   */
  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await connect(email);
    } catch (connectError) {
      setError(connectError instanceof Error ? connectError.message : GOOGLE_CONNECT_MESSAGES.invalidEmail);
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
        <Button variant="ghost" onClick={onClose} disabled={pending}>
          Hủy
        </Button>
        <Button variant="primary" type="submit" disabled={pending}>
          {pending ? 'Đang kết nối…' : 'Kết nối'}
        </Button>
      </div>
    </Form>
  );
}
/* JUST FOR DEMO: END */
