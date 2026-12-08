/* Hộp "Thêm trường" / "Sửa trường" của thẻ Thiết lập (theo openTeamFieldForm của bản mẫu, như soạn một câu hỏi):
   Tên trường, Kiểu (Nhập giá trị / Chọn từ danh sách của nhóm), Mô tả ngắn, Chữ gợi ý (kiểu gõ chữ), Các lựa chọn (Chọn một / Chọn nhiều), Bắt buộc trả lời.
   Kiểu Tệp chưa chọn được (bước Nguồn). Trường đã có người điền thì không đổi kiểu được.
   Lưu ngay (như bản mẫu), xong thì dòng chớp sáng; còn thành viên thiếu thông tin bắt buộc thì báo số người. */
import { useState, type FormEvent } from 'react';
import {
  AVAILABLE_TEAM_INFO_FIELD_KINDS,
  INFO_FIELD_RULE_MESSAGES,
  PLACEHOLDER_INFO_FIELD_KINDS,
  TEAM_INFO_FIELD_KIND_LABEL,
  TEAM_SETTINGS_MESSAGES,
  TeamInfoFieldRequestSchema,
  isChoiceInfoKind,
  type TeamInfoField,
  type TeamInfoFieldKind,
} from '@qlcv/shared';
import { useCreateInfoField, useUpdateInfoField } from '../../api/teamSettings';
import { Button } from '../../components/Button';
import { Field, RequiredMark } from '../../components/Field';
import { GroupSelect } from '../../components/GroupSelect';
import { Modal } from '../../components/Modal';
import { OptionsEditor } from '../../components/OptionsEditor';
import { Switch } from '../../components/Switch';
import { useToast } from '../../components/Toast';
import { flash } from '../../lib/flash';
import { infoFieldUndoKey } from './useSettingsActions';
import styles from './TeamDialog.module.css';
import { Form } from '../../components/Form';

/** Lỗi theo ô của hộp. */
type FieldFormErrors = Partial<Record<'label' | 'kind' | 'options', string>>;

/** Hai nhóm kiểu trong ô Kiểu. */
const KIND_GROUPS: readonly [string, readonly TeamInfoFieldKind[]][] = [
  ['Nhập giá trị', AVAILABLE_TEAM_INFO_FIELD_KINDS.filter((kind) => !isChoiceInfoKind(kind))],
  ['Chọn từ danh sách của nhóm', AVAILABLE_TEAM_INFO_FIELD_KINDS.filter(isChoiceInfoKind)],
];

interface InfoFieldDialogProps {
  open: boolean;
  teamId: string;
  /** trường đang sửa; null = thêm mới */
  field: TeamInfoField | null;
  onClose: () => void;
}

/**
 * Hộp thêm / sửa trường thông tin của nhóm.
 * @param props  xem InfoFieldDialogProps
 * @returns      hộp thoại
 */
export function InfoFieldDialog({ open, teamId, field, onClose }: InfoFieldDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={field ? 'Sửa trường' : 'Thêm trường'}>
      {open && <InfoFieldForm key={field?.id ?? 'new'} teamId={teamId} field={field} onClose={onClose} />}
    </Modal>
  );
}

/**
 * Form trong hộp thêm / sửa trường.
 * @param props  xem InfoFieldDialogProps
 * @returns      form
 */
