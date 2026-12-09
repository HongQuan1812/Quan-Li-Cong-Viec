/* Hộp "Thêm trường" / "Sửa trường" của trang Tôi (như openInfoFieldForm của bản mẫu):
   Tên trường (bắt buộc, không trùng trường đã có), Kiểu (trường đã có giá trị thì không đổi kiểu), Giá trị đầu tiên (chỉ khi thêm, không bắt buộc; Tệp: chọn tệp).
   Mở từ hộp điền thông tin cho nhóm (+ Tạo trường mới): kiểu theo trường của nhóm, tên điền sẵn, giá trị bắt buộc và nhập như câu hỏi của nhóm;
   lưu xong báo hồ sơ mới để hộp điền chọn sẵn giá trị vừa thêm.
   Lưu ngay (docs 09: sửa hồ sơ Tôi không chờ 10 giây). */
import { useState, type FormEvent } from 'react';
import {
  PROFILE_FIELD_KINDS,
  PROFILE_FIELD_KIND_LABEL,
  PROFILE_FIELD_MESSAGES,
  PROFILE_MESSAGES,
  infoAnswerError,
  infoFileError,
  isChoiceInfoKind,
  isSameProfileFieldName,
  normalizeInfoAnswer,
  normalizeProfileValue,
  profileKindOfInfoField,
  profileValueError,
  type MyProfile,
  type ProfileField,
  type ProfileFieldKind,
  type TeamInfoField,
} from '@qlcv/shared';
import { useCreateProfileField, useUpdateProfileField } from '../../api/profile';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { GroupSelect } from '../../components/GroupSelect';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { InfoAnswerInput } from '../teams/InfoAnswerInput';
import { newInfoFileOf, type InfoFileChoice } from './infoFileChoice';
import { ProfileValueInput } from './ProfileValueInput';
import styles from './ProfileDialog.module.css';
import { Form } from '../../components/Form';

/** Lỗi theo ô của hộp. */
interface FieldFormErrors {
  label?: string;
  firstValue?: string;
}

/** Thuộc tính của hộp thêm / sửa trường. */
interface ProfileFieldDialogProps {
  open: boolean;
  /** trường đang sửa; null = thêm trường mới */
  field: ProfileField | null;
  /** mọi trường của hồ sơ (để báo tên trùng) */
  allFields: readonly ProfileField[];
  /** thêm từ hộp điền thông tin cho nhóm: trường của nhóm đang điền */
  teamField?: TeamInfoField | null;
  /** lưu xong: hồ sơ mới (hộp điền thông tin chọn sẵn giá trị vừa thêm) */
  onSaved?: (profile: MyProfile) => void;
  onClose: () => void;
}

/**
 * Hộp thêm / sửa trường.
 * @param props  xem ProfileFieldDialogProps
 * @returns      hộp thoại
 */
export function ProfileFieldDialog({ open, field, allFields, teamField = null, onSaved, onClose }: ProfileFieldDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={field ? 'Sửa trường' : teamField ? 'Thêm trường vào trang Tôi' : 'Thêm trường'}>
      {open && <FieldForm key={field?.id ?? 'new'} field={field} allFields={allFields} teamField={teamField} onSaved={onSaved} onClose={onClose} />}
    </Modal>
  );
}

/**
 * Form trong hộp thêm / sửa trường.
 * @param props  xem ProfileFieldDialogProps (trừ open)
 * @returns      form
 */
