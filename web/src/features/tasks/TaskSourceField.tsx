/* Ô Nguồn của form việc (taskSrcField, srcPickBody, bindSrcPicker của bản mẫu; docs 04, 06): một trong ba Tệp riêng, Nguồn riêng lẻ, Tổ hợp nguồn.
   Tệp riêng: một tệp của riêng việc, Từ máy / Google Drive (có Thêm, sửa nguồn ở nhóm của việc), chọn tệp khác là thay, bấm tên tệp để xem, + Thêm đoạn trích.
   Nguồn riêng lẻ: tìm nguồn theo tên, loại; chọn một nguồn (nút tròn); + Thêm nguồn (có Thêm, sửa nguồn ở nhóm của việc) mở hộp Thêm nguồn khóa Thuộc nhóm
   theo nhóm của việc, tên lấy từ ô tìm hoặc theo tên việc; nguồn mới hiện đầu danh sách, chọn sẵn, nhãn Mới.
   Tổ hợp nguồn: tìm tổ hợp theo tên; chọn một tổ hợp, nguồn và tệp riêng của tổ hợp hiện bên dưới; + Tạo tổ hợp mở hộp Thêm tổ hợp khóa Thuộc nhóm, tổ hợp mới lưu cùng việc.
   Việc cá nhân: dòng phụ ghi nhóm của nguồn / tổ hợp. Lúc mở: nguồn / tổ hợp đang chọn lên đầu, còn lại mới trước.
   Nguồn đang chọn (và nguồn của tổ hợp đang chọn): nút + Thêm đoạn trích (Mất tệp: khóa) mở Trình Preview ở chế độ Thêm cho việc Đang soạn, số đoạn trích nháp bên dưới;
   đoạn trích chỉ ghi vào form, lưu cùng việc. Tệp riêng của tổ hợp đã lưu cũng có + Thêm đoạn trích. Tổ hợp đã lưu: + Thêm đoạn trích của nguồn, tệp riêng
   mở Trình Preview của tổ hợp (dải tab tệp gốc của mọi nguồn rồi tệp riêng); tổ hợp mới chưa lưu: nguồn mở Trình Preview riêng tệp đó. */
import { useId, useState, type ReactNode } from 'react';
import {
  SOURCE_FILE_ACCEPT,
  SOURCE_FILE_HINT,
  SOURCE_GROUP_MESSAGES,
  SOURCE_MESSAGES,
  SOURCE_TYPE_LABEL,
  formatDateTime,
  normalizeText,
  sourceFileError,
  sourceTypeOf,
  type Cite,
  type SourceFile,
  type SourceGroupFiles,
  type SourceSummary,
  type TaskGroup,
  type TaskSource,
} from '@qlcv/shared';
import { useSourceGroupPick } from '../../api/sourceGroups';
import { useSourcePick } from '../../api/sources';
import { useMyTeams } from '../../api/teams';
import { Button } from '../../components/Button';
import { ChoiceEmpty, ChoiceList, ChoiceOption, ChoiceRow, ChoiceRows } from '../../components/ChoiceList';
import { Field } from '../../components/Field';
import { FieldGroup } from '../../components/FieldGroup';
import { FileDropZone } from '../../components/FileDropZone';
import { Segmented } from '../../components/Segmented';
import { SearchField } from '../../components/table/SearchField';
import { FilePreview } from '../file-preview/FilePreview';
import type { CiteDraft } from '../file-preview/useCitePreview';
import { DriveFilePane } from '../drive/DriveFilePane';
import { FileList, FileRow, FileStateBadge } from '../files/FileRow';
import { GroupFileNotes } from '../source-groups/GroupFileNotes';
import { GroupFilePreview, groupPreviewFiles, type GroupPreviewTarget } from '../source-groups/GroupFilePreview';
import { SourceGroupFormDialog } from '../source-groups/SourceGroupFormDialog';
import { pickTeamNote } from '../sources/pickTeamNote';
import { AddCiteButton, CiteCount } from '../sources/SourceCites';
import { SourceFilePreview } from '../sources/SourceFilePreview';
import { SourceFormDialog } from '../sources/SourceFormDialog';
import { NEW_GROUP_ID, NEW_SOURCE_FILE_ID, NEW_SOURCE_ID, NEW_TASK_FILE_ID, type TaskSourceDraft, type TaskSourceMode } from './taskSourceDraft';
import { newFileInfo, newFilePreview, newSourceDescription, type NewSourceFile } from '../sources/newSourceFile';

