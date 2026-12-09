/* Hộp điền thông tin của mình cho nhóm (openMemberFillForm của bản mẫu, chế độ sửa; docs 08). Ba lúc mở:
   - fill: Điền thông tin (thẻ Thành viên), Xem / đổi · Điền ngay (trang Tôi): Hủy · Lưu thông tin;
   - gate: trang nhóm bị chặn vì còn thiếu trường bắt buộc: "Nhóm cần thông tin của bạn", Để sau (ra khỏi trang nhóm) · Lưu thông tin;
   - join: nhận lời mời / tham gia nhóm có yêu cầu thông tin: Tham gia / Gửi yêu cầu (gửi kèm, đóng hộp là không vào).
   Mỗi trường chọn nguồn giá trị: Tự điền (ô nhập theo kiểu, chỉ lưu cho nhóm này) · Từ trang Tôi (chọn một giá trị cùng kiểu trong hồ sơ;
   + Thêm giá trị mới / + Tạo trường mới mở hộp của trang Tôi chồng lên, lưu xong chọn sẵn). Lần đầu điền thì gợi ý giá trị từ trang Tôi. Lưu ngay.
   Trường Tệp: tự điền là chọn tệp (theo định dạng, dung lượng của trường; chỉ ở trình duyệt, bấm lưu mới gửi cùng câu trả lời); từ trang Tôi chỉ hiện tệp hợp. */
import { useState, type FormEvent } from 'react';
import {
  MEMBER_INFO_MESSAGES,
  MEMBER_INFO_RULE_MESSAGES,
  PROFILE_FIELD_MESSAGES,
  TEAM_INFO_FIELD_KIND_LABEL,
  fitsInfoField,
  infoAnswerError,
  infoFileError,
  isChoiceInfoKind,
  isSimilarFieldName,
  normalizeInfoAnswer,
  profileKindOfInfoField,
  type MemberInfoAnswerInput,
  type MemberInfoSheet,
  type MemberInfoSource,
  type MyProfile,
  type ProfileField,
  type TeamInfoField,
} from '@qlcv/shared';
import { useMyMemberInfo, useSaveMyMemberInfo, type MemberInfoSubmit } from '../../api/memberInfo';
import { newInfoFileOf, type InfoFileChoice } from '../profile/infoFileChoice';
import { useMyProfile } from '../../api/profile';
import { Button } from '../../components/Button';
import { RequiredMark } from '../../components/Field';
import { GroupSelect } from '../../components/GroupSelect';
import { InfoRowList } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { Modal } from '../../components/Modal';
import { Segmented } from '../../components/Segmented';
import { useToast } from '../../components/Toast';
import { formatInfoValue } from '../../lib/format';
import { ProfileFieldDialog } from '../profile/ProfileFieldDialog';
import { ProfileValueDialog } from '../profile/ProfileValueDialog';
import { InfoAnswerInput } from './InfoAnswerInput';
import styles from './MemberInfoDialog.module.css';
import { Form } from '../../components/Form';

/** Lúc mở hộp: điền / bị chặn ở trang nhóm / tham gia nhóm (needsReview: phải chờ duyệt). */
export type MyInfoPurpose = { kind: 'fill' } | { kind: 'gate' } | { kind: 'join'; needsReview: boolean };

/** Hai nguồn giá trị, theo thứ tự trên nút chọn. */
const SOURCE_OPTIONS: readonly (readonly [MemberInfoSource, string])[] = [
  ['own', 'Tự điền'],
  ['profile', 'Từ trang Tôi'],
];

/** Ô chọn giá trị từ trang Tôi: mục thêm giá trị vào một trường, mục tạo trường mới. */
const ADD_VALUE_PREFIX = 'add:';
const NEW_FIELD_OPTION = 'new';

/** Câu trả lời đang soạn của một trường. */
interface DraftAnswer {
  source: MemberInfoSource;
  /** Tự điền: giá trị đang gõ / chọn */
  ownValue: string;
  /** Tự điền trường Tệp: tệp đang nộp (đã lưu) hoặc tệp vừa chọn (chỉ ở trình duyệt tới lúc bấm lưu); chưa có: null */
  ownFile: InfoFileChoice | null;
  /** Từ trang Tôi: id giá trị đang chọn; '' = chưa chọn */
  profileValueId: string;
  /** đang là gợi ý từ trang Tôi (chưa điền lần nào) */
  suggested: boolean;
}

