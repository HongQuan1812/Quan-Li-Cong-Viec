/* Hộp Thêm tổ hợp / Sửa tổ hợp (openGroupForm của bản mẫu, docs 06 mục Tổ hợp).
   Thông tin tổ hợp: Tên tổ hợp, Thuộc nhóm, Chia sẻ cho (như form nguồn: sửa thì Thuộc nhóm khóa, Chia sẻ cho đổi được khi có quyền), Mô tả ·
   Nguồn: tìm, tích nhiều nguồn; danh sách là nguồn nhóm sở hữu dùng được (Cá nhân: Nguồn của tôi), đổi Thuộc nhóm thì danh sách đổi theo,
   nguồn đang tích còn trong danh sách mới thì giữ; + Thêm nguồn (Thêm, sửa nguồn ở nhóm sở hữu) mở hộp Thêm nguồn khóa Thuộc nhóm, nguồn mới lưu cùng tổ hợp ·
   + Tạo tổ hợp ở form việc: Thuộc nhóm khóa theo nhóm của việc, tên điền sẵn. Tệp riêng của tổ hợp: Từ máy (kéo thả, chọn nhiều tệp) / Google Drive
   (chọn trên Drive thì thêm vào danh sách), bấm tên tệp để xem, gỡ tệp. Bấm Lưu tổ hợp: đóng hộp, trang chờ 10 giây hoàn tác rồi gửi.
   Các ô tag (sau Chia sẻ cho; docs 06, mục Tag nguồn) như form nguồn: thêm: Tag nhóm <Thuộc nhóm>, Tag cá nhân · sửa: mỗi nhóm của mình có tổ hợp trong Kho nguồn một ô, Tag cá nhân.
   Ai xem được tổ hợp cũng mở được hộp Sửa: không có Thêm, sửa nguồn thì các ô của tổ hợp khóa, chỉ đổi được tag. */
import { useId, useState, type FormEvent } from 'react';
import {
  EMPTY_RICH_TEXT_DOC,
  SOURCE_FILE_ACCEPT,
  SOURCE_FILE_HINT,
  SOURCE_GROUP_MESSAGES,
  TAG_MESSAGES,
  SOURCE_MESSAGES,
  SOURCE_TYPE_LABEL,
  canEditSources,
  canShareSources,
  formatDateTime,
  normalizeText,
  sourceFileError,
  sourceGroupFormErrors,
  teamAccessOf,
  type EditSourceGroupRequest,
  type RichTextDoc,
  type SourceFile,
  type SourceGroupDetail,
  type SourceGroupFormErrors,
  type SourceSummary,
  type TagInput,
} from '@qlcv/shared';
import { useSourcePick, useSourceShareTeams } from '../../api/sources';
import { useMyTeams } from '../../api/teams';
import { Button } from '../../components/Button';
import { ChoiceEmpty, ChoiceList, ChoiceOption } from '../../components/ChoiceList';
import { Field } from '../../components/Field';
import { FieldGroup } from '../../components/FieldGroup';
import { FileDropZone } from '../../components/FileDropZone';
import { Form } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { RichTextEditor } from '../../components/rich-text/RichTextEditor';
import { Segmented } from '../../components/Segmented';
import { SearchField } from '../../components/table/SearchField';
import { useAuth } from '../auth/useAuth';
import { DriveFilePane } from '../drive/DriveFilePane';
import { FilePreview, type PreviewFile } from '../file-preview/FilePreview';
import { FileList, FileRow, FileStateBadge } from '../files/FileRow';
import { pickTeamNote } from '../sources/pickTeamNote';
import { EditedShareTeams, ShareTeamChoices } from '../sources/ShareTeamChoices';
import { TagLayerFields } from '../tags/TagLayerFields';
import { changedTagLayers, newTagLayers, ownerTagLayerKey, sourceTagLayers, tagValuesOf, type TagLayerChange } from '../tags/tagLayers';
import { SourceFormDialog, type NewSourceDraft, type SourceLockedOwner } from '../sources/SourceFormDialog';
import { newFileInfo, newFilePreview, newSourceDescription, type NewSourceFile } from '../sources/newSourceFile';
import { EditedOwnerTeamField, OwnerTeamField } from '../teams/OwnerTeamField';
import formStyles from '../tasks/TaskFormDialog.module.css';

