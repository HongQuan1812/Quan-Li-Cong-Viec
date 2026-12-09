/* Ô Nguồn của form việc (srcPickBody, bindSrcPicker của bản mẫu; docs 04, 06): tìm nguồn theo tên, loại; chọn một nguồn (nút tròn);
   + Thêm nguồn (có Thêm, sửa nguồn ở nhóm của việc) mở hộp Thêm nguồn khóa Thuộc nhóm theo nhóm của việc, tên lấy từ ô tìm hoặc theo tên việc;
   nguồn mới hiện đầu danh sách, chọn sẵn, nhãn Mới. Việc cá nhân: dòng phụ ghi nhóm của nguồn. Lúc mở: nguồn đang chọn lên đầu, còn lại ngày ban hành mới trước.
   Nguồn đang chọn: nút + Thêm đoạn trích (Mất tệp: khóa) mở Trình Preview ở chế độ Thêm cho việc Đang soạn, số đoạn trích nháp bên dưới;
   đoạn trích chỉ ghi vào form, lưu cùng việc. Chọn tổ hợp nguồn: 6g. */
import { useId, useState } from 'react';
import {
  SOURCE_MESSAGES,
  SOURCE_TYPE_LABEL,
  formatDateTime,
  normalizeText,
  sourceTypeOf,
  type Cite,
  type SourceFile,
  type SourceSummary,
  type TaskSource,
} from '@qlcv/shared';
import { useSourcePick } from '../../api/sources';
import { useMyTeams } from '../../api/teams';
import { Button } from '../../components/Button';
import { ChoiceEmpty, ChoiceList, ChoiceOption } from '../../components/ChoiceList';
import { FieldGroup } from '../../components/FieldGroup';
import { SearchField } from '../../components/table/SearchField';
import { FilePreview } from '../file-preview/FilePreview';
import type { CiteDraft } from '../file-preview/useCitePreview';
import { FileStateBadge } from '../files/FileRow';
import { AddCiteButton, CiteCount } from '../sources/SourceCites';
import { SourceFilePreview } from '../sources/SourceFilePreview';
import { SourceFormDialog } from '../sources/SourceFormDialog';
import { NEW_SOURCE_FILE_ID, NEW_SOURCE_ID, type TaskSourceDraft } from './taskSourceDraft';

interface TaskSourceFieldProps {
  /** nhóm của việc; việc cá nhân: null */
  teamId: string | null;
  /** tên việc đang gõ: tên mặc định của nguồn mới, tên việc Đang soạn ở Trình Preview */
  taskTitle: string;
  /** sửa việc: id việc (Trình Preview giới hạn nhóm của việc, dùng đoạn trích nháp thay đoạn đã lưu); thêm việc: bỏ trống */
  taskId?: number;
  /** sửa việc: các nguồn đang gắn (vẫn hiện dù nhóm đã thôi được chia sẻ) */
  current?: readonly TaskSource[];
  draft: TaskSourceDraft;
  onChange: (draft: TaskSourceDraft) => void;
}

/** Một nguồn ở danh sách chọn: tên, loại, ngày ban hành, nhóm (việc cá nhân), tệp gốc. */
type SourceChoice = Pick<SourceSummary, 'id' | 'title' | 'type' | 'date'> & { team?: SourceSummary['team']; file: SourceFile };

/** Tệp đang mở ở Trình Preview: nguồn đã lưu, hoặc nguồn mới chưa lưu (xem tệp trong trình duyệt). */
type CitePreviewTarget = { source: SourceChoice } | { newSource: NonNullable<TaskSourceDraft['newSource']> };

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
    <FieldGroup title="Nguồn">
      <SourcePicker {...props} pick={pick} />
    </FieldGroup>
  );
}

/**
 * Ô Nguồn.
 * @param props  xem TaskSourceFieldProps; pick: nguồn chọn được
 * @returns      ô tìm, danh sách chọn, nút + Thêm nguồn, hộp Thêm nguồn
 */
