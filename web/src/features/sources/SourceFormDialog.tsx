/* Hộp Thêm nguồn / Sửa nguồn (openSrcForm của bản mẫu, docs 06 mục Thêm, sửa nguồn).
   Thông tin nguồn: Tên nguồn, Thuộc nhóm (thêm: Cá nhân và các nhóm mình có Thêm, sửa nguồn; sửa: khóa),
   Chia sẻ cho (khi có Chia sẻ nguồn ở nhóm sở hữu; Cá nhân: luôn có; sửa mà không có quyền: khóa, đổi thì lưu chia sẻ sau bản sửa) ·
   Tệp gốc: mỗi nguồn một tệp, Từ máy (kéo thả, chọn tệp) / Google Drive (chọn tệp trên Drive của mình; sửa nguồn có tệp Drive thì mở sẵn thẻ Google Drive),
   đổi qua lại thì tệp đã chọn giữ nguyên, chọn tệp mới ở bên nào cũng thay tệp cũ; bấm tên tệp để xem;
   Transcript (tệp ghi âm, video); Chủ thể ban hành (gợi ý, danh sách tự vẽ), Ngày ban hành · Nội dung tóm tắt (không bắt buộc).
   Các ô tag (sau Chia sẻ cho; docs 06, mục Tag nguồn): thêm: Tag nhóm <Thuộc nhóm> (Cá nhân: không có), Tag cá nhân; đổi Thuộc nhóm thì bỏ các tag nhóm đã chọn ·
   sửa: mỗi nhóm của mình có nguồn trong Kho nguồn một ô (không gắn được thì khóa), Tag cá nhân. Ô của nhóm sở hữu gửi cùng nguồn, các ô khác lưu sau.
   Ai xem được nguồn cũng mở được hộp Sửa: không có Thêm, sửa nguồn thì các ô của nguồn khóa, chỉ đổi được tag.
   Bấm Lưu nguồn: đóng hộp, chờ 10 giây hoàn tác rồi gửi; thêm xong thì mở trang nguồn (như bản mẫu).
   Thêm từ form việc, form tổ hợp (+ Thêm nguồn ở ô Nguồn): Thuộc nhóm khóa theo nhóm của việc / tổ hợp, tên điền sẵn; nguồn lưu cùng lúc với việc / tổ hợp
   (form giữ nguồn mới).
   Chưa có ở đây: Tạo transcript bằng AI, Tóm tắt bằng AI (bước 11). */
import { useState, type FormEvent } from 'react';
import {
  EMPTY_RICH_TEXT_DOC,
  SOURCE_FILE_ACCEPT,
  SOURCE_FILE_HINT,
  canEditSources,
  canShareSources,
  TAG_MESSAGES,
  type CreateSourceRequest,
  type EditSourceRequest,
  sourceFileError,
  sourceFormErrors,
  hasTranscript,
  sourceTypeOf,
  teamAccessOf,
  vietnamNow,
  type RichTextDoc,
  type SourceDetail,
  type SourceFormErrors,
  type TagInput,
} from '@qlcv/shared';
import { TagLayerFields } from '../tags/TagLayerFields';
import { changedTagLayers, newTagLayers, ownerTagLayerKey, sourceTagLayers, tagValuesOf, type TagLayerChange } from '../tags/tagLayers';
import { useSourceIssuers, useSourceShareTeams } from '../../api/sources';
import { useMyTeams } from '../../api/teams';
import { Button } from '../../components/Button';
import { DateTimeInput, dateTimeOf, dateTimeValueOf } from '../../components/DateTimeInput';
import { Field } from '../../components/Field';
import { FieldGroup } from '../../components/FieldGroup';
import { FileDropZone } from '../../components/FileDropZone';
import { Modal } from '../../components/Modal';
import { EditedOwnerTeamField, OwnerTeamField } from '../teams/OwnerTeamField';
import { useAuth } from '../auth/useAuth';
import { SuggestInput } from '../../components/SuggestInput';
import { RichTextEditor } from '../../components/rich-text/RichTextEditor';
import { DriveFilePane } from '../drive/DriveFilePane';
import { FileList, FileRow } from '../files/FileRow';
import { Segmented } from '../../components/Segmented';
import { newFileInfo, newFilePreview, type NewSourceFile } from './newSourceFile';
import { FilePreview } from '../file-preview/FilePreview';
import formStyles from '../tasks/TaskFormDialog.module.css';
import { EditedShareTeams, ShareTeamChoices } from './ShareTeamChoices';
import { TranscriptField } from './TranscriptField';
import { Form } from '../../components/Form';

/** Nguồn thêm trong form việc / form tổ hợp, chưa lưu: các ô của hộp Thêm nguồn (Thuộc nhóm: nhóm của việc / tổ hợp), tệp gốc. Lưu cùng lúc với việc / tổ hợp. */
export interface NewSourceDraft {
  sourceInput: CreateSourceRequest;
  file: NewSourceFile;
  /** các ô tag lưu sau khi thêm nguồn (Tag cá nhân) */
  tagChanges: TagLayerChange[];
}