interface TaskSourceFieldProps {
  /** nhóm của việc; việc cá nhân: null */
  teamId: string | null;
  /** tên việc đang gõ: tên mặc định của nguồn / tổ hợp mới, tên việc Đang soạn ở Trình Preview */
  taskTitle: string;
  /** sửa việc: id việc (Trình Preview giới hạn nhóm của việc, dùng đoạn trích nháp thay đoạn đã lưu); thêm việc: bỏ trống */
  taskId?: number;
  /** sửa việc: các nguồn đang gắn (vẫn hiện dù nhóm đã thôi được chia sẻ) */
  current?: readonly TaskSource[];
  /** sửa việc: tổ hợp đang có (vẫn hiện dù nhóm đã thôi được chia sẻ) */
  currentGroup?: TaskGroup | null;
  draft: TaskSourceDraft;
  onChange: (draft: TaskSourceDraft) => void;
  /** khóa (form Sửa của người chỉ đổi được tag) */
  locked?: boolean;
}

/** Một nguồn mở được Trình Preview: tên, loại, ngày ban hành, nhóm (việc cá nhân), tệp gốc. */
type SourceChoice = Pick<SourceSummary, 'id' | 'title' | 'type' | 'date'> & { team?: SourceSummary['team']; file: SourceFile };

/** Tệp đang mở ở Trình Preview: nguồn đã lưu, hoặc nguồn mới chưa lưu (xem tệp trong trình duyệt). */
type CitePreviewTarget = { source: SourceChoice } | { newSource: NonNullable<TaskSourceDraft['newSource']> };

/** Tổ hợp đã lưu ở Trình Preview: id, các tệp (groupPreviewFiles). */
type PreviewGroup = Pick<GroupPreviewTarget, 'groupId' | 'files'>;

/** Phần chung của hai cách chọn: tên nhóm của việc (ô Thuộc nhóm khóa), cột + Thêm đoạn trích của một nguồn, của một tệp trong tổ hợp đã lưu. */
interface PickerShared {
  teamName: string;
  citeAside: (source: SourceChoice) => ReactNode;
  groupFileAside: (file: SourceFile, title: string, group: PreviewGroup) => ReactNode;
}

/**
 * Form việc có ô Nguồn không: khi có quyền xem nguồn ở nhóm của việc (Thêm việc + Xem nguồn, docs 03).
 * @param teamId  nhóm của việc; việc cá nhân: null
 * @returns       true / false; chưa tải xong: false
 */
export const useHasSourceField = (teamId: string | null) => useSourcePick(teamId).data?.canView ?? false;

/**
 * Nhóm ô Nguồn của form việc; không có quyền xem nguồn ở nhóm của việc thì không có.
 * @param props  xem TaskSourceFieldProps
 * @returns      FieldGroup Nguồn, hoặc null
 */
export function TaskSourceField(props: TaskSourceFieldProps) {
  const pick = useSourcePick(props.teamId).data;
  if (!pick?.canView) return null;
  return (
    <FieldGroup title="Nguồn" locked={props.locked}>
      <SourceField {...props} pick={pick} />
    </FieldGroup>
  );
}

/**
 * Ô Nguồn: nút Nguồn riêng lẻ / Tổ hợp nguồn, khung của cách đang chọn, Trình Preview để thêm đoạn trích nháp.
 * @param props  xem TaskSourceFieldProps; pick: nguồn chọn được
 * @returns      các phần của ô
 */
