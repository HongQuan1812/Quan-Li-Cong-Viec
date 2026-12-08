/* Hộp Thêm nguồn / Sửa nguồn (openSrcForm của bản mẫu, docs 06 mục Thêm, sửa nguồn).
   Thông tin nguồn: Tên nguồn, Thuộc nhóm (chỉ khi thêm: Cá nhân và các nhóm mình có Thêm, sửa nguồn),
   Chia sẻ cho (chỉ khi thêm, khi có Chia sẻ nguồn ở nhóm đã chọn; Cá nhân: luôn có), Chủ thể ban hành (gợi ý, danh sách tự vẽ), Ngày ban hành ·
   Tệp gốc: mỗi nguồn một tệp, từ máy (kéo thả, chọn tệp), bấm tên tệp để xem · Transcript (tệp ghi âm) · Nội dung tóm tắt (không bắt buộc).
   Bấm Lưu nguồn: đóng hộp, chờ 10 giây hoàn tác rồi gửi; thêm xong thì mở trang nguồn (như bản mẫu).
   Thêm từ form việc (+ Thêm nguồn ở ô Nguồn): Thuộc nhóm khóa theo nhóm của việc, tên điền sẵn; nguồn lưu cùng lúc với việc (form việc giữ nguồn mới).
   Chưa có ở đây: Google Drive (bước 7), Tạo transcript bằng AI, Tóm tắt bằng AI (bước 9). */
import { useState, type FormEvent } from 'react';
import {
  EMPTY_RICH_TEXT_DOC,
  SOURCE_FILE_ACCEPT,
  SOURCE_FILE_HINT,
  SOURCE_MESSAGES,
  canEditSources,
  canShareSources,
  type CreateSourceRequest,
  type EditSourceRequest,
  sourceFileError,
  sourceFormErrors,
  sourceTypeOf,
  teamAccessOf,
  vietnamNow,
  type RichTextDoc,
  type SourceDetail,
  type SourceFormErrors,
} from '@qlcv/shared';
import { useSourceIssuers, useSourceShareTeams } from '../../api/sources';
import { useMyTeams } from '../../api/teams';
import { Button } from '../../components/Button';
import { DateTimeInput, dateTimeOf, dateTimeValueOf } from '../../components/DateTimeInput';
import { Field } from '../../components/Field';
import { FieldGroup } from '../../components/FieldGroup';
import { FileDropZone } from '../../components/FileDropZone';
import { Modal } from '../../components/Modal';
import { useAuth } from '../auth/useAuth';
import { SuggestInput } from '../../components/SuggestInput';
import { RichTextEditor } from '../../components/rich-text/RichTextEditor';
import { FileList, FileRow } from '../files/FileRow';
import { FilePreview } from '../file-preview/FilePreview';
import formStyles from '../tasks/TaskFormDialog.module.css';
import { ShareTeamChoices } from './ShareTeamChoices';
import { TranscriptField } from './TranscriptField';

/** Giá trị của Cá nhân ở ô Thuộc nhóm (gửi teamId null). */
const PERSONAL = '';

/** Nhóm sở hữu, nhóm được chia sẻ của nguồn mới (ô Thuộc nhóm, Chia sẻ cho). */
export type SourcePlacement = Pick<CreateSourceRequest, 'teamId' | 'sharedTeamIds'>;

/** Thêm nguồn từ form việc: tên nhóm của việc (Thuộc nhóm khóa theo nhóm đó), tên nguồn điền sẵn. */
export interface SourceFromTask {
  teamName: string;
  title: string;
}

/** Mở hộp: thêm nguồn (chọn sẵn nhóm ở Thuộc nhóm; Cá nhân: null; thêm từ form việc: fromTask) hoặc sửa một nguồn. */
export type SourceFormTarget = { kind: 'add'; teamId: string | null; fromTask?: SourceFromTask } | { kind: 'edit'; source: SourceDetail };

interface SourceFormDialogProps {
  /** đang mở; đóng: null */
  target: SourceFormTarget | null;
  onClose: () => void;
  /** bấm Lưu nguồn (đã kiểm): các ô, Thuộc nhóm (Cá nhân: null) và Chia sẻ cho (thêm), tệp gốc mới (sửa mà giữ tệp cũ: null) */
  onSubmit: (sourceInput: EditSourceRequest, placement: SourcePlacement, file: File | null) => void;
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
  const fromTask = target.kind === 'add' ? target.fromTask : undefined;
  const issuers = useSourceIssuers(true).data ?? [];