function FieldForm({ field, allFields, teamField, onSaved, onClose }: Omit<ProfileFieldDialogProps, 'open'>) {
  const toast = useToast();
  const createField = useCreateProfileField();
  const updateField = useUpdateProfileField();
  // Thêm từ hộp điền cho nhóm: kiểu cố định theo trường của nhóm, tên điền sẵn
  const fixedKind = teamField ? profileKindOfInfoField(teamField.kind) : null;
  const [label, setLabel] = useState(field?.label ?? teamField?.label ?? '');
  const [kind, setKind] = useState<ProfileFieldKind>(fixedKind ?? field?.kind ?? 'text');
  const [firstValue, setFirstValue] = useState('');
  const [firstFile, setFirstFile] = useState<InfoFileChoice | null>(null);
  const isFile = kind === 'file';
  const [errors, setErrors] = useState<FieldFormErrors>({});
  const kindLocked = (field?.values.length ?? 0) > 0;
  const kindHint = kindLocked ? PROFILE_FIELD_MESSAGES.kindLocked : fixedKind ? 'Theo kiểu trường của nhóm.' : undefined;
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
    // Giá trị đầu tiên: thêm từ hộp điền cho nhóm thì bắt buộc, kiểm như câu hỏi của nhóm; không thì có mới kiểm. Tệp: đã kiểm lúc chọn, nhóm thì theo trường
    if (field) return found;
    if (isFile) {
      if (teamField) found.firstValue = (firstFile ? infoFileError({ accept: teamField.accept, maxMB: teamField.maxMB }, firstFile) : PROFILE_FIELD_MESSAGES.fileRequired) ?? undefined;
      return found;
    }
    if (teamField) found.firstValue = infoAnswerError(teamField, normalizeInfoAnswer(teamField, firstValue)) ?? undefined;
    else if (normalizeProfileValue(kind, firstValue)) found.firstValue = profileValueError({ kind, fixedKey: null }, normalizeProfileValue(kind, firstValue)) ?? undefined;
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
      let profile: MyProfile;
      if (field) {
        profile = await updateField.mutateAsync({ fieldId: field.id, fieldInput: { label: label.trim(), kind } });
        toast(PROFILE_MESSAGES.fieldSaved, 'success');
      } else {
        profile = await createField.mutateAsync(
          isFile
            ? { fieldInput: { label: label.trim(), kind }, file: newInfoFileOf(firstFile) }
            : { fieldInput: { label: label.trim(), kind, firstValue: teamField ? normalizeInfoAnswer(teamField, firstValue) : firstValue } },
        );
        toast(PROFILE_MESSAGES.fieldAdded(label.trim()), 'success');
      }
      onClose();
      onSaved?.(profile);
    } catch (error) {
      const message = error instanceof Error ? error.message : PROFILE_MESSAGES[422];
      if (message === PROFILE_FIELD_MESSAGES.duplicateLabel) setErrors({ label: message });
      else toast(message, 'error');
    }
  }

  // Ô kiểu Tệp: chọn tệp thì bỏ lỗi
  const fileInput = {
    file: firstFile,
    onFileChange: (nextFile: InfoFileChoice | null) => {
      setFirstFile(nextFile);
      setErrors((current) => ({ ...current, firstValue: undefined }));
    },
    onFileError: (message: string | null) => setErrors((current) => ({ ...current, firstValue: message ?? undefined })),
  };

  return (
    <Form className={styles.form} onSubmit={submit}>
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
        <Field label="Kiểu" hint={kindHint}>
          <GroupSelect
            label="Kiểu"
            value={kind}
            disabled={kindLocked || !!fixedKind}
            onChange={(nextKind) => {
              setKind(nextKind as ProfileFieldKind);
              setFirstValue('');
              setFirstFile(null);
              setErrors((current) => ({ ...current, firstValue: undefined }));
            }}
            groups={[{ key: 'kinds', label: '', options: PROFILE_FIELD_KINDS.map((kindOption) => ({ value: kindOption, text: PROFILE_FIELD_KIND_LABEL[kindOption] })) }]}
          />
        </Field>
      </div>

      {/* Thêm trường: giá trị đầu tiên, ô nhập theo kiểu đang chọn; thêm từ hộp điền cho nhóm thì nhập như câu hỏi của nhóm, bắt buộc */}
      {!field && !teamField && (
        <Field label="Giá trị đầu tiên" hint="Không bắt buộc." error={errors.firstValue} tag={isFile ? 'div' : 'label'}>
          <ProfileValueInput kind={kind} value={firstValue} onChange={setFirstValue} invalid={!!errors.firstValue} fileInput={fileInput} />
        </Field>
      )}
      {!field && teamField && (
        <Field label="Giá trị" required error={errors.firstValue} tag={isFile || isChoiceInfoKind(teamField.kind) ? 'div' : 'label'}>
          <InfoAnswerInput field={teamField} name="profile-first-value" value={firstValue} onChange={setFirstValue} invalid={!!errors.firstValue} fileInput={fileInput} />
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
    </Form>
  );
}