function SourceField({ pick, ...props }: TaskSourceFieldProps & { pick: NonNullable<ReturnType<typeof useSourcePick>['data']> }) {
  const { teamId, taskTitle, taskId, draft, onChange } = props;
  const modeName = useId();
  const myTeams = useMyTeams().data;
  const teamName = (teamId && myTeams?.find((team) => team.id === teamId)?.name) || SOURCE_MESSAGES.personalTeam;
  const [citing, setCiting] = useState<CitePreviewTarget | null>(null);
  const [groupCiting, setGroupCiting] = useState<(PreviewGroup & { fileId: string }) | null>(null);
  const citeScope = taskId ? { taskId } : teamId ? { teamId } : {};

  /**
   * Đoạn trích nháp cho Trình Preview mở từ một tệp: thêm / sửa / xóa ghi vào ô Nguồn (kèm tệp của nguồn, để lưu đúng đoạn của nguồn việc gắn).
   * @param sourceId  nguồn đang mở (nguồn mới: NEW_SOURCE_ID)
   * @param fileId    tệp gốc (nguồn mới: NEW_SOURCE_FILE_ID)
   * @returns         đoạn trích nháp; sửa việc chưa tải xong đoạn đã lưu: undefined
   */
  const citeDraftOf = (sourceId: string, fileId: string): CiteDraft | undefined =>
    draft.cites
      ? {
          title: taskTitle.trim() || (taskId ? `Công việc #${taskId}` : 'Việc mới'),
          taskId: taskId ?? null,
          fileId,
          cites: draft.cites,
          onChange: (cites: Cite[]) => onChange({ ...draft, cites, files: { ...draft.files, [sourceId]: fileId } }),
        }
      : undefined;

  /**
   * Cột cuối của một nguồn: + Thêm đoạn trích, số đoạn trích nháp trong tệp.
   * @param fileId   tệp gốc
   * @param missing  Mất tệp
   * @param title    tên nguồn
   * @param open     mở Trình Preview
   * @returns        nút và số; sửa việc chưa tải xong đoạn đã lưu: null
   */
  const citeColumn = (fileId: string, missing: boolean, title: string, open: () => void) =>
    draft.cites && (
      <>
        <AddCiteButton missing={missing} label={`Thêm đoạn trích từ ${title}`} onClick={open} />
        <CiteCount count={draft.cites.filter((cite) => cite.fileId === fileId).length} />
      </>
    );
  const shared: PickerShared = {
    teamName,
    citeAside: (source) => citeColumn(source.file.id, source.file.missing, source.title, () => setCiting({ source })),
    groupFileAside: (file, title, group) => citeColumn(file.id, file.missing, title, () => setGroupCiting({ ...group, fileId: file.id })),
  };
  const newSource = draft.newSource;

  return (
    <>
      <Segmented<TaskSourceMode>
        name={modeName}
        label="Cách chọn nguồn"
        options={[
          ['file', 'Tệp riêng'],
          ['source', 'Nguồn riêng lẻ'],
          ['group', 'Tổ hợp nguồn'],
        ]}
        value={draft.mode}
        onChange={(mode) => onChange({ ...draft, mode })}
        fill
      />
      {draft.mode === 'source' ? (
        <SourcePicker
          {...props}
          pick={pick}
          shared={shared}
          newSourceAside={newSource && citeColumn(NEW_SOURCE_FILE_ID, false, newSource.sourceInput.title, () => setCiting({ newSource }))}
        />
      ) : draft.mode === 'group' ? (
        <GroupPicker {...props} sources={pick.sources} shared={shared} />
      ) : (
        <FilePicker draft={draft} onChange={onChange} canAdd={pick.canAdd} citeColumn={citeColumn} citeDraftOf={citeDraftOf} citeScope={citeScope} />
      )}

      <SourceFilePreview
        target={
          citing && 'source' in citing
            ? { sourceId: citing.source.id, file: citing.source.file, cites: { ...citeScope, startAdding: true, draft: citeDraftOf(citing.source.id, citing.source.file.id) } }
            : null
        }
        onClose={() => setCiting(null)}
      />
      <FilePreview
        file={citing && 'newSource' in citing ? newFilePreview(citing.newSource.file) : null}
        transcript={
          citing && 'newSource' in citing ? { text: citing.newSource.sourceInput.transcript || null, canEdit: false, save: async () => undefined, remove: async () => undefined } : undefined
        }
        cites={{ ...(teamId ? { teamId } : {}), startAdding: true, draft: citeDraftOf(NEW_SOURCE_ID, NEW_SOURCE_FILE_ID) }}
        onClose={() => setCiting(null)}
      />
      <GroupFilePreview
        target={
          groupCiting && {
            ...groupCiting,
            cites: {
              ...citeScope,
              startAdding: true,
              draft: draft.cites
                ? {
                    title: taskTitle.trim() || (taskId ? `Công việc #${taskId}` : 'Việc mới'),
                    taskId: taskId ?? null,
                    fileId: groupCiting.fileId,
                    cites: draft.cites,
                    onChange: (cites: Cite[]) => onChange({ ...draft, cites }),
                  }
                : undefined,
            },
          }
        }
        onClose={() => setGroupCiting(null)}
      />
    </>
  );
}

