/* Hộp Tạo / Sửa nhóm công việc (openWgForm của bản mẫu): một ô Tên nhóm công việc; trùng tên nhóm khác trong cùng danh sách thì báo ngay dưới ô (máy chủ kiểm lại).
   Tên hộp: Sửa nhóm công việc · Tạo nhóm công việc của tôi (nhóm công việc riêng) · Tạo nhóm công việc. Bấm Tạo / Lưu thì đóng hộp, nơi mở hộp hẹn gửi sau 10 giây. */
import { useState, type FormEvent } from 'react';
import { WORK_GROUP_NAME_MAX, normalizeWorkGroupName, workGroupNameError, type WorkGroup } from '@qlcv/shared';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { Modal } from '../../components/Modal';
import styles from './TaskFormDialog.module.css';
import { Form } from '../../components/Form';

interface WorkGroupDialogProps {
  open: boolean;
  /** nhóm công việc của tôi (chữ gợi ý khác) */
  mine: boolean;
  /** nhóm công việc đang đổi tên; tạo mới: null */
  workGroup: WorkGroup | null;
  /** các nhóm công việc đang có trong danh sách (kiểm trùng tên) */
  existing: readonly WorkGroup[];
  onClose: () => void;
  /** bấm Tạo / Lưu, tên đã kiểm, đã chuẩn hóa */
  onSubmit: (name: string) => void;
}

/**
 * Hộp Tạo / Sửa nhóm công việc.
 * @param props  xem WorkGroupDialogProps
 * @returns      hộp thoại
 */
export function WorkGroupDialog({ open, mine, workGroup, existing, onClose, onSubmit }: WorkGroupDialogProps) {
  const title = workGroup ? 'Sửa nhóm công việc' : mine ? 'Tạo nhóm công việc của tôi' : 'Tạo nhóm công việc';
  return (
    <Modal open={open} onClose={onClose} title={title}>
      {open && <WorkGroupForm key={workGroup?.id ?? 'new'} mine={mine} workGroup={workGroup} existing={existing} onClose={onClose} onSubmit={onSubmit} />}
    </Modal>
  );
}

/**
 * Form trong hộp: ô tên, Hủy · Tạo / Lưu.
 * @param props  xem WorkGroupDialogProps
 * @returns      form
 */
function WorkGroupForm({ mine, workGroup, existing, onClose, onSubmit }: Omit<WorkGroupDialogProps, 'open'>) {
  const [name, setName] = useState(workGroup?.name ?? '');
  const [error, setError] = useState<string>();
  const hint = workGroup
    ? 'Đổi tên thì mọi việc của nhóm này hiện tên mới.'
    : mine
      ? 'Nhóm riêng của bạn, chỉ mình bạn thấy. Gắn cho việc ở trang việc, mục Thông tin chung.'
      : 'Khi thêm hoặc sửa việc, chọn nhóm này ở ô Nhóm công việc.';

  /**
   * Bấm Tạo / Lưu: kiểm tên như máy chủ; không đổi gì thì chỉ đóng hộp.
   * @param event  sự kiện gửi form
   */
  function submit(event: FormEvent) {
    event.preventDefault();
    const found = workGroupNameError(name, existing, workGroup?.id ?? null);
    setError(found);
    if (found) return;
    const normalized = normalizeWorkGroupName(name);
    if (normalized !== workGroup?.name) onSubmit(normalized);
    onClose();
  }

  return (
    <Form className={styles.form} onSubmit={submit}>
      <Field label="Tên nhóm công việc" required hint={hint} error={error}>
        <input
          autoComplete="off"
          maxLength={WORK_GROUP_NAME_MAX}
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
          {workGroup ? 'Lưu' : 'Tạo'}
        </Button>
      </div>
    </Form>
  );
}
