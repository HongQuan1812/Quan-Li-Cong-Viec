/* Hộp "Thêm trường" / "Sửa trường" của trang Tôi (như openInfoFieldForm của bản mẫu):
   Tên trường (bắt buộc, không trùng trường đã có), Kiểu (trường đã có giá trị thì không đổi kiểu), Giá trị đầu tiên (chỉ khi thêm, không bắt buộc).
   Lưu ngay (docs 09: sửa hồ sơ Tôi không chờ 10 giây). */
import { useState, type FormEvent } from 'react';
import {
  AVAILABLE_PROFILE_FIELD_KINDS,
  PROFILE_FIELD_KIND_LABEL,
  PROFILE_FIELD_MESSAGES,
  PROFILE_MESSAGES,
  isSameProfileFieldName,
  normalizeProfileValue,
  profileValueError,
  type ProfileField,
  type ProfileFieldKind,
} from '@qlcv/shared';
import { useCreateProfileField, useUpdateProfileField } from '../../api/profile';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { ProfileValueInput } from './ProfileValueInput';
import styles from './ProfileDialog.module.css';

/** Lỗi theo ô của hộp. */
interface FieldFormErrors {
  label?: string;
  firstValue?: string;
}

/**
 * Hộp thêm / sửa trường.
 * @param open       đang mở
 * @param field      trường đang sửa; null = thêm trường mới
 * @param allFields  mọi trường của hồ sơ (để báo tên trùng)
 * @param onClose    gọi khi đóng
 * @returns          hộp thoại
 */
export function ProfileFieldDialog({
  open,
  field,
  allFields,
  onClose,
}: {
  open: boolean;
  field: ProfileField | null;
  allFields: readonly ProfileField[];
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={field ? 'Sửa trường' : 'Thêm trường'}>
      {open && <FieldForm key={field?.id ?? 'new'} field={field} allFields={allFields} onClose={onClose} />}
    </Modal>
  );
}

/**
 * Form trong hộp thêm / sửa trường.
 * @param field      trường đang sửa; null = thêm mới
 * @param allFields  mọi trường của hồ sơ
 * @param onClose    gọi khi đóng hoặc lưu xong
 * @returns          form
 */
function FieldForm({ field, allFields, onClose }: { field: ProfileField | null; allFields: readonly ProfileField[]; onClose: () => void }) {
  const toast = useToast();
  const createField = useCreateProfileField();
  const updateField = useUpdateProfileField();
  const [label, setLabel] = useState(field?.label ?? '');
  const [kind, setKind] = useState<ProfileFieldKind>(field?.kind ?? 'text');
  const [firstValue, setFirstValue] = useState('');
  const [errors, setErrors] = useState<FieldFormErrors>({});
  const kindLocked = (field?.values.length ?? 0) > 0;
  const saving = createField.isPending || updateField.isPending;

  /**
   * Kiểm tra các ô như máy chủ.
   * @returns  lỗi theo ô; rỗng là đúng hết
   */
  function validate(): FieldFormErrors {
    const found: FieldFormErrors = {};
    const trimmedLabel = label.trim();
    if (!trimmedLabel) found.label = PROFILE_FIELD_MESSAGES.emptyLabel;
    else if (allFields.some((other) => other.id !== field?.id && isSameProfileFieldName(other.label, trimmedLabel))) {
      found.label = PROFILE_FIELD_MESSAGES.duplicateLabel;
    }
    const normalized = normalizeProfileValue(kind, firstValue);
    if (!field && normalized) found.firstValue = profileValueError({ kind, fixedKey: null }, normalized) ?? undefined;
    return found;
  }

  /**
   * Bấm Thêm trường / Lưu: kiểm tra, gửi; máy chủ báo lỗi của ô thì hiện dưới ô đó, lỗi khác hiện toast.
   * @param event  sự kiện gửi form
   */
  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (found.label || found.firstValue) return;
    try {
      if (field) {
        await updateField.mutateAsync({ fieldId: field.id, fieldInput: { label: label.trim(), kind } });
        toast(PROFILE_MESSAGES.fieldSaved, 'success');
      } else {
        await createField.mutateAsync({ label: label.trim(), kind, firstValue });
        toast(PROFILE_MESSAGES.fieldAdded(label.trim()), 'success');
      }
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : PROFILE_MESSAGES[422];
      if (message === PROFILE_FIELD_MESSAGES.duplicateLabel) setErrors({ label: message });
      else toast(message, 'error');
    }
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div className={styles.grid2}>
        <Field label="Tên trường" required error={errors.label}>
          <input
            autoComplete="off"
            placeholder="VD: Số tài khoản, MSSV"
            value={label}
            aria-invalid={!!errors.label}
            autoFocus
            onChange={(event) => setLabel(event.target.value)}
          />
        </Field>
        <Field label="Kiểu" hint={kindLocked ? PROFILE_FIELD_MESSAGES.kindLocked : undefined}>
          <select
            value={kind}
            disabled={kindLocked}
            onChange={(event) => {
              setKind(event.target.value as ProfileFieldKind);
              setFirstValue('');
              setErrors((current) => ({ ...current, firstValue: undefined }));
            }}
          >
            {AVAILABLE_PROFILE_FIELD_KINDS.map((kindOption) => (
              <option key={kindOption} value={kindOption}>
                {PROFILE_FIELD_KIND_LABEL[kindOption]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {/* Thêm trường: giá trị đầu tiên, ô nhập theo kiểu đang chọn */}
      {!field && (
        <Field label="Giá trị đầu tiên" hint="Không bắt buộc." error={errors.firstValue}>
          <ProfileValueInput kind={kind} value={firstValue} onChange={setFirstValue} invalid={!!errors.firstValue} />
        </Field>
      )}

      <div className={styles.actions}>
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          Hủy
        </Button>
        <Button variant="primary" type="submit" disabled={saving}>
          {saving ? 'Đang lưu…' : field ? 'Lưu' : 'Thêm trường'}
        </Button>
      </div>
    </form>
  );
}