/** Đầu id tạm của nguồn mới thêm trong form (chưa lưu), vd '_new:0'. */
const NEW_SOURCE_PREFIX = '_new:';

/** Những gì form gửi cho trang: các ô, Thuộc nhóm (thêm) / Chia sẻ cho, nguồn mới chưa lưu, tệp riêng mới. */
export interface SourceGroupFormResult {
  /** các ô; sourceIds: nguồn đã có (theo thứ tự tích), keepFileIds: tệp riêng giữ lại (sửa); tệp Drive mới ở files */
  groupInput: Omit<EditSourceGroupRequest, 'driveFiles'>;
  /** nhóm sở hữu (Cá nhân: null; sửa: không dùng), các nhóm được chia sẻ (sửa: mọi nhóm đang tích) */
  placement: { teamId: string | null; sharedTeamIds: string[] };
  /** nguồn mới thêm trong form, lưu trước tổ hợp; position: chỗ trong danh sách nguồn của tổ hợp */
  newSources: { draft: NewSourceDraft; position: number }[];
  /** tệp riêng mới: tải lên từ máy hoặc chọn trên Drive */
  files: NewSourceFile[];
  /** các ô tag có đổi, lưu sau tổ hợp (ô của nhóm sở hữu đi trong groupInput.tags) */
  tagChanges: TagLayerChange[];
}

/** Mở hộp: thêm tổ hợp (chọn sẵn nhóm ở Thuộc nhóm; Cá nhân: null; + Tạo tổ hợp ở form việc: locked) hoặc sửa một tổ hợp. */
export type SourceGroupFormTarget = { kind: 'add'; teamId: string | null; locked?: SourceLockedOwner } | { kind: 'edit'; group: SourceGroupDetail };

interface SourceGroupFormDialogProps {
  /** đang mở; đóng: null */
  target: SourceGroupFormTarget | null;
  onClose: () => void;
  /** bấm Lưu tổ hợp (đã kiểm) */
  onSubmit: (result: SourceGroupFormResult) => void;
}

/**
 * Hộp Thêm tổ hợp / Sửa tổ hợp.
 * @param props  xem SourceGroupFormDialogProps
 * @returns      hộp thoại
 */
export function SourceGroupFormDialog({ target, onClose, onSubmit }: SourceGroupFormDialogProps) {
  return (
    <Modal open={!!target} onClose={onClose} title={target?.kind === 'edit' ? 'Sửa tổ hợp' : 'Thêm tổ hợp'}>
      {target && <SourceGroupForm target={target} onClose={onClose} onSubmit={onSubmit} />}
    </Modal>
  );
}

/** Một nguồn ở ô Nguồn: nguồn đã có, hoặc nguồn mới chưa lưu. */
interface SourceChoice {
  id: string;
  title: string;
  description: string;
  file: Pick<SourceFile, 'missing' | 'changedAt'> | null;
  isNew: boolean;
}

/**
 * Form trong hộp.
 * @param props  xem SourceGroupFormDialogProps (target đang mở)
 * @returns      form
 */
