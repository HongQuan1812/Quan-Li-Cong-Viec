/* Hộp "Thêm giá trị" / "Sửa giá trị" của một trường ở trang Tôi (như openInfoValueForm của bản mẫu):
   giá trị (bắt buộc, kiểm theo kiểu), nhãn ngắn (vd Cá nhân, Công việc; không bắt buộc); sửa giá trị nhóm đang dùng thì ghi các nhóm đó. Lưu ngay.
   Sửa giá trị CCCD: tải số đầy đủ trước để điền sẵn (hồ sơ chỉ có số đã che). Trường Tệp: chọn tệp (chỉ ở trình duyệt, bấm lưu mới gửi cùng giá trị), sửa thì thay tệp.
   Mở từ hộp điền thông tin cho nhóm (+ Thêm giá trị mới): nhập như câu hỏi của nhóm (câu chọn hiện các lựa chọn), lưu xong báo hồ sơ mới. */
import { useState, type FormEvent } from 'react';
import {
  PROFILE_FIELD_MESSAGES,
  PROFILE_MESSAGES,
  infoAnswerError,
  infoFileError,
  isChoiceInfoKind,
  normalizeInfoAnswer,
  normalizeProfileValue,
  profileValueError,
  type MyProfile,
  type ProfileField,
  type ProfileValue,
  type TeamInfoField,
} from '@qlcv/shared';
import { useAddProfileValue, useMyCccds, useUpdateProfileValue } from '../../api/profile';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { InfoAnswerInput } from '../teams/InfoAnswerInput';
import { newInfoFileOf, type InfoFileChoice } from './infoFileChoice';
import { ProfileValueInput } from './ProfileValueInput';
import styles from './ProfileDialog.module.css';
import { Form } from '../../components/Form';

/** Thuộc tính của hộp thêm / sửa giá trị. */
interface ProfileValueDialogProps {
  open: boolean;
  /** trường của giá trị */
  field: ProfileField | null;
  /** giá trị đang sửa; null = thêm giá trị mới */
  value: ProfileValue | null;
  /** thêm từ hộp điền thông tin cho nhóm: trường của nhóm đang điền */
  teamField?: TeamInfoField | null;
  /** lưu xong: hồ sơ mới (hộp điền thông tin chọn sẵn giá trị vừa thêm) */
  onSaved?: (profile: MyProfile) => void;
  onClose: () => void;
}

/**
 * Hộp thêm / sửa giá trị.
 * @param props  xem ProfileValueDialogProps
 * @returns      hộp thoại
 */