  // Thuộc nhóm: Cá nhân trước, rồi các nhóm mình có Thêm, sửa nguồn
  const userId = useAuth().user.id;
  const ownerTeams = (useMyTeams().data ?? []).filter((team) => canEditSources(teamAccessOf(team, userId)));
  const [teamId, setTeamId] = useState(target.kind === 'add' ? (target.teamId ?? PERSONAL) : PERSONAL);

  // Chia sẻ cho: các nhóm khác nhóm đã chọn, khi có Chia sẻ nguồn ở nhóm đó (Cá nhân: luôn có); đổi nhóm thì giữ các nhóm đang tích
  const owner = ownerTeams.find((team) => team.id === teamId);
  const canShare = !editing && (teamId === PERSONAL || (!!owner && canShareSources(teamAccessOf(owner, userId))));
  const shareTeams = (useSourceShareTeams(canShare).data ?? []).filter((team) => team.id !== teamId);
  const [sharedTeamIds, setSharedTeamIds] = useState<string[]>([]);
  const [title, setTitle] = useState(editing?.title ?? fromTask?.title ?? '');
  const [issuer, setIssuer] = useState(editing?.issuer ?? '');
  const [date, setDate] = useState(() => dateTimeValueOf(editing?.date ?? vietnamNow()));
  const [summary, setSummary] = useState<RichTextDoc | null>(editing?.summary ?? null);
  // Tệp gốc: tệp vừa chọn; sửa nguồn thì tệp cũ còn giữ cho tới khi gỡ hoặc chọn tệp khác
  const [file, setFile] = useState<File | null>(null);
  const [keptFile, setKeptFile] = useState(editing?.file ?? null);
  const [previewing, setPreviewing] = useState(false);
  const [transcript, setTranscript] = useState(editing?.transcript ?? '');
  const [errors, setErrors] = useState<SourceFormErrors>({});
  // Tệp đang hiện ở Tệp gốc (tệp vừa chọn xem từ trình duyệt); ghi âm thì có ô Transcript
  const shownFile = file ? { name: file.name, size: file.size, content: file } : keptFile;
  const isAudio = !!shownFile && sourceTypeOf(shownFile.name) === 'audio';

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
    const sourceInput = { title, issuer, date: dateTimeOf(date), summary: summary ?? EMPTY_RICH_TEXT_DOC, transcript: isAudio ? transcript : '' };
    const found = sourceFormErrors(sourceInput, file, !keptFile);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    onClose();
    const allowed = canShare ? sharedTeamIds.filter((id) => shareTeams.some((team) => team.id === id)) : [];
    onSubmit(sourceInput, { teamId: teamId || null, sharedTeamIds: allowed }, file);
  }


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
        {fromTask && (
          <Field label="Thuộc nhóm" required hint={SOURCE_MESSAGES.fromTaskHint}>
            <select value={teamId} disabled>
              <option value={teamId}>{fromTask.teamName}</option>
            </select>
          </Field>
        )}
        {!editing && !fromTask && (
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
        {canShare && shareTeams.length > 0 && <ShareTeamChoices label="Chia sẻ cho" teams={shareTeams} checked={sharedTeamIds} onChange={setSharedTeamIds} />}
        <Field label="Chủ thể ban hành" required hint="Đơn vị hoặc người ban hành nguồn này." error={errors.issuer}>
          <SuggestInput
            autoComplete="off"
            placeholder="VD: Ban giám hiệu, Trưởng phòng Đào tạo"
            value={issuer}
            suggestions={issuers}
            aria-invalid={!!errors.issuer}
            onChange={(nextIssuer) => {
              setIssuer(nextIssuer);
              clearError('issuer');
            }}
          />
        </Field>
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
                onOpen={() => setPreviewing(true)}
                onRemove={() => {
                  setFile(null);
                  setKeptFile(null);
                }}
              />
            </FileList>
          )}
        </Field>
        {isAudio && <TranscriptField value={transcript} onChange={setTranscript} />}
      </FieldGroup>

      <FieldGroup title="Nội dung tóm tắt">
        <Field label="Nội dung tóm tắt" hideLabel tag="div">
          <RichTextEditor label="Nội dung tóm tắt" placeholder="Tóm tắt nội dung tệp gốc…" value={summary} tall onChange={setSummary} />
        </Field>
      </FieldGroup>

      <FilePreview file={previewing ? shownFile : null} onClose={() => setPreviewing(false)} />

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
