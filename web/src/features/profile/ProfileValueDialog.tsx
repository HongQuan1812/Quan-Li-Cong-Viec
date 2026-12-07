/* Hộp "Thêm giá trị" / "Sửa giá trị" của một trường ở trang Tôi (như openInfoValueForm của bản mẫu):
   giá trị (bắt buộc, kiểm theo kiểu), nhãn ngắn (vd Cá nhân, Công việc; không bắt buộc). Lưu ngay.
   Sửa giá trị CCCD: tải số đầy đủ trước để điền sẵn (hồ sơ chỉ có số đã che). */
import { useState, type FormEvent } from 'react';
import { PROFILE_MESSAGES, normalizeProfileValue, profileValueError, type ProfileField, type ProfileValue } from '@qlcv/shared';
import { useAddProfileValue, useMyCccds, useUpdateProfileValue } from '../../api/profile';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { ProfileValueInput } from './ProfileValueInput';
import styles from './ProfileDialog.module.css';

/**
 * Hộp thêm / sửa giá trị.
 * @param open     đang mở
 * @param field    trường của giá trị
 * @param value    giá trị đang sửa; null = thêm giá trị mới
 * @param onClose  gọi khi đóng
 * @returns        hộp thoại
 */
export function ProfileValueDialog({
  open,
  field,
  value,
  onClose,
}: {
  open: boolean;
  field: ProfileField | null;
  value: ProfileValue | null;
  onClose: () => void;
}) {
  // CCCD đang che: tải số đầy đủ rồi mới vẽ form
  const cccdsQuery = useMyCccds(open && !!value?.masked);
  const fullValue = value?.masked ? cccdsQuery.data?.[value.id] : value?.value;
  const loadError = loadErrorMessage(cccdsQuery);

  return (
    <Modal open={open} onClose={onClose} title={`${value ? 'Sửa' : 'Thêm'} giá trị · ${field?.label ?? ''}`}>
      {open && field && (fullValue !== undefined || !value) ? (
        <ValueForm key={value?.id ?? 'new'} field={field} value={value} initialValue={fullValue ?? ''} onClose={onClose} />
      ) : loadError ? (
        <>
          <LoadError message={`${loadError} Đóng hộp này rồi mở lại để tải lại.`} />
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
 * Form trong hộp thêm / sửa giá trị.
 * @param field         trường
 * @param value         giá trị đang sửa; null = thêm mới
 * @param initialValue  giá trị điền sẵn (CCCD: số đầy đủ)
 * @param onClose       gọi khi đóng hoặc lưu xong
 * @returns             form
 */
function ValueForm({ field, value, initialValue, onClose }: { field: ProfileField; value: ProfileValue | null; initialValue: string; onClose: () => void }) {
  const toast = useToast();
  const addValue = useAddProfileValue();
  const updateValue = useUpdateProfileValue();
  const [text, setText] = useState(initialValue);
  const [note, setNote] = useState(value?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const saving = addValue.isPending || updateValue.isPending;

  /**
   * Bấm Thêm / Lưu: kiểm theo kiểu, gửi; máy chủ báo lỗi thì hiện dưới ô giá trị.
   * @param event  sự kiện gửi form
   */
  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = profileValueError(field, normalizeProfileValue(field.kind, text));
    setError(found);
    if (found) return;
    try {
      const valueInput = { value: text, note };
      if (value) {
        await updateValue.mutateAsync({ valueId: value.id, valueInput });
        toast(PROFILE_MESSAGES.valueSaved, 'success');
      } else {
        await addValue.mutateAsync({ fieldId: field.id, valueInput });
        toast(PROFILE_MESSAGES.valueAdded, 'success');
      }
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : PROFILE_MESSAGES[422]);
    }
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Field label={field.label} required error={error ?? undefined}>
        <ProfileValueInput kind={field.kind} value={text} onChange={setText} invalid={!!error} autoFocus />
      </Field>
      <Field label="Nhãn" hint="Không bắt buộc. Phân biệt khi trường có nhiều giá trị.">
        <input autoComplete="off" placeholder="VD: Cá nhân, Công việc" value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      <div className={styles.actions}>
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          Hủy
        </Button>
        <Button variant="primary" type="submit" disabled={saving}>
          {saving ? 'Đang lưu…' : value ? 'Lưu' : 'Thêm'}
        </Button>
      </div>
    </form>
  );
}
