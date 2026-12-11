/* Hộp Tạo / Sửa tag (openWgForm của bản mẫu): một ô Tên tag; trùng tên tag khác trong cùng danh sách thì báo ngay dưới ô (máy chủ kiểm lại).
   Tên hộp: Sửa tag · Tạo tag cá nhân (chỉ mình thấy) · Tạo tag. Bấm Tạo / Lưu thì đóng hộp, nơi mở hộp hẹn gửi sau 10 giây. */
import { useState, type FormEvent } from 'react';
import { TAG_NAME_MAX, normalizeTagName, tagNameError, type Tag } from '@qlcv/shared';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { Modal } from '../../components/Modal';
import styles from '../tasks/TaskFormDialog.module.css';
import { Form } from '../../components/Form';

interface TagDialogProps {
  open: boolean;
  /** tag cá nhân (chữ gợi ý khác) */
  mine: boolean;
  /** tag đang đổi tên; tạo mới: null */
  tag: Tag | null;
  /** các tag đang có trong danh sách (kiểm trùng tên) */
  existing: readonly Tag[];
  onClose: () => void;
  /** bấm Tạo / Lưu, tên đã kiểm, đã chuẩn hóa */
  onSubmit: (name: string) => void;
}

/**
 * Hộp Tạo / Sửa tag.
 * @param props  xem TagDialogProps
 * @returns      hộp thoại
 */
export function TagDialog({ open, mine, tag, existing, onClose, onSubmit }: TagDialogProps) {
  const title = tag ? 'Sửa tag' : mine ? 'Tạo tag cá nhân' : 'Tạo tag';
  return (
    <Modal open={open} onClose={onClose} title={title}>
      {open && <TagForm key={tag?.id ?? 'new'} mine={mine} tag={tag} existing={existing} onClose={onClose} onSubmit={onSubmit} />}
    </Modal>
  );
}

/**
 * Form trong hộp: ô tên, Hủy · Tạo / Lưu.
 * @param props  xem TagDialogProps
 * @returns      form
 */
function TagForm({ mine, tag, existing, onClose, onSubmit }: Omit<TagDialogProps, 'open'>) {
  const [name, setName] = useState(tag?.name ?? '');
  const [error, setError] = useState<string>();
  const hint = tag ? 'Đổi tên thì mọi mục có tag này hiện tên mới.' : mine ? 'Tag riêng của bạn, chỉ mình bạn thấy.' : 'Khi thêm hoặc sửa, chọn tag này ở ô Tag.';

  /**
   * Bấm Tạo / Lưu: kiểm tên như máy chủ; không đổi gì thì chỉ đóng hộp.
   * @param event  sự kiện gửi form
   */
  function submit(event: FormEvent) {
    event.preventDefault();
    const found = tagNameError(name, existing, tag?.id ?? null);
    setError(found);
    if (found) return;
    const normalized = normalizeTagName(name);
    if (normalized !== tag?.name) onSubmit(normalized);
    onClose();
  }

  return (
    <Form className={styles.form} onSubmit={submit}>
      <Field label="Tên tag" required hint={hint} error={error}>
        <input
          autoComplete="off"
          maxLength={TAG_NAME_MAX}
          placeholder={mine ? 'VD: Việc gấp tuần này' : 'VD: Khảo thí'}
          value={name}
          aria-invalid={!!error}
          autoFocus
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            setName(event.target.value);
            setError(undefined);
          }}
        />
      </Field>
      <div className={styles.actions}>
        <Button variant="ghost" onClick={onClose}>
          Hủy
        </Button>
        <Button variant="primary" type="submit">
          {tag ? 'Lưu' : 'Tạo'}
        </Button>
      </div>
    </Form>
  );
}