/** Nhóm sở hữu, nhóm được chia sẻ của nguồn mới (ô Thuộc nhóm, Chia sẻ cho). */
export type SourcePlacement = Pick<CreateSourceRequest, 'teamId' | 'sharedTeamIds'>;

/** Thêm nguồn từ form việc / form tổ hợp: tên nhóm của việc / tổ hợp (Thuộc nhóm khóa theo nhóm đó), câu gợi ý dưới ô, tên nguồn điền sẵn. */
export interface SourceLockedOwner {
  teamName: string;
  hint: string;
  title: string;
}

/** Mở hộp: thêm nguồn (chọn sẵn nhóm ở Thuộc nhóm; Cá nhân: null; thêm từ form việc / tổ hợp: locked) hoặc sửa một nguồn. */
export type SourceFormTarget = { kind: 'add'; teamId: string | null; locked?: SourceLockedOwner } | { kind: 'edit'; source: SourceDetail };

interface SourceFormDialogProps {
  /** đang mở; đóng: null */
  target: SourceFormTarget | null;
  onClose: () => void;
  /**
   * Bấm Lưu nguồn (đã kiểm): các ô (tệp Drive: sourceInput.drive; tags: ô của nhóm sở hữu), Thuộc nhóm (Cá nhân: null) và Chia sẻ cho,
   * tệp gốc mới (sửa mà giữ tệp cũ: null), các ô tag khác có đổi (lưu sau nguồn)
   */
  onSubmit: (sourceInput: EditSourceRequest, placement: SourcePlacement, file: NewSourceFile | null, tagChanges: TagLayerChange[]) => void;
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
  const locked = target.kind === 'add' ? target.locked : undefined;
  const issuers = useSourceIssuers(true).data ?? [];

  // Thuộc nhóm: Cá nhân trước, rồi các nhóm mình có Thêm, sửa nguồn
  const userId = useAuth().user.id;
  const ownerTeams = (useMyTeams().data ?? []).filter((team) => canEditSources(teamAccessOf(team, userId)));
  const [teamId, setTeamId] = useState<string | null>(target.kind === 'add' ? target.teamId : editing!.team.personal ? null : editing!.team.id);

  // Chia sẻ cho: các nhóm khác nhóm đã chọn, khi có Chia sẻ nguồn ở nhóm đó (Cá nhân: luôn có); đổi nhóm thì giữ các nhóm đang tích
  const owner = ownerTeams.find((team) => team.id === teamId);
  const canShare = editing ? editing.canShare : teamId === null || (!!owner && canShareSources(teamAccessOf(owner, userId)));
  const shareTeams = (useSourceShareTeams(canShare).data ?? []).filter((team) => team.id !== teamId);
  const [sharedTeamIds, setSharedTeamIds] = useState<string[]>(() => editing?.shared.map((team) => team.id) ?? []);
  // Sửa mà không có Thêm, sửa nguồn: chỉ đổi được tag
  const canEdit = editing?.canEdit ?? true;
  // Các ô tag: sửa: các nhóm có nguồn trong Kho nguồn (lúc mở form); thêm: nhóm ở Thuộc nhóm
  const [editingTagLayers] = useState(() => editing && sourceTagLayers(editing));
  const ownerName = locked?.teamName ?? ownerTeams.find((team) => team.id === teamId)?.name ?? '';
  const tagLayers = editingTagLayers ?? newTagLayers(teamId ? { id: teamId, name: ownerName } : null);
  const ownerKey = ownerTagLayerKey(teamId);
  const [tagValues, setTagValues] = useState(() => (editingTagLayers ? tagValuesOf(editingTagLayers) : {}));
  const [title, setTitle] = useState(editing?.title ?? locked?.title ?? '');
  const [issuer, setIssuer] = useState(editing?.issuer ?? '');
  const [date, setDate] = useState(() => dateTimeValueOf(editing?.date ?? vietnamNow()));
  const [summary, setSummary] = useState<RichTextDoc | null>(editing?.summary ?? null);
  // Tệp gốc: lấy từ máy / Google Drive; tệp vừa chọn; sửa nguồn thì tệp cũ còn giữ cho tới khi gỡ hoặc chọn tệp khác
  const [fileFrom, setFileFrom] = useState<'device' | 'drive'>(editing?.file.drive ? 'drive' : 'device');
  const [file, setFile] = useState<NewSourceFile | null>(null);
  const [keptFile, setKeptFile] = useState(editing?.file ?? null);
  const [previewing, setPreviewing] = useState(false);
  const [transcript, setTranscript] = useState(editing?.transcript ?? '');
  const [errors, setErrors] = useState<SourceFormErrors>({});
  // Tệp đang hiện ở Tệp gốc (tệp vừa chọn xem từ trình duyệt); ghi âm, video thì có ô Transcript
  const shownFile = file ? newFilePreview(file) : keptFile;
  const canTranscribe = !!shownFile && hasTranscript(sourceTypeOf(shownFile.name));

