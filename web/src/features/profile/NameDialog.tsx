/* Hộp "Sửa họ tên" ở trang Tôi (như Cổng: người dùng tự sửa họ tên của mình). Email lấy từ tài khoản Google, không sửa được. Lưu ngay. */
import { useState, type FormEvent } from 'react';
import { PROFILE_MESSAGES, VALIDATION_MESSAGES, isFullName } from '@qlcv/shared';
import { useUpdateMyName } from '../../api/profile';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import styles from './ProfileDialog.module.css';
import { Form } from '../../components/Form';

/**
 * Hộp sửa họ tên.
 * @param open         đang mở
 * @param currentName  họ tên hiện tại
 * @param onClose      gọi khi đóng
 * @returns            hộp thoại
 */
export function NameDialog({ open, currentName, onClose }: { open: boolean; currentName: string; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Sửa họ tên">
      {open && <NameForm currentName={currentName} onClose={onClose} />}
    </Modal>
  );
}

/**
 * Form sửa họ tên.
 * @param currentName  họ tên hiện tại
 * @param onClose      gọi khi đóng hoặc lưu xong
 * @returns            form
 */
function NameForm({ currentName, onClose }: { currentName: string; onClose: () => void }) {
  const toast = useToast();
  const updateName = useUpdateMyName();
  const [name, setName] = useState(currentName);
  const [error, setError] = useState<string | null>(null);

  /**
   * Bấm Lưu: kiểm tra (ít nhất 2 chữ), gửi.
   * @param event  sự kiện gửi form
   */
  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = isFullName(name) ? null : VALIDATION_MESSAGES.fullName;
    setError(found);
    if (found) return;
    try {
      await updateName.mutateAsync({ name });
      toast(PROFILE_MESSAGES.nameSaved, 'success');
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : PROFILE_MESSAGES[422]);
    }
  }

  return (
    <Form className={styles.form} onSubmit={submit}>
      <Field label="Họ và tên" required hint="Ghi đầy đủ, có dấu, đúng như trên CCCD" error={error ?? undefined}>
        <input autoComplete="name" value={name} aria-invalid={!!error} autoFocus onChange={(event) => setName(event.target.value)} />
      </Field>
      <div className={styles.actions}>
        <Button variant="ghost" onClick={onClose} disabled={updateName.isPending}>
          Hủy
        </Button>
        <Button variant="primary" type="submit" disabled={updateName.isPending}>
          {updateName.isPending ? 'Đang lưu…' : 'Lưu'}
        </Button>
      </div>
    </Form>
  );
}