export function ProfileValueDialog({ open, field, value, teamField = null, onSaved, onClose }: ProfileValueDialogProps) {
  // CCCD đang che: tải số đầy đủ rồi mới vẽ form
  const cccdsQuery = useMyCccds(open && !!value?.masked);
  const fullValue = value?.masked ? cccdsQuery.data?.[value.id] : value?.value;
  const loadError = loadErrorMessage(cccdsQuery);

  return (
    <Modal open={open} onClose={onClose} title={`${value ? 'Sửa' : 'Thêm'} giá trị · ${field?.label ?? ''}`}>
      {open && field && (fullValue !== undefined || !value) ? (
        <ValueForm key={value?.id ?? 'new'} field={field} value={value} initialValue={fullValue ?? ''} teamField={teamField} onSaved={onSaved} onClose={onClose} />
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
 * @param props         xem ProfileValueDialogProps (field có giá trị)
 * @param initialValue  giá trị điền sẵn (CCCD: số đầy đủ)
 * @returns             form
 */
function ValueForm({
  field,
  value,
  initialValue,
  teamField,
  onSaved,
  onClose,
}: Omit<ProfileValueDialogProps, 'open' | 'field'> & { field: ProfileField; initialValue: string }) {
  const toast = useToast();
  const addValue = useAddProfileValue();
  const updateValue = useUpdateProfileValue();
  const [text, setText] = useState(initialValue);
  const [file, setFile] = useState<InfoFileChoice | null>(value?.file ?? null);
  const isFile = field.kind === 'file';
  const [note, setNote] = useState(value?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const saving = addValue.isPending || updateValue.isPending;

  /**
   * Bấm Thêm / Lưu: kiểm theo kiểu, gửi; máy chủ báo lỗi thì hiện dưới ô giá trị.
   * @param event  sự kiện gửi form
   */
  async function submit(event: FormEvent) {
    event.preventDefault();
    // Thêm từ hộp điền cho nhóm: kiểm như câu hỏi của nhóm trước (câu chọn: phải trùng lựa chọn; tệp: định dạng, dung lượng của trường), rồi theo kiểu của trường
    const valueText = teamField ? normalizeInfoAnswer(teamField, text) : text;
    const found = isFile
      ? file
        ? teamField && infoFileError({ accept: teamField.accept, maxMB: teamField.maxMB }, file)
        : PROFILE_FIELD_MESSAGES.fileRequired
      : (teamField && infoAnswerError(teamField, valueText)) || profileValueError(field, normalizeProfileValue(field.kind, valueText));
    setError(found || null);
    if (found) return;
    try {
      // Trường Tệp: gửi tệp vừa chọn cùng lúc lưu; giữ tệp cũ thì không gửi tệp
      const valueInput = { value: isFile ? '' : valueText, note };
      const newFile = newInfoFileOf(file);
      let profile: MyProfile;
      if (value) {
        profile = await updateValue.mutateAsync({ valueId: value.id, valueInput, file: newFile });
        toast(PROFILE_MESSAGES.valueSaved, 'success');
      } else {
        profile = await addValue.mutateAsync({ fieldId: field.id, valueInput, file: newFile });
        toast(PROFILE_MESSAGES.valueAdded, 'success');
      }
      onClose();
      onSaved?.(profile);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : PROFILE_MESSAGES[422]);
    }
  }

  // Ô kiểu Tệp: chọn tệp thì bỏ lỗi
  const fileInput = {
    file,
    onFileChange: (nextFile: InfoFileChoice | null) => {
      setFile(nextFile);
      setError(null);
    },
    onFileError: setError,
  };

  return (
    <Form className={styles.form} onSubmit={submit}>
      <Field label={field.label} required error={error ?? undefined} tag={isFile || (teamField && isChoiceInfoKind(teamField.kind)) ? 'div' : 'label'}>
        {teamField ? (
          <InfoAnswerInput field={teamField} name="profile-value" value={text} onChange={setText} invalid={!!error} autoFocus fileInput={fileInput} />
        ) : (
          <ProfileValueInput kind={field.kind} value={text} onChange={setText} invalid={!!error} autoFocus fileInput={fileInput} />
        )}
      </Field>
      <Field label="Nhãn" hint="Không bắt buộc. Phân biệt khi trường có nhiều giá trị.">
        <input autoComplete="off" placeholder="VD: Cá nhân, Công việc" value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      {value && value.usedBy.length > 0 && <TeamUsesNote uses={value.usedBy} />}
      <div className={styles.actions}>
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          Hủy
        </Button>
        <Button variant="primary" type="submit" disabled={saving}>
          {saving ? 'Đang lưu…' : value ? 'Lưu' : 'Thêm'}
        </Button>
      </div>
    </Form>
  );
}

/**
 * Dòng "Nhóm đang dùng: …" khi sửa giá trị nhóm đang dùng (sửa thì nhóm thấy giá trị mới).
 * @param uses  các nhóm đang dùng
 * @returns     đoạn ghi chú
 */
function TeamUsesNote({ uses }: { uses: ProfileValue['usedBy'] }) {
  const teamNames = [...new Set(uses.map((use) => use.teamName))];
  return (
    <p className={styles.note}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </svg>
      Nhóm đang dùng:{' '}
      {teamNames.map((teamName, index) => (
        <span key={teamName}>
          {index > 0 && ', '}
          <b>{teamName}</b>
        </span>
      ))}
      .
    </p>
  );
}
