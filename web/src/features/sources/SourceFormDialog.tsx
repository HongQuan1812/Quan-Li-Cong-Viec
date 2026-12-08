/* Hộp Thêm nguồn / Sửa nguồn (openSrcForm của bản mẫu, docs 06 mục Thêm, sửa nguồn).
   Thông tin nguồn: Tên nguồn, Thuộc nhóm (chỉ khi thêm: Cá nhân và các nhóm mình có Thêm, sửa nguồn), Chủ thể ban hành (gợi ý), Ngày ban hành ·
   Tệp gốc: mỗi nguồn một tệp, từ máy (kéo thả, chọn tệp) · Nội dung tóm tắt (không bắt buộc).
   Bấm Lưu nguồn: đóng hộp, chờ 10 giây hoàn tác rồi gửi; thêm xong thì mở trang nguồn (như bản mẫu).
   Chưa có ở đây: Chia sẻ cho (6c), Google Drive (bước 7), Transcript, Tóm tắt bằng AI (6d, bước 9), thêm từ form việc (6e). */
import { useState, type FormEvent } from 'react';
import {
  EMPTY_RICH_TEXT_DOC,
  SOURCE_FILE_ACCEPT,
  SOURCE_FILE_HINT,
  SOURCE_MESSAGES,
  can,
  type EditSourceRequest,
  sourceFileError,
  sourceFormErrors,
  vietnamNow,
  type RichTextDoc,
  type SourceDetail,
  type SourceFormErrors,
} from '@qlcv/shared';
import { useSourceIssuers } from '../../api/sources';
import { useMyTeams } from '../../api/teams';
import { Button } from '../../components/Button';
import { DateTimeInput, dateTimeOf, dateTimeValueOf } from '../../components/DateTimeInput';
import { Field } from '../../components/Field';
import { FieldGroup } from '../../components/FieldGroup';
import { FileDropZone } from '../../components/FileDropZone';
import { Modal } from '../../components/Modal';
import { RichTextEditor } from '../../components/rich-text/RichTextEditor';
import { FileList, FileRow } from '../files/FileRow';
import formStyles from '../tasks/TaskFormDialog.module.css';

/** Giá trị của Cá nhân ở ô Thuộc nhóm (gửi teamId null). */
const PERSONAL = '';

/** Mở hộp: thêm nguồn (chọn sẵn nhóm ở Thuộc nhóm; Cá nhân: null) hoặc sửa một nguồn. */
export type SourceFormTarget = { kind: 'add'; teamId: string | null } | { kind: 'edit'; source: SourceDetail };

interface SourceFormDialogProps {
  /** đang mở; đóng: null */
  target: SourceFormTarget | null;
  onClose: () => void;
  /** bấm Lưu nguồn (đã kiểm): các ô, nhóm ở Thuộc nhóm (thêm; Cá nhân: null), tệp gốc mới (sửa mà giữ tệp cũ: null) */
  onSubmit: (sourceInput: EditSourceRequest, teamId: string | null, file: File | null) => void;
}

/**
 * Hộp Thêm nguồn / Sửa nguồn.
 * @param props  xem SourceFormDialogProps
 * @returns      hộp thoại
 */
export function SourceFormDialog({ target, onClose, onSubmit }: SourceFormDialogProps) {
  return (
    <Modal open={!!target} onClose={onClose} title={target?.kind === 'edit' ? 'Sửa nguồn' : 'Thêm nguồn'}>
      {target && <SourceForm target={target} onClose={onClose} onSubmit={onSubmit} />}
    </Modal>
  );
}

/**
 * Form trong hộp.
 * @param props  xem SourceFormDialogProps (target đang mở)
 * @returns      form
 */