/** Hộp của trang Tôi đang mở chồng lên: thêm giá trị vào một trường, hoặc tạo trường mới, cho một trường của nhóm. */
type NestedDialog = { kind: 'value'; profileField: ProfileField; teamField: TeamInfoField } | { kind: 'field'; teamField: TeamInfoField } | null;

interface MyInfoDialogProps {
  /** nhóm đang điền; null = đóng */
  team: { id: string; name: string } | null;
  purpose: MyInfoPurpose;
  /** Hủy, Để sau, ✕, Esc (gate: ra khỏi trang nhóm; join: không vào) */
  onClose: () => void;
  /** fill, gate: lưu xong */
  onSaved?: () => void;
  /** join: gửi thông tin kèm lệnh tham gia; lỗi thì ném ra (hộp báo lỗi, vẫn mở) */
  onJoin?: (submit: MemberInfoSubmit) => Promise<void>;
}

/**
 * Hộp điền thông tin của mình cho nhóm.
 * @param props  xem MyInfoDialogProps
 * @returns      hộp thoại
 */
export function MyInfoDialog({ team, purpose, onClose, onSaved, onJoin }: MyInfoDialogProps) {
  const open = team !== null;
  const sheetQuery = useMyMemberInfo(team?.id ?? '', open);
  const profileQuery = useMyProfile();
  const loadError = loadErrorMessage(sheetQuery) ?? loadErrorMessage(profileQuery);
  const title =
    purpose.kind === 'join' ? `Tham gia nhóm ${team?.name ?? ''}` : purpose.kind === 'gate' ? `Nhóm cần thông tin của bạn · ${team?.name ?? ''}` : `Thông tin của bạn · ${team?.name ?? ''}`;

  return (
    <Modal open={open} onClose={onClose} title={title}>
      {loadError ? (
        <LoadError message={loadError} />
      ) : sheetQuery.data && profileQuery.data ? (
        <InfoForm key={sheetQuery.data.team.id} sheet={sheetQuery.data} profile={profileQuery.data} purpose={purpose} onClose={onClose} onSaved={onSaved} onJoin={onJoin} />
      ) : (
        <p className={styles.lead}>Đang tải…</p>
      )}
    </Modal>
  );
}

/**
 * Câu trả lời ban đầu của từng trường: đã điền thì lấy câu đó; chưa điền mà có gợi ý thì chọn sẵn giá trị gợi ý ở trang Tôi; không thì tự điền trống.
 * @param sheet  thông tin của mình
 * @returns      câu đang soạn theo id trường
 */
function initialDrafts(sheet: MemberInfoSheet): Record<string, DraftAnswer> {
  return Object.fromEntries(
    sheet.fields.map((field) => {
      const answer = sheet.answers[field.id];
      const suggestion = sheet.suggestions[field.id];
      const draft: DraftAnswer = answer
        ? {
            source: answer.source ?? 'own',
            ownValue: answer.source === 'own' ? answer.value : '',
            ownFile: answer.source === 'own' ? answer.file : null,
            profileValueId: answer.profileValueId ?? '',
            suggested: false,
          }
        : suggestion
          ? { source: 'profile', ownValue: '', ownFile: null, profileValueId: suggestion.profileValueId, suggested: true }
          : { source: 'own', ownValue: '', ownFile: null, profileValueId: '', suggested: false };
      return [field.id, draft];
    }),
  );
}

/**
 * Id giá trị vừa thêm vào hồ sơ (có ở hồ sơ mới, không có ở hồ sơ cũ).
 * @param before  hồ sơ trước khi thêm
 * @param after   hồ sơ sau khi thêm
 * @returns       id giá trị, hoặc null
 */
function addedValueId(before: MyProfile, after: MyProfile): string | null {
  const oldIds = new Set(before.fields.flatMap((field) => field.values.map((value) => value.id)));
  return after.fields.flatMap((field) => field.values).find((value) => !oldIds.has(value.id))?.id ?? null;
}

/**
 * Form trong hộp điền thông tin.
 * @param props    xem MyInfoDialogProps
 * @param sheet    thông tin của mình cho nhóm (các trường, câu đã điền, gợi ý)
 * @param profile  hồ sơ của mình (các giá trị chọn được)
 * @returns        form
 */