  /**
   * Bỏ lỗi của một ô khi người dùng sửa ô đó.
   * @param field  tên ô
   */
  const clearError = (field: keyof SourceFormErrors) => setErrors((current) => ({ ...current, [field]: undefined }));

  /**
   * Chọn tệp gốc (từ máy hoặc Drive): mỗi nguồn một tệp, chọn tệp khác là thay; tệp sai định dạng, quá cỡ thì báo, giữ tệp đang có.
   * @param chosen  tệp vừa chọn
   */
  function pickFile(chosen: NewSourceFile) {
    const error = sourceFileError(newFileInfo(chosen));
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
    const drive = file?.kind === 'drive' ? file.picked.choice : null;
    const tags: TagInput[] = tagValues[ownerKey] ?? [];
    const sourceInput = { title, issuer, date: dateTimeOf(date), summary: summary ?? EMPTY_RICH_TEXT_DOC, transcript: canTranscribe ? transcript : '', drive, tags };
    const found = sourceFormErrors(sourceInput, file && newFileInfo(file), !keptFile);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    onClose();
    // Sửa: gửi mọi nhóm đang tích (như hộp Chia sẻ); thêm: chỉ nhóm còn trong danh sách của nhóm sở hữu đang chọn
    const allowed = editing ? sharedTeamIds : canShare ? sharedTeamIds.filter((id) => shareTeams.some((team) => team.id === id)) : [];
    onSubmit(sourceInput, { teamId, sharedTeamIds: allowed }, file, changedTagLayers(tagLayers, tagValues, canEdit ? ownerKey : null));
  }


  return (
    <Form className={formStyles.form} onSubmit={submit}>
      {!canEdit && <p className={formStyles.note}>{TAG_MESSAGES.onlyTags}</p>}
      <FieldGroup title="Thông tin nguồn">
        <Field label="Tên nguồn" required error={errors.title}>
          <input
            autoComplete="off"
            placeholder="VD: Kết luận giao ban phòng tuần 49"
            value={title}
            aria-invalid={!!errors.title}
            autoFocus={canEdit}
            disabled={!canEdit}
            onChange={(event) => {
              setTitle(event.target.value);
              clearError('title');
            }}
          />
        </Field>
        {editing && <EditedOwnerTeamField team={editing.team} />}
        {editing && !canShare && <EditedShareTeams teams={editing.shared} />}
        {locked && <OwnerTeamField value={teamId} teams={[]} hint={locked.hint} lockedName={locked.teamName} />}
        {!editing && !locked && (
          <OwnerTeamField
            value={teamId}
            teams={ownerTeams}
            hint="Cá nhân: chỉ bạn và các nhóm được chia sẻ thấy."
            onChange={(nextTeamId) => {
              setTeamId(nextTeamId);
              setTagValues((current) => ({ [ownerTagLayerKey(null)]: current[ownerTagLayerKey(null)] ?? [] }));
            }}
          />
        )}
        {canShare && shareTeams.length > 0 && <ShareTeamChoices label="Chia sẻ cho" teams={shareTeams} checked={sharedTeamIds} onChange={setSharedTeamIds} />}
        <TagLayerFields
          kind="source"
          layers={tagLayers}
          values={tagValues}
          error={errors.tags}
          onChange={(key, nextTags) => {
            setTagValues((current) => ({ ...current, [key]: nextTags }));
            clearError('tags');
          }}
        />
      </FieldGroup>

      <FieldGroup title="Tệp gốc" required locked={!canEdit}>
        <Field label="Tệp gốc" hideLabel hint="Mỗi nguồn một tệp." error={errors.file} tag="div">
          <Segmented
            name="source-file-from"
            label="Lấy tệp từ"
            options={[
              ['device', 'Từ máy'],
              ['drive', 'Google Drive'],
            ]}
            value={fileFrom}
            onChange={setFileFrom}
            fill
          />
          {fileFrom === 'device' ? (
            <FileDropZone
              accept={SOURCE_FILE_ACCEPT}
              hint={SOURCE_FILE_HINT}
              multiple={false}
              invalid={!!errors.file}
              onFiles={(chosenFiles) => pickFile({ kind: 'upload', upload: chosenFiles[0]! })}
            />
          ) : (
            <DriveFilePane onPick={(picked) => pickFile({ kind: 'drive', picked })} />
          )}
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
        {canTranscribe && <TranscriptField value={transcript} onChange={setTranscript} />}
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

      <FieldGroup title="Nội dung tóm tắt" locked={!canEdit} collapsible filled={!!summary}>
        <Field label="Nội dung tóm tắt" hideLabel tag="div">
          <RichTextEditor label="Nội dung tóm tắt" placeholder="Tóm tắt nội dung tệp gốc…" value={summary} tall disabled={!canEdit} onChange={setSummary} />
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
    </Form>
  );
}