function SourceForm({ target, onClose, onSubmit }: SourceFormDialogProps & { target: SourceFormTarget }) {
  const editing = target.kind === 'edit' ? target.source : null;
  const issuers = useSourceIssuers(true).data ?? [];

  // Thuộc nhóm: Cá nhân trước, rồi các nhóm mình có Thêm, sửa nguồn
  const ownerTeams = (useMyTeams().data ?? []).filter((team) => can({ isOwner: false, personal: false, permissions: team.myPermissions }, 'editSources'));
  const [teamId, setTeamId] = useState(target.kind === 'add' ? (target.teamId ?? PERSONAL) : PERSONAL);
  const [title, setTitle] = useState(editing?.title ?? '');
  const [issuer, setIssuer] = useState(editing?.issuer ?? '');
  const [date, setDate] = useState(() => dateTimeValueOf(editing?.date ?? vietnamNow()));
  const [summary, setSummary] = useState<RichTextDoc | null>(editing?.summary ?? null);
  // Tệp gốc: tệp vừa chọn; sửa nguồn thì tệp cũ còn giữ cho tới khi gỡ hoặc chọn tệp khác
  const [file, setFile] = useState<File | null>(null);
  const [keptFile, setKeptFile] = useState(editing?.file ?? null);
  const [errors, setErrors] = useState<SourceFormErrors>({});

  /**
   * Bỏ lỗi của một ô khi người dùng sửa ô đó.
   * @param field  tên ô
   */
  const clearError = (field: keyof SourceFormErrors) => setErrors((current) => ({ ...current, [field]: undefined }));

  /**
   * Chọn tệp gốc: mỗi nguồn một tệp, chọn tệp khác là thay; tệp sai định dạng, quá cỡ thì báo, giữ tệp đang có.
   * @param chosenFiles  các tệp vừa chọn / kéo thả (lấy tệp đầu)
   */
  function pickFile(chosenFiles: FileList) {
    const chosen = chosenFiles[0]!;
    const error = sourceFileError(chosen);
    setErrors((current) => ({ ...current, file: error }));
    if (error) return;
    setFile(chosen);
    setKeptFile(null);
  }

  /**
   * Bấm Lưu nguồn: kiểm như máy chủ, đóng hộp, trang hẹn gửi sau 10 giây.
   * @param event  sự kiện gửi form
   */
  function submit(event: FormEvent) {
    event.preventDefault();
    const sourceInput = { title, issuer, date: dateTimeOf(date), summary: summary ?? EMPTY_RICH_TEXT_DOC };
    const found = sourceFormErrors(sourceInput, file, !keptFile);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    onClose();
    onSubmit(sourceInput, teamId || null, file);
  }

  const shownFile = file ? { name: file.name, size: file.size } : keptFile;

  return (
    <form className={formStyles.form} onSubmit={submit} noValidate>
      <FieldGroup title="Thông tin nguồn">
        <Field label="Tên nguồn" required error={errors.title}>
          <input
            autoComplete="off"
            placeholder="VD: Kết luận giao ban phòng tuần 49"
            value={title}
            aria-invalid={!!errors.title}
            autoFocus
            onChange={(event) => {
              setTitle(event.target.value);
              clearError('title');
            }}
          />
        </Field>
        {!editing && (
          <Field label="Thuộc nhóm" required hint="Cá nhân: chỉ bạn và các nhóm được chia sẻ thấy.">
            <select value={teamId} onChange={(event) => setTeamId(event.target.value)}>
              <option value={PERSONAL}>{SOURCE_MESSAGES.personalTeam}</option>
              {ownerTeams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Chủ thể ban hành" required hint="Đơn vị hoặc người ban hành nguồn này." error={errors.issuer}>
          <input
            autoComplete="off"
            list="source-issuers"
            placeholder="VD: Ban giám hiệu, Trưởng phòng Đào tạo"
            value={issuer}
            aria-invalid={!!errors.issuer}
            onChange={(event) => {
              setIssuer(event.target.value);
              clearError('issuer');
            }}
          />
        </Field>
        <datalist id="source-issuers">
          {issuers.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <Field label="Ngày ban hành" required error={errors.date} tag="div">
          <DateTimeInput
            label="Ngày ban hành"
            value={date}
            invalid={!!errors.date}
            onChange={(nextDate) => {
              setDate(nextDate);
              clearError('date');
            }}
          />
        </Field>
      </FieldGroup>

      <FieldGroup title="Tệp gốc" required>
        <Field label="Tệp gốc" hideLabel hint="Mỗi nguồn một tệp." error={errors.file} tag="div">
          <FileDropZone accept={SOURCE_FILE_ACCEPT} hint={SOURCE_FILE_HINT} multiple={false} invalid={!!errors.file} onFiles={pickFile} />
          {shownFile && (
            <FileList label="Tệp đã chọn">
              <FileRow
                file={shownFile}
                onRemove={() => {
                  setFile(null);
                  setKeptFile(null);
                }}
              />
            </FileList>
          )}
        </Field>
      </FieldGroup>

      <FieldGroup title="Nội dung tóm tắt">
        <Field label="Nội dung tóm tắt" hideLabel tag="div">
          <RichTextEditor label="Nội dung tóm tắt" placeholder="Tóm tắt nội dung tệp gốc…" value={summary} tall onChange={setSummary} />
        </Field>
      </FieldGroup>

      <div className={formStyles.actions}>
        <Button variant="ghost" onClick={onClose}>
          Hủy
        </Button>
        <Button variant="primary" type="submit">
          Lưu nguồn
        </Button>
      </div>
    </form>
  );
}