function InfoFieldForm({ teamId, field, onClose }: Omit<InfoFieldDialogProps, 'open'>) {
  const toast = useToast();
  const createField = useCreateInfoField();
  const updateField = useUpdateInfoField();
  const [label, setLabel] = useState(field?.label ?? '');
  const [kind, setKind] = useState<TeamInfoFieldKind>(field?.kind ?? 'text');
  const [help, setHelp] = useState(field?.help ?? '');
  const [placeholder, setPlaceholder] = useState(field?.placeholder ?? '');
  const [options, setOptions] = useState<string[]>(field?.options.length ? field.options : ['', '']);
  const [required, setRequired] = useState(field?.required ?? true);
  const [errors, setErrors] = useState<FieldFormErrors>({});
  const saving = createField.isPending || updateField.isPending;
  // Đã có người điền: không đổi kiểu được
  const answerCount = field?.answerCount ?? 0;

  /**
   * Bấm Thêm trường / Lưu: kiểm như máy chủ, gửi, xong thì báo, dòng chớp sáng.
   * @param event  sự kiện gửi form
   */
  async function submit(event: FormEvent) {
    event.preventDefault();
    const fieldInput = { label, kind, required, help, placeholder, options };

    // Kiểm bằng schema của shared: mỗi ô lấy câu lỗi đầu tiên
    const parsed = TeamInfoFieldRequestSchema.safeParse(fieldInput);
    if (!parsed.success) {
      const found: FieldFormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FieldFormErrors;
        found[key] ??= issue.message;
      }
      setErrors(found);
      return;
    }

    try {
      const saved = field
        ? await updateField.mutateAsync({ teamId, fieldId: field.id, fieldInput })
        : await createField.mutateAsync({ teamId, fieldInput });
      const doneMessage = field ? TEAM_SETTINGS_MESSAGES.fieldSaved : TEAM_SETTINGS_MESSAGES.fieldAdded;
      toast(saved.missingMemberCount ? `${doneMessage} ${TEAM_SETTINGS_MESSAGES.membersMissing(saved.missingMemberCount)}` : doneMessage, 'success');
      flash([infoFieldUndoKey(teamId, saved.field.id)]);
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : TEAM_SETTINGS_MESSAGES[422], 'error');
    }
  }

  return (
    <Form className={styles.form} onSubmit={submit}>
      <div className={styles.fieldTop}>
        <Field label="Tên trường" required error={errors.label}>
          <input
            autoComplete="off"
            placeholder="VD: Số điện thoại, MSSV"
            value={label}
            aria-invalid={!!errors.label}
            autoFocus
            onChange={(event) => setLabel(event.target.value)}
          />
        </Field>
        <Field label="Kiểu" error={errors.kind} hint={answerCount ? INFO_FIELD_RULE_MESSAGES.kindLocked(answerCount) : undefined}>
          <GroupSelect
            label="Kiểu"
            value={kind}
            disabled={answerCount > 0}
            invalid={!!errors.kind}
            onChange={(nextKind) => {
              setKind(nextKind as TeamInfoFieldKind);
              setErrors((current) => ({ ...current, kind: undefined, options: undefined }));
            }}
            groups={KIND_GROUPS.map(([groupLabel, kinds]) => ({
              key: groupLabel,
              label: groupLabel,
              options: kinds.map((kindOption) => ({ value: kindOption, text: TEAM_INFO_FIELD_KIND_LABEL[kindOption] })),
            }))}
          />
        </Field>
      </div>

      <Field label="Mô tả ngắn">
        <input autoComplete="off" placeholder="Làm rõ trường này" value={help} onChange={(event) => setHelp(event.target.value)} />
      </Field>

      {/* Cài đặt riêng theo kiểu: chữ gợi ý (kiểu gõ chữ), các lựa chọn (Chọn một / Chọn nhiều) */}
      {PLACEHOLDER_INFO_FIELD_KINDS.includes(kind) && (
        <Field label="Chữ gợi ý trong ô trả lời">
          <input autoComplete="off" placeholder="VD: 0901 234 567" value={placeholder} onChange={(event) => setPlaceholder(event.target.value)} />
        </Field>
      )}
      {isChoiceInfoKind(kind) && (
        <OptionsEditor
          heading={
            <>
              Các lựa chọn
              <RequiredMark />
            </>
          }
          mark={kind === 'multi' ? 'check' : 'radio'}
          options={options}
          error={errors.options}
          onChange={(nextOptions) => {
            setOptions(nextOptions);
            setErrors((current) => ({ ...current, options: undefined }));
          }}
        />
      )}

      <Switch checked={required} onChange={setRequired} label="Bắt buộc trả lời" />

      <div className={styles.actions}>
        <Button onClick={onClose} disabled={saving}>
          Hủy
        </Button>
        <Button variant="primary" type="submit" disabled={saving}>
          {saving ? 'Đang lưu…' : field ? 'Lưu' : 'Thêm trường'}
        </Button>
      </div>
    </Form>
  );
}