/**
 * Ô tìm của một danh sách chọn (Enter không gửi form).
 * @param value     chữ đang gõ
 * @param onChange  gọi với chữ mới
 * @param label     tên ô, vd "Tìm nguồn"
 * @param placeholder  chữ mờ
 * @returns         SearchField
 */
function PickSearch({ value, onChange, label, placeholder }: { value: string; onChange: (value: string) => void; label: string; placeholder: string }) {
  return (
    <SearchField
      value={value}
      onValueChange={onChange}
      placeholder={placeholder}
      aria-label={label}
      autoComplete="off"
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.preventDefault();
      }}
    />
  );
}

/**
 * Nguồn riêng lẻ: chọn một nguồn, hoặc thêm nguồn mới.
 * @param props  xem TaskSourceFieldProps; pick: nguồn chọn được; shared: phần chung; newSourceAside: cột cuối của nguồn mới
 * @returns      ô tìm, danh sách chọn, nút + Thêm nguồn, hộp Thêm nguồn
 */
function SourcePicker({
  pick,
  shared,
  newSourceAside,
  teamId,
  taskTitle,
  current = [],
  draft,
  onChange,
}: TaskSourceFieldProps & { pick: NonNullable<ReturnType<typeof useSourcePick>['data']>; shared: PickerShared; newSourceAside: ReactNode }) {
  const name = useId();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  // Thứ tự lúc mở: nguồn đang chọn lên đầu (không đổi khi chọn nguồn khác, như bản mẫu)
  const [firstId] = useState(draft.picked);

  // Nguồn đang gắn mà không còn ở danh sách chọn được (nhóm đã thôi được chia sẻ): vẫn hiện để giữ
  const missing: SourceChoice[] = current.filter((source) => !pick.sources.some((one) => one.id === source.id));
  const choices = [...missing, ...pick.sources].sort((first, second) => Number(second.id === firstId) - Number(first.id === firstId));
  const words = normalizeText(query.trim());
  const matches = (title: string, type: SourceSummary['type']) => normalizeText(`${title} ${SOURCE_TYPE_LABEL[type]}`).includes(words);
  const newSource = draft.newSource;
  const newType = newSource && sourceTypeOf(newFileInfo(newSource.file).name);
  const shown = choices.filter((source) => matches(source.title, source.type));
  const showsNew = !!newSource && !!newType && matches(newSource.sourceInput.title, newType);

  return (
    <>
      <ChoiceList
        label="Nguồn"
        hideLabel
        scroll
        hint="Chọn một nguồn. Cần nhiều nguồn thì chọn Tổ hợp nguồn."
        before={<PickSearch value={query} onChange={setQuery} label="Tìm nguồn" placeholder="Tìm nguồn theo tên…" />}
        after={
          pick.canAdd && (
            <div>
              <Button onClick={() => setAdding(true)}>+ Thêm nguồn</Button>
            </div>
          )
        }
      >
        {showsNew && (
          <ChoiceOption
            type="radio"
            name={name}
            value={NEW_SOURCE_ID}
            title={newSource.sourceInput.title.trim()}
            description={`${SOURCE_TYPE_LABEL[newType]} · ${formatDateTime(newSource.sourceInput.date)}`}
            tag="Mới"
            aside={draft.picked === NEW_SOURCE_ID && newSourceAside}
            checked={draft.picked === NEW_SOURCE_ID}
            onChange={() => onChange({ ...draft, picked: NEW_SOURCE_ID })}
          />
        )}
        {shown.map((source) => (
          <ChoiceOption
            key={source.id}
            type="radio"
            name={name}
            value={source.id}
            title={source.title}
            description={`${SOURCE_TYPE_LABEL[source.type]} · ${formatDateTime(source.date)}${pickTeamNote(source.team, !teamId)}`}
            note={<FileStateBadge file={source.file} />}
            aside={draft.picked === source.id && shared.citeAside(source)}
            checked={draft.picked === source.id}
            onChange={() => onChange({ ...draft, picked: source.id, files: { ...draft.files, [source.id]: source.file.id } })}
          />
        ))}
        {!shown.length && !showsNew && <ChoiceEmpty>{choices.length || newSource ? 'Không có nguồn nào khớp.' : 'Chưa có nguồn nào.'}</ChoiceEmpty>}
      </ChoiceList>

      <SourceFormDialog
        target={
          adding
            ? { kind: 'add', teamId, locked: { teamName: shared.teamName, hint: SOURCE_MESSAGES.fromTaskHint, title: query.trim() || SOURCE_MESSAGES.fromTaskTitle(taskTitle.trim()) } }
            : null
        }
        onClose={() => setAdding(false)}
        onSubmit={(sourceInput, placement, file, tagChanges) => {
          onChange({ ...draft, picked: NEW_SOURCE_ID, newSource: { sourceInput: { ...sourceInput, ...placement }, file: file!, tagChanges } });
          setQuery('');
        }}
      />
    </>
  );
}