function SourceGroupForm({ target, onClose, onSubmit }: SourceGroupFormDialogProps & { target: SourceGroupFormTarget }) {
  const editing = target.kind === 'edit' ? target.group : null;
  const locked = target.kind === 'add' ? target.locked : undefined;
  const checkboxName = useId();

  // Thuộc nhóm: Cá nhân trước, rồi các nhóm mình có Thêm, sửa nguồn (chỉ khi thêm)
  const userId = useAuth().user.id;
  const myTeams = useMyTeams().data ?? [];
  const ownerTeams = myTeams.filter((team) => canEditSources(teamAccessOf(team, userId)));
  const [teamId, setTeamId] = useState<string | null>(target.kind === 'add' ? target.teamId : editing!.team.personal ? null : editing!.team.id);
  const ownerName = locked?.teamName ?? ((teamId && myTeams.find((team) => team.id === teamId)?.name) || editing?.team.name || SOURCE_MESSAGES.personalTeam);

  // Chia sẻ cho: như form Thêm nguồn
  const owner = ownerTeams.find((team) => team.id === teamId);
  const canShare = editing ? editing.canShare : teamId === null || (!!owner && canShareSources(teamAccessOf(owner, userId)));
  const shareTeams = (useSourceShareTeams(canShare).data ?? []).filter((team) => team.id !== teamId);
  const [sharedTeamIds, setSharedTeamIds] = useState<string[]>(() => editing?.shared.map((team) => team.id) ?? []);

  // Sửa mà không có Thêm, sửa nguồn: chỉ đổi được tag
  const canEdit = editing?.canEdit ?? true;
  // Các ô tag: sửa: các nhóm có tổ hợp trong Kho nguồn (lúc mở form); thêm: nhóm ở Thuộc nhóm
  const [editingTagLayers] = useState(() => editing && sourceTagLayers(editing));
  const tagLayers = editingTagLayers ?? newTagLayers(teamId ? { id: teamId, name: ownerName } : null);
  const ownerKey = ownerTagLayerKey(teamId);
  const [tagValues, setTagValues] = useState(() => (editingTagLayers ? tagValuesOf(editingTagLayers) : {}));
  const tags: TagInput[] = tagValues[ownerKey] ?? [];
  const [title, setTitle] = useState(editing?.title ?? locked?.title ?? '');
  const [description, setDescription] = useState<RichTextDoc | null>(editing?.description ?? null);
  const [errors, setErrors] = useState<SourceGroupFormErrors>({});

  // Nguồn: danh sách theo nhóm sở hữu; nguồn đang có của tổ hợp luôn hiện (giữ được dù nhóm đã thôi được chia sẻ); nguồn mới chưa lưu
  const pick = useSourcePick(teamId).data;
  const [checked, setChecked] = useState<string[]>(() => editing?.sources.map((source) => source.id) ?? []);
  const [firstChecked] = useState(() => new Set(checked));
  const [newSources, setNewSources] = useState<NewSourceDraft[]>([]);
  const [query, setQuery] = useState('');
  const [addingSource, setAddingSource] = useState(false);

  // Tệp riêng: lấy từ máy / Google Drive; tệp đang có giữ lại (sửa), tệp mới chọn
  const [fileFrom, setFileFrom] = useState<'device' | 'drive'>('device');
  const [keptFiles, setKeptFiles] = useState<SourceFile[]>(editing?.files ?? []);
  const [newFiles, setNewFiles] = useState<NewSourceFile[]>([]);
  const [previewing, setPreviewing] = useState<PreviewFile | null>(null);

  /**
   * Dòng phụ của một nguồn: loại · ngày ban hành; Cá nhân thêm nhóm của nguồn (pickTeamNote của bản mẫu).
   * @param source  nguồn
   * @returns       chữ
   */
  const descriptionOf = (source: Pick<SourceSummary, 'type' | 'date'> & { team?: SourceSummary['team'] }) =>
    `${SOURCE_TYPE_LABEL[source.type]} · ${formatDateTime(source.date)}${pickTeamNote(source.team, teamId === null)}`;
  const current = (editing?.sources ?? []).filter((source) => !pick?.sources.some((one) => one.id === source.id));
  const existing: SourceChoice[] = [...current, ...(pick?.sources ?? [])]
    .sort((first, second) => Number(firstChecked.has(second.id)) - Number(firstChecked.has(first.id)) || second.date.localeCompare(first.date))
    .map((source) => ({ id: source.id, title: source.title, description: descriptionOf(source), file: source.file, isNew: false }));
  const drafts: SourceChoice[] = newSources.map((draft, index) => ({
    id: `${NEW_SOURCE_PREFIX}${index}`,
    title: draft.sourceInput.title.trim(),
    description: newSourceDescription(draft),
    file: null,
    isNew: true,
  }));
  const choices = [...drafts.reverse(), ...existing];
  const words = normalizeText(query.trim());
  const shown = choices.filter((choice) => normalizeText(`${choice.title} ${choice.description}`).includes(words));

  /**
   * Tích / bỏ tích một nguồn (thứ tự tích là thứ tự nguồn trong tổ hợp).
   * @param id  id nguồn
   */
  const toggle = (id: string) => setChecked((list) => (list.includes(id) ? list.filter((one) => one !== id) : [...list, id]));

  /**
   * Chọn tệp riêng (từ máy hoặc Drive): thêm vào cuối danh sách; tệp sai định dạng, quá cỡ thì báo, không thêm.
   * @param chosen  các tệp vừa chọn / kéo thả
   */
  function pickFiles(chosen: NewSourceFile[]) {
    const fileError = (file: NewSourceFile) => sourceFileError(newFileInfo(file));
    setErrors((now) => ({ ...now, files: chosen.map(fileError).find(Boolean) }));
    setNewFiles((files) => [...files, ...chosen.filter((file) => !fileError(file))]);
  }

  /**
   * Bấm Lưu tổ hợp: kiểm như máy chủ, đóng hộp, trang hẹn gửi sau 10 giây.
   * @param event  sự kiện gửi form
   */
  function submit(event: FormEvent) {
    event.preventDefault();
    const found = sourceGroupFormErrors({ title, tags }, { kept: keptFiles.length, added: newFiles.map(newFileInfo) });
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;

    // Nguồn đang tích còn trong danh sách (đổi Thuộc nhóm thì nguồn không còn bị bỏ), theo thứ tự tích; nguồn mới ghi chỗ để lưu sau
    const picked = checked.filter((id) => choices.some((choice) => choice.id === id));
    const sourceIds = picked.filter((id) => !id.startsWith(NEW_SOURCE_PREFIX));
    const added = picked.flatMap((id, position) =>
      id.startsWith(NEW_SOURCE_PREFIX) ? [{ draft: newSources[Number(id.slice(NEW_SOURCE_PREFIX.length))]!, position }] : [],
    );
    onClose();
    onSubmit({
      groupInput: { title, description: description ?? EMPTY_RICH_TEXT_DOC, sourceIds, keepFileIds: keptFiles.map((file) => file.id), tags },
      placement: { teamId, sharedTeamIds: editing ? sharedTeamIds : canShare ? sharedTeamIds.filter((id) => shareTeams.some((team) => team.id === id)) : [] },
      newSources: added,
      files: newFiles,
      tagChanges: changedTagLayers(tagLayers, tagValues, canEdit ? ownerKey : null),
    });
  }

  return (
    <Form className={formStyles.form} onSubmit={submit}>
      {!canEdit && <p className={formStyles.note}>{TAG_MESSAGES.onlyTags}</p>}
      <FieldGroup title="Thông tin tổ hợp">
        <Field label="Tên tổ hợp" required error={errors.title}>
          <input
            autoComplete="off"
            placeholder="VD: Giao ban phòng tuần 49"
            value={title}
            aria-invalid={!!errors.title}
            autoFocus={canEdit}
            disabled={!canEdit}
            onChange={(event) => {
              setTitle(event.target.value);
              setErrors((now) => ({ ...now, title: undefined }));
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
            hint={SOURCE_GROUP_MESSAGES.ownerHint}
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
            setErrors((now) => ({ ...now, tags: undefined }));
          }}
        />
        <Field label="Mô tả" tag="div">
          <RichTextEditor label="Mô tả" placeholder="Tổ hợp gom những nguồn nào, để làm gì…" value={description} disabled={!canEdit} onChange={setDescription} />
        </Field>
      </FieldGroup>

      <FieldGroup title="Nguồn" locked={!canEdit} collapsible filled={checked.length > 0}>
        <ChoiceList
          label="Nguồn"
          hideLabel
          scroll
          hint="Chọn một hoặc nhiều nguồn, hoặc thêm nguồn mới."
          before={
            <SearchField
              value={query}
              onValueChange={setQuery}
              placeholder="Tìm nguồn theo tên…"
              aria-label="Tìm nguồn"
              autoComplete="off"
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.preventDefault();
              }}
            />
          }
          after={
            pick?.canAdd && (
              <div>
                <Button onClick={() => setAddingSource(true)}>+ Thêm nguồn</Button>
              </div>
            )
          }
        >
          {shown.map((choice) => (
            <ChoiceOption
              key={choice.id}
              type="checkbox"
              name={checkboxName}
              value={choice.id}
              title={choice.title}
              description={choice.description}
              note={choice.file && <FileStateBadge file={choice.file} />}
              tag={choice.isNew ? 'Mới' : undefined}
              checked={checked.includes(choice.id)}
              onChange={() => toggle(choice.id)}
            />
          ))}
          {!shown.length && <ChoiceEmpty>{pick ? (choices.length ? 'Không có nguồn nào khớp.' : 'Chưa có nguồn nào.') : 'Đang tải nguồn…'}</ChoiceEmpty>}
        </ChoiceList>
      </FieldGroup>

      <FieldGroup title="Tệp riêng của tổ hợp" locked={!canEdit} collapsible filled={keptFiles.length + newFiles.length > 0}>
        <Field label="Tệp riêng của tổ hợp" hideLabel hint={SOURCE_GROUP_MESSAGES.filesHint} error={errors.files} tag="div">
          <Segmented
            name="group-file-from"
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
              invalid={!!errors.files}
              onFiles={(chosenFiles) => pickFiles([...chosenFiles].map((upload) => ({ kind: 'upload', upload })))}
            />
          ) : (
            <DriveFilePane onPick={(picked) => pickFiles([{ kind: 'drive', picked }])} />
          )}
          {keptFiles.length + newFiles.length > 0 && (
            <FileList label="Tệp riêng đã chọn">
              {keptFiles.map((file) => (
                <FileRow key={file.id} file={file} onOpen={() => setPreviewing(file)} onRemove={() => setKeptFiles((files) => files.filter((one) => one !== file))} />
              ))}
              {newFiles.map((file, index) => (
                <FileRow
                  key={`${newFileInfo(file).name}:${index}`}
                  file={newFilePreview(file)}
                  onOpen={() => setPreviewing(newFilePreview(file))}
                  onRemove={() => setNewFiles((files) => files.filter((one) => one !== file))}
                />
              ))}
            </FileList>
          )}
        </Field>
      </FieldGroup>

      <SourceFormDialog
        target={addingSource ? { kind: 'add', teamId, locked: { teamName: ownerName, hint: SOURCE_GROUP_MESSAGES.newSourceHint, title: query.trim() } } : null}
        onClose={() => setAddingSource(false)}
        onSubmit={(sourceInput, placement, file, tagChanges) => {
          // nguồn mới lên đầu danh sách, tích sẵn
          setChecked((list) => [...list, `${NEW_SOURCE_PREFIX}${newSources.length}`]);
          setNewSources((list) => [...list, { sourceInput: { ...sourceInput, ...placement }, file: file!, tagChanges }]);
          setQuery('');
        }}
      />
      <FilePreview file={previewing} onClose={() => setPreviewing(null)} />

      <div className={formStyles.actions}>
        <Button variant="ghost" onClick={onClose}>
          Hủy
        </Button>
        <Button variant="primary" type="submit">
          Lưu tổ hợp
        </Button>
      </div>
    </Form>
  );
}