function InfoForm({
  sheet,
  profile,
  purpose,
  onClose,
  onSaved,
  onJoin,
}: Omit<MyInfoDialogProps, 'team'> & { sheet: MemberInfoSheet; profile: MyProfile }) {
  const toast = useToast();
  const saveInfo = useSaveMyMemberInfo();
  const [drafts, setDrafts] = useState(() => initialDrafts(sheet));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [nested, setNested] = useState<NestedDialog>(null);
  const [joining, setJoining] = useState(false);
  const busy = saveInfo.isPending || joining;

  /**
   * Đổi câu đang soạn của một trường, bỏ lỗi của trường đó.
   * @param fieldId  id trường
   * @param changes  phần đổi
   */
  function updateDraft(fieldId: string, changes: Partial<DraftAnswer>) {
    setDrafts((current) => ({ ...current, [fieldId]: { ...current[fieldId]!, ...changes } }));
    setErrors((current) => ({ ...current, [fieldId]: '' }));
  }

  /**
   * Chọn ở ô "giá trị từ trang Tôi": một giá trị thì chọn luôn; + Thêm giá trị mới / + Tạo trường mới thì mở hộp của trang Tôi.
   * @param field   trường của nhóm
   * @param picked  giá trị của mục vừa chọn
   */
  function pickProfileValue(field: TeamInfoField, picked: string) {
    if (picked === NEW_FIELD_OPTION) return setNested({ kind: 'field', teamField: field });
    if (picked.startsWith(ADD_VALUE_PREFIX)) {
      const profileField = profile.fields.find((candidate) => candidate.id === picked.slice(ADD_VALUE_PREFIX.length));
      if (profileField) setNested({ kind: 'value', profileField, teamField: field });
      return;
    }
    updateDraft(field.id, { profileValueId: picked, suggested: false });
  }

  /**
   * Hộp của trang Tôi lưu xong: chọn sẵn giá trị vừa thêm cho trường đang điền.
   * @param teamField  trường của nhóm đang điền
   * @param saved      hồ sơ mới
   */
  function selectAddedValue(teamField: TeamInfoField, saved: MyProfile) {
    const valueId = addedValueId(profile, saved);
    if (valueId) updateDraft(teamField.id, { source: 'profile', profileValueId: valueId, suggested: false });
  }

  /**
   * Kiểm từng trường theo nguồn, dựng câu trả lời và tệp tự điền mới gửi lên.
   * @returns  câu trả lời, tệp mới theo id trường; hoặc null nếu có lỗi (lỗi hiện dưới từng trường)
   */
  function buildSubmit(): MemberInfoSubmit | null {
    const answers: Record<string, MemberInfoAnswerInput> = {};
    const files = new Map<string, File>();
    const found: Record<string, string> = {};
    for (const field of sheet.fields) {
      const draft = drafts[field.id]!;
      // Từ trang Tôi: phải chọn một giá trị (trường không bắt buộc thì bỏ trống được)
      if (draft.source === 'profile') {
        if (draft.profileValueId) answers[field.id] = { source: 'profile', profileValueId: draft.profileValueId };
        else if (field.required) found[field.id] = MEMBER_INFO_RULE_MESSAGES.pickValue;
        continue;
      }
      // Tự điền trường Tệp: tệp vừa chọn gửi kèm (đã kiểm lúc chọn), tệp đang nộp thì giữ; bỏ trống thì bỏ, trừ trường bắt buộc
      if (field.kind === 'file') {
        const newFile = newInfoFileOf(draft.ownFile);
        if (newFile) files.set(field.id, newFile);
        if (draft.ownFile) answers[field.id] = { source: 'own', value: '' };
        else if (field.required) found[field.id] = PROFILE_FIELD_MESSAGES.fileRequired;
        continue;
      }
      // Tự điền: bỏ trống thì bỏ (trừ trường bắt buộc); có thì kiểm theo kiểu
      const value = normalizeInfoAnswer(field, draft.ownValue);
      const error = value || field.required ? infoAnswerError(field, value) : null;
      if (error) found[field.id] = error;
      else if (value) answers[field.id] = { source: 'own', value };
    }
    setErrors(found);
    return Object.keys(found).length ? null : { infoInput: { answers }, files };
  }

  /**
   * Bấm Lưu thông tin / Tham gia / Gửi yêu cầu.
   * @param event  sự kiện gửi form
   */
  async function submit(event: FormEvent) {
    event.preventDefault();
    const submitted = buildSubmit();
    if (!submitted) return;

    // Tham gia: gửi kèm lệnh tham gia (nơi mở hộp làm)
    if (purpose.kind === 'join') {
      setJoining(true);
      try {
        await onJoin?.(submitted);
      } catch (error) {
        toast(error instanceof Error ? error.message : MEMBER_INFO_MESSAGES[422], 'error');
      } finally {
        setJoining(false);
      }
      return;
    }

    // Điền / bị chặn: lưu ngay
    try {
      await saveInfo.mutateAsync({ teamId: sheet.team.id, submit: submitted });
      toast(MEMBER_INFO_MESSAGES.saved, 'success');
      onSaved?.();
    } catch (error) {
      toast(error instanceof Error ? error.message : MEMBER_INFO_MESSAGES[422], 'error');
    }
  }

  const lead =
    purpose.kind === 'join'
      ? purpose.needsReview
        ? 'Thông tin gửi kèm yêu cầu tham gia.'
        : 'Điền thông tin nhóm yêu cầu để tham gia.'
      : purpose.kind === 'gate'
        ? 'Điền đủ trường bắt buộc để vào trang nhóm.'
        : null;
  const submitLabel = purpose.kind === 'join' ? (purpose.needsReview ? 'Gửi yêu cầu' : 'Tham gia') : 'Lưu thông tin';

  return (
    <>
      <Form className={styles.form} onSubmit={submit}>
        {lead && <p className={styles.lead}>{lead}</p>}
        <InfoRowList
          rows={[
            ['Họ tên', sheet.user.name],
            ['Email', sheet.user.email],
          ]}
        />

        {sheet.fields.length === 0 ? (
          <p className={styles.empty}>Nhóm chưa yêu cầu thông tin nào.</p>
        ) : (
          <>
            {sheet.fields.map((field) => (
              <EditQuestion
                key={field.id}
                field={field}
                draft={drafts[field.id]!}
                error={errors[field.id]}
                profile={profile}
                disabled={busy}
                onDraftChange={(changes) => updateDraft(field.id, changes)}
                onError={(message) => setErrors((current) => ({ ...current, [field.id]: message ?? '' }))}
                onPick={(picked) => pickProfileValue(field, picked)}
              />
            ))}
            <div className={styles.actions}>
              <Button variant="ghost" onClick={onClose} disabled={busy}>
                {purpose.kind === 'gate' ? 'Để sau' : 'Hủy'}
              </Button>
              <Button variant="primary" type="submit" disabled={busy}>
                {busy ? 'Đang lưu…' : submitLabel}
              </Button>
            </div>
          </>
        )}
      </Form>

      {/* Hộp của trang Tôi chồng lên: thêm giá trị vào một trường / tạo trường mới, theo trường của nhóm đang điền.
          Đặt ngoài form: sự kiện gửi form của hộp chồng lên đi ngược cây React (qua portal), nằm trong thì form này cũng bị gửi */}
      <ProfileValueDialog
        open={nested?.kind === 'value'}
        field={nested?.kind === 'value' ? nested.profileField : null}
        value={null}
        teamField={nested?.teamField}
        onSaved={(saved) => nested && selectAddedValue(nested.teamField, saved)}
        onClose={() => setNested(null)}
      />
      <ProfileFieldDialog
        open={nested?.kind === 'field'}
        field={null}
        allFields={profile.fields}
        teamField={nested?.kind === 'field' ? nested.teamField : null}
        onSaved={(saved) => nested && selectAddedValue(nested.teamField, saved)}
        onClose={() => setNested(null)}
      />
    </>
  );
}