/** Phần của SourceField mà thẻ Tệp riêng dùng lại: cột + Thêm đoạn trích, đoạn trích nháp, giới hạn Trình Preview. */
interface FilePickerProps {
  draft: TaskSourceDraft;
  onChange: (draft: TaskSourceDraft) => void;
  /** có Thêm, sửa nguồn ở nhóm của việc: chọn được tệp mới */
  canAdd: boolean;
  citeColumn: (fileId: string, missing: boolean, title: string, open: () => void) => ReactNode;
  citeDraftOf: (sourceId: string, fileId: string) => CiteDraft | undefined;
  citeScope: { taskId?: number; teamId?: string };
}

/**
 * Tệp riêng: một tệp của riêng việc (docs 06 mục Tệp riêng của việc); chọn từ máy hoặc Google Drive, chọn tệp khác là thay; tệp sai định dạng, quá cỡ thì báo.
 * @param props  xem FilePickerProps
 * @returns      nút Từ máy / Google Drive, ô chọn tệp, dòng tệp kèm + Thêm đoạn trích, Trình Preview
 */
function FilePicker({ draft, onChange, canAdd, citeColumn, citeDraftOf, citeScope }: FilePickerProps) {
  const fromName = useId();
  const [fileFrom, setFileFrom] = useState<'device' | 'drive'>(draft.keptFile?.drive ? 'drive' : 'device');
  const [error, setError] = useState<string | undefined>();
  const [previewing, setPreviewing] = useState(false);
  const { newFile, keptFile } = draft;
  const shownFile = newFile ? newFilePreview(newFile) : keptFile;
  const fileId = newFile ? NEW_TASK_FILE_ID : keptFile?.id;

  /**
   * Chọn tệp (từ máy hoặc Drive): thay tệp đang có; sai định dạng, quá cỡ thì báo, giữ tệp đang có.
   * @param chosen  tệp vừa chọn
   */
  function pickFile(chosen: NewSourceFile) {
    const fileError = sourceFileError(newFileInfo(chosen));
    setError(fileError);
    if (!fileError) onChange({ ...draft, newFile: chosen, keptFile: null });
  }

  return (
    <Field label="Tệp riêng" hideLabel hint="Mỗi việc một tệp riêng. Cần nhiều tệp thì chọn Tổ hợp nguồn." error={error} tag="div">
      {canAdd && (
        <>
          <Segmented
            name={fromName}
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
            <FileDropZone accept={SOURCE_FILE_ACCEPT} hint={SOURCE_FILE_HINT} multiple={false} invalid={!!error} onFiles={(chosen) => pickFile({ kind: 'upload', upload: chosen[0]! })} />
          ) : (
            <DriveFilePane onPick={(picked) => pickFile({ kind: 'drive', picked })} />
          )}
        </>
      )}
      {shownFile && fileId ? (
        <>
          <FileList label="Tệp riêng của việc">
            <FileRow file={shownFile} onOpen={() => setPreviewing(true)} onRemove={() => onChange({ ...draft, newFile: null, keptFile: null })} />
          </FileList>
          <div>{citeColumn(fileId, !!keptFile?.missing, shownFile.name, () => setPreviewing(true))}</div>
        </>
      ) : (
        !canAdd && <ChoiceEmpty>Chưa có tệp riêng.</ChoiceEmpty>
      )}

      <FilePreview
        file={previewing ? shownFile : null}
        cites={fileId ? { ...(newFile ? {} : citeScope), startAdding: true, draft: citeDraftOf(fileId, fileId) } : undefined}
        onClose={() => setPreviewing(false)}
      />
    </Field>
  );
}