function SourcePicker({ pick, teamId, taskTitle, taskId, current = [], draft, onChange }: TaskSourceFieldProps & { pick: NonNullable<ReturnType<typeof useSourcePick>['data']> }) {
  const name = useId();
  // Tên nhóm của việc ở ô Thuộc nhóm (khóa) của hộp Thêm nguồn
  const myTeams = useMyTeams().data;
  const teamName = (teamId && myTeams?.find((team) => team.id === teamId)?.name) || SOURCE_MESSAGES.personalTeam;
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [citing, setCiting] = useState<CitePreviewTarget | null>(null);
  // Thứ tự lúc mở: nguồn đang chọn lên đầu (không đổi khi chọn nguồn khác, như bản mẫu)
  const [firstId] = useState(draft.picked);

  // Nguồn đang gắn mà không còn ở danh sách chọn được (nhóm đã thôi được chia sẻ): vẫn hiện để giữ
  const missing: SourceChoice[] = current.filter((source) => !pick.sources.some((one) => one.id === source.id));
  const choices = [...missing, ...pick.sources].sort((first, second) => Number(second.id === firstId) - Number(first.id === firstId));
  const words = normalizeText(query.trim());
  const matches = (title: string, type: SourceSummary['type']) => normalizeText(`${title} ${SOURCE_TYPE_LABEL[type]}`).includes(words);
  const newSource = draft.newSource;
  const newType = newSource && sourceTypeOf(newSource.file.name);
  const shown = choices.filter((source) => matches(source.title, source.type));
  const showsNew = !!newSource && !!newType && matches(newSource.sourceInput.title, newType);

  /**
   * Dòng phụ của một nguồn: loại · ngày ban hành; việc cá nhân thêm nhóm của nguồn (pickTeamNote của bản mẫu).
   * @param source  nguồn
   * @returns       chữ
   */
  const descriptionOf = (source: SourceChoice) => {
    const team = !teamId && source.team ? ` · ${source.team.personal ? source.team.name : `Nhóm ${source.team.name}`}` : '';
    return `${SOURCE_TYPE_LABEL[source.type]} · ${formatDateTime(source.date)}${team}`;
  };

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
   * Cột cuối của nguồn đang chọn: + Thêm đoạn trích, số đoạn trích nháp trong tệp.
   * @param fileId   tệp gốc
   * @param missing  Mất tệp
   * @param title    tên nguồn
   * @param open     mở Trình Preview
   * @returns        nút và số; sửa việc chưa tải xong đoạn đã lưu: null
   */
  const citeAside = (fileId: string, missing: boolean, title: string, open: () => void) =>
    draft.cites && (
      <>
        <AddCiteButton missing={missing} label={`Thêm đoạn trích từ ${title}`} onClick={open} />
        <CiteCount count={draft.cites.filter((cite) => cite.fileId === fileId).length} />
      </>
    );

  return (
    <>
      <ChoiceList
        label="Nguồn"
        hideLabel
        scroll
        hint={pick.canAdd ? 'Chọn một nguồn, hoặc thêm nguồn mới.' : 'Chọn một nguồn.'}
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
            aside={draft.picked === NEW_SOURCE_ID && citeAside(NEW_SOURCE_FILE_ID, false, newSource.sourceInput.title, () => setCiting({ newSource }))}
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
            description={descriptionOf(source)}
            note={<FileStateBadge file={source.file} />}
            aside={draft.picked === source.id && citeAside(source.file.id, source.file.missing, source.title, () => setCiting({ source }))}
            checked={draft.picked === source.id}
            onChange={() => onChange({ ...draft, picked: source.id, files: { ...draft.files, [source.id]: source.file.id } })}
          />
        ))}
        {!shown.length && !showsNew && <ChoiceEmpty>{choices.length || newSource ? 'Không có nguồn nào khớp.' : 'Chưa có nguồn nào.'}</ChoiceEmpty>}
      </ChoiceList>

      <SourceFormDialog
        target={adding ? { kind: 'add', teamId, locked: { teamName, hint: SOURCE_MESSAGES.fromTaskHint, title: query.trim() || SOURCE_MESSAGES.fromTaskTitle(taskTitle.trim()) } } : null}
        onClose={() => setAdding(false)}
        onSubmit={(sourceInput, placement, file) => {
          onChange({ ...draft, picked: NEW_SOURCE_ID, newSource: { sourceInput: { ...sourceInput, ...placement }, file: file! } });
          setQuery('');
        }}
      />
      <SourceFilePreview
        target={
          citing && 'source' in citing
            ? {
                sourceId: citing.source.id,
                file: citing.source.file,
                cites: { ...(taskId ? { taskId } : teamId ? { teamId } : {}), startAdding: true, draft: citeDraftOf(citing.source.id, citing.source.file.id) },
              }
            : null
        }
        onClose={() => setCiting(null)}
      />
      <FilePreview
        file={citing && 'newSource' in citing ? { name: citing.newSource.file.name, size: citing.newSource.file.size, content: citing.newSource.file } : null}
        transcript={
          citing && 'newSource' in citing
            ? { text: citing.newSource.sourceInput.transcript || null, canEdit: false, save: async () => undefined, remove: async () => undefined }
            : undefined
        }
        cites={{ ...(teamId ? { teamId } : {}), startAdding: true, draft: citeDraftOf(NEW_SOURCE_ID, NEW_SOURCE_FILE_ID) }}
        onClose={() => setCiting(null)}
      />
    </>
  );
}