/**
 * Một trường ở chế độ điền: tên + kiểu + nút chọn nguồn · mô tả · ô chọn giá trị (Từ trang Tôi) hoặc ô trả lời (Tự điền) · lỗi · nơi lưu.
 * @param field          trường của nhóm
 * @param draft          câu đang soạn
 * @param error          câu lỗi của trường
 * @param profile        hồ sơ của mình
 * @param disabled       đang lưu
 * @param onDraftChange  đổi câu đang soạn
 * @param onError        báo lỗi của trường (chọn tệp sai định dạng, quá cỡ, tải lên lỗi); null = bỏ lỗi
 * @param onPick         chọn ở ô giá trị từ trang Tôi
 * @returns              khối câu hỏi
 */
function EditQuestion({
  field,
  draft,
  error,
  profile,
  disabled,
  onDraftChange,
  onError,
  onPick,
}: {
  field: TeamInfoField;
  draft: DraftAnswer;
  error: string | undefined;
  profile: MyProfile;
  disabled: boolean;
  onDraftChange: (changes: Partial<DraftAnswer>) => void;
  onError: (message: string | null) => void;
  onPick: (picked: string) => void;
}) {
  // Trường cùng kiểu trong hồ sơ: các giá trị dùng được (câu chọn: chữ trùng lựa chọn; tệp: hợp định dạng, dung lượng); thêm giá trị được vào trường cùng kiểu (câu chọn: chỉ trường cùng tên)
  const sameKind = profile.fields.filter((profileField) => profileField.kind === profileKindOfInfoField(field.kind));
  const usable = (value: MyProfile['fields'][number]['values'][number]) =>
    field.kind === 'file' ? !!value.file && !infoFileError({ accept: field.accept, maxMB: field.maxMB }, value.file) : fitsInfoField(field, value.value);
  const groups = sameKind
    .map((profileField) => ({
      profileField,
      values: profileField.values.filter(usable),
      addable: !isChoiceInfoKind(field.kind) || isSimilarFieldName(profileField.label, field.label),
    }))
    .filter((group) => group.values.length > 0 || group.addable);
  const pickedField = profile.fields.find((profileField) => profileField.values.some((value) => value.id === draft.profileValueId));
  const note =
    draft.source === 'own'
      ? 'Chỉ lưu cho nhóm này, không lưu vào trang Tôi.'
      : pickedField
        ? `Lấy từ trường “${pickedField.label}” ở trang Tôi. Sửa ở trang Tôi thì nhóm thấy giá trị mới.`
        : 'Chọn một giá trị ở trang Tôi, hoặc thêm mới.';

  return (
    <div className={styles.question} role="group" aria-labelledby={`info-${field.id}`}>
      <div className={styles.head}>
        <QuestionLabel field={field} />
        <Segmented
          name={`src-${field.id}`}
          label={`Nguồn giá trị: ${field.label}`}
          options={SOURCE_OPTIONS}
          value={draft.source}
          onChange={(source) => onDraftChange({ source, suggested: false })}
        />
      </div>
      {field.help && <small className={styles.help}>{field.help}</small>}

      {draft.source === 'profile' ? (
        <GroupSelect
          label={`Giá trị từ trang Tôi: ${field.label}`}
          placeholder="Chọn giá trị"
          value={draft.profileValueId}
          invalid={!!error}
          disabled={disabled}
          onChange={onPick}
          onAction={onPick}
          groups={[
            // mỗi trường một nhóm: các giá trị dùng được (nhãn ghi bên cạnh), nút thêm giá trị nằm cùng hàng tên trường
            ...groups.map(({ profileField, values, addable }) => ({
              key: profileField.id,
              label: profileField.label,
              options: values.map((value) => ({ value: value.id, text: formatInfoValue(profileField.kind, value.value, value.masked), sub: value.note })),
              action: addable ? { value: `${ADD_VALUE_PREFIX}${profileField.id}`, text: '+ Thêm giá trị mới' } : null,
            })),
            // cuối cùng: tạo trường mới
            { key: NEW_FIELD_OPTION, label: '', options: [{ value: NEW_FIELD_OPTION, text: '+ Tạo trường mới', add: true }] },
          ]}
        />
      ) : (
        <InfoAnswerInput
          field={field}
          name={`answer-${field.id}`}
          value={draft.ownValue}
          onChange={(ownValue) => onDraftChange({ ownValue })}
          invalid={!!error}
          fileInput={{ file: draft.ownFile, onFileChange: (ownFile) => onDraftChange({ ownFile }), onFileError: onError }}
        />
      )}

      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
      <small className={styles.note}>{note}</small>
      {draft.suggested && <small className={styles.note}>Gợi ý từ trang Tôi, kiểm tra lại.</small>}
    </div>
  );
}

/**
 * Tên một trường của nhóm: tên, nhãn kiểu, dấu * nếu bắt buộc (dùng ở hộp điền và hộp xem).
 * @param field  trường của nhóm
 * @returns      thẻ <span id="info-<id trường>">
 */
export function QuestionLabel({ field }: { field: TeamInfoField }) {
  return (
    <span id={`info-${field.id}`} className={styles.label}>
      {field.label}
      <small className={styles.kindChip}>{TEAM_INFO_FIELD_KIND_LABEL[field.kind]}</small>
      {field.required && <RequiredMark />}
    </span>
  );
}