/** Một tổ hợp ở danh sách chọn: tổ hợp chọn được, tổ hợp đang có (sửa việc, không còn ở danh sách), hoặc tổ hợp mới chưa lưu. */
interface GroupChoice {
  id: string;
  title: string;
  description: string;
  /** nhãn Mất tệp / Tệp đã sửa; tổ hợp mới: null */
  summary: SourceGroupFiles | null;
  isNew: boolean;
}

/** Một dòng ở danh sách nguồn, tệp riêng của tổ hợp đang chọn. */
interface GroupMember {
  key: string;
  title: string;
  description: string;
  file: Pick<SourceFile, 'missing' | 'changedAt'> | null;
  /** nguồn đã lưu: có + Thêm đoạn trích */
  source: SourceChoice | null;
  /** tệp riêng đã lưu: có + Thêm đoạn trích */
  privateFile?: SourceFile;
}

/**
 * Dòng phụ của một tổ hợp: "Tổ hợp · N nguồn · K tệp riêng", việc cá nhân thêm nhóm (grpChoice của bản mẫu).
 * @param sourceCount  số nguồn
 * @param fileCount    số tệp riêng
 * @param teamNote     phần nhóm (pickTeamNote)
 * @returns            chữ
 */
const groupDescription = (sourceCount: number, fileCount: number, teamNote = '') => `Tổ hợp · ${sourceCount} nguồn${fileCount ? ` · ${fileCount} tệp riêng` : ''}${teamNote}`;

/**
 * Dòng của một nguồn đã lưu trong tổ hợp: loại · chủ thể · ngày ban hành.
 * @param source  nguồn
 * @returns       dòng
 */
const sourceMember = (source: SourceChoice & { issuer?: string }): GroupMember => ({
  key: source.id,
  title: source.title,
  description: `${SOURCE_TYPE_LABEL[source.type]} · ${source.issuer ? `${source.issuer} · ` : ''}${formatDateTime(source.date)}`,
  file: source.file,
  source,
});

/**
 * Dòng của một tệp riêng.
 * @param file  tệp riêng (đã lưu, hoặc tệp mới chưa lưu)
 * @param key   khóa dòng
 * @returns     dòng
 */
const fileMember = (file: { name: string } & Partial<SourceFile>, key: string): GroupMember => ({
  key,
  title: file.name,
  description: `${SOURCE_TYPE_LABEL[sourceTypeOf(file.name) ?? 'text']} · Tệp riêng của tổ hợp`,
  file: file.missing === undefined ? null : { missing: file.missing, changedAt: file.changedAt ?? null },
  source: null,
  privateFile: file.id ? (file as SourceFile) : undefined,
});

/**
 * Tổ hợp nguồn: chọn một tổ hợp (nguồn, tệp riêng hiện bên dưới), hoặc tạo tổ hợp mới.
 * @param props  xem TaskSourceFieldProps; sources: nguồn chọn được (tên nguồn đã có của tổ hợp mới); shared: phần chung
 * @returns      ô tìm, danh sách chọn, nguồn của tổ hợp, nút + Tạo tổ hợp, hộp Thêm tổ hợp
 */
function GroupPicker({
  sources,
  shared,
  teamId,
  taskTitle,
  current = [],
  currentGroup = null,
  draft,
  onChange,
}: TaskSourceFieldProps & { sources: readonly SourceSummary[]; shared: PickerShared }) {
  const name = useId();
  const groupPick = useSourceGroupPick(teamId).data;
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  // Thứ tự lúc mở: tổ hợp đang chọn lên đầu, còn lại mới tạo trước (máy chủ đã xếp)
  const [firstId] = useState(draft.pickedGroup);

  // Các lựa chọn: tổ hợp mới, tổ hợp đang có mà không còn ở danh sách, tổ hợp chọn được
  const groups = groupPick?.groups ?? [];
  const newGroup = draft.newGroup;
  const choices: GroupChoice[] = [
    ...(newGroup
      ? [
          {
            id: NEW_GROUP_ID,
            title: newGroup.groupInput.title.trim(),
            description: groupDescription(newGroup.groupInput.sourceIds.length + newGroup.newSources.length, newGroup.files.length),
            summary: null,
            isNew: true,
          },
        ]
      : []),
    ...(currentGroup && !groups.some((group) => group.id === currentGroup.id)
      ? [
          {
            id: currentGroup.id,
            title: currentGroup.title,
            description: groupDescription(currentGroup.sourceCount, currentGroup.files.length),
            summary: { files: currentGroup.files, sources: current },
            isNew: false,
          },
        ]
      : []),
    ...[...groups]
      .sort((first, second) => Number(second.id === firstId) - Number(first.id === firstId))
      .map((group) => ({
        id: group.id,
        title: group.title,
        description: groupDescription(group.sources.length, group.files.length, pickTeamNote(group.team, !teamId)),
        summary: group,
        isNew: false,
      })),
  ];
  const words = normalizeText(query.trim());
  const shown = choices.filter((choice) => normalizeText(choice.title).includes(words));

  /**
   * Chọn một tổ hợp đã lưu: ghi các nguồn của tổ hợp (lọc đoạn trích nháp) và tệp gốc của chúng.
   * @param groupId  id tổ hợp
   */
  function choose(groupId: string) {
    const group = groups.find((one) => one.id === groupId);
    const members: readonly { id: string; file: SourceFile }[] = group ? group.sources : current;
    onChange({
      ...draft,
      pickedGroup: groupId,
      groupSourceIds: members.map((source) => source.id),
      groupFileIds: (group?.files ?? currentGroup?.files ?? []).map((file) => file.id),
      files: { ...draft.files, ...Object.fromEntries(members.map((source) => [source.id, source.file.id])) },
    });
  }

  // Nguồn, tệp riêng của tổ hợp đang chọn
  const picked = draft.pickedGroup;
  const pickedGroup = groups.find((group) => group.id === picked);
  const pickedFiles = pickedGroup?.files ?? (picked && picked === currentGroup?.id ? currentGroup.files : []);
  const pickedSources = pickedGroup?.sources ?? (picked && picked === currentGroup?.id ? current : null);
  const previewGroup: PreviewGroup | null = picked && pickedSources ? { groupId: picked, files: groupPreviewFiles(pickedSources, pickedFiles) } : null;
  const members: GroupMember[] =
    picked === NEW_GROUP_ID && newGroup
      ? [
          ...newGroup.groupInput.sourceIds.flatMap((sourceId) => sources.filter((source) => source.id === sourceId).map(sourceMember)),
          ...newGroup.newSources.map(({ draft: sourceDraft }, index) => ({
            key: `new:${index}`,
            title: sourceDraft.sourceInput.title.trim(),
            description: newSourceDescription(sourceDraft),
            file: null,
            source: null,
          })),
          ...newGroup.files.map((file, index) => fileMember(newFileInfo(file), `newfile:${index}`)),
        ]
      : pickedGroup
        ? [...pickedGroup.sources.map(sourceMember), ...pickedGroup.files.map((file) => fileMember(file, file.id))]
        : picked && picked === currentGroup?.id
          ? [...current.map(sourceMember), ...currentGroup.files.map((file) => fileMember(file, file.id))]
          : [];

  /**
   * Cột + Thêm đoạn trích của một dòng: tổ hợp đã lưu mở Trình Preview của tổ hợp; nguồn của tổ hợp mới: Trình Preview riêng nguồn đó.
   * @param member  dòng nguồn / tệp riêng
   * @returns       nút và số; tệp mới chưa lưu: không có
   */
  const memberAside = (member: GroupMember) => {
    const file = member.source?.file ?? member.privateFile;
    if (previewGroup && file) return shared.groupFileAside(file, member.title, previewGroup);
    return member.source && shared.citeAside(member.source);
  };

  return (
    <>
      <ChoiceList
        label="Tổ hợp nguồn"
        hideLabel
        scroll
        hint="Chọn một tổ hợp; nguồn và tệp riêng của tổ hợp hiện bên dưới."
        before={<PickSearch value={query} onChange={setQuery} label="Tìm tổ hợp" placeholder="Tìm tổ hợp theo tên…" />}
        after={
          <>
            {members.length > 0 && (
              <ChoiceRows label="Nguồn của tổ hợp">
                {members.map((member) => (
                  <ChoiceRow
                    key={member.key}
                    title={member.title}
                    description={member.description}
                    note={member.file && <FileStateBadge file={member.file} />}
                    aside={memberAside(member)}
                  />
                ))}
              </ChoiceRows>
            )}
            {groupPick?.canAdd && (
              <div>
                <Button onClick={() => setAdding(true)}>+ Tạo tổ hợp</Button>
              </div>
            )}
          </>
        }
      >
        {shown.map((choice) => (
          <ChoiceOption
            key={choice.id}
            type="radio"
            name={name}
            value={choice.id}
            title={choice.title}
            description={choice.description}
            note={choice.summary && <GroupFileNotes group={choice.summary} />}
            tag={choice.isNew ? 'Mới' : undefined}
            checked={picked === choice.id}
            onChange={() => (choice.isNew ? onChange({ ...draft, pickedGroup: NEW_GROUP_ID, groupSourceIds: [], groupFileIds: [] }) : choose(choice.id))}
          />
        ))}
        {!shown.length && <ChoiceEmpty>{groupPick ? (choices.length ? 'Không có tổ hợp nào khớp.' : 'Chưa có tổ hợp nào.') : 'Đang tải tổ hợp…'}</ChoiceEmpty>}
      </ChoiceList>

      <SourceGroupFormDialog
        target={
          adding
            ? {
                kind: 'add',
                teamId,
                locked: { teamName: shared.teamName, hint: SOURCE_GROUP_MESSAGES.fromTaskHint, title: query.trim() || SOURCE_GROUP_MESSAGES.fromTaskTitle(taskTitle.trim()) },
              }
            : null
        }
        onClose={() => setAdding(false)}
        onSubmit={(result) => {
          onChange({ ...draft, pickedGroup: NEW_GROUP_ID, newGroup: result, groupSourceIds: [], groupFileIds: [] });
          setQuery('');
        }}
      />
    </>
  );
}
