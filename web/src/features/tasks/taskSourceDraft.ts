/* Ô Nguồn của form việc (thêm, sửa việc), một trong ba: Nguồn riêng lẻ (nguồn đang chọn, nguồn mới thêm trong form), Tổ hợp nguồn (tổ hợp đang chọn,
   tổ hợp mới tạo trong form) hoặc Tệp riêng (tệp đang có, tệp mới chọn); đoạn trích nháp (việc Đang soạn); đổi ra nguồn / tổ hợp / tệp riêng, đoạn trích gửi lên máy chủ.
   Nguồn / tổ hợp mới thêm trong form lưu cùng lúc với việc (thêm việc: ngay khi bấm Thêm; sửa việc: hết 10 giây hoàn tác), hủy form việc thì không thêm;
   tệp riêng mới gửi kèm việc. Đoạn trích nháp lưu ngay sau khi lưu việc; chỉ giữ đoạn thuộc tệp của nguồn / tổ hợp / tệp riêng việc sẽ có. */
import type { Cite, SourceDetail, SourceFile, SourceGroupDetail, TaskCiteInput, TaskFileInput } from '@qlcv/shared';
import type { NewSourceDraft } from '../sources/SourceFormDialog';
import type { NewSourceFile } from '../sources/newSourceFile';
import type { SourceGroupFormResult } from '../source-groups/SourceGroupFormDialog';
import { DRAFT_CITE_PREFIX } from '../file-preview/useCitePreview';

/** Nguồn thêm trong form việc, chưa lưu (Thuộc nhóm: nhóm của việc). */
export type NewTaskSource = NewSourceDraft;

/** Giá trị của lựa chọn "nguồn mới" ở ô Nguồn. */
export const NEW_SOURCE_ID = '_new';

/** Giá trị của lựa chọn "tổ hợp mới" ở ô Nguồn, Tổ hợp nguồn. */
export const NEW_GROUP_ID = '_new';

/** Id tạm của tệp gốc của nguồn mới (đoạn trích nháp trích từ nguồn mới); lưu nguồn xong thì đổi sang id thật. */
export const NEW_SOURCE_FILE_ID = '_new';

/** Id tạm của tệp riêng mới của việc (đoạn trích nháp trích từ tệp mới); lưu việc xong thì đổi sang id thật. */
export const NEW_TASK_FILE_ID = '_newfile';

/** Cách chọn nguồn: Nguồn riêng lẻ / Tổ hợp nguồn / Tệp riêng. */
export type TaskSourceMode = 'source' | 'group' | 'file';

/**
 * Ô Nguồn: cách chọn; nguồn đang chọn (nguồn mới: NEW_SOURCE_ID; chưa chọn: null), nguồn mới; tổ hợp đang chọn (tổ hợp mới: NEW_GROUP_ID), tổ hợp mới,
 * các nguồn của tổ hợp đang chọn; tệp riêng (đang có, mới chọn); nguồn, tổ hợp việc đang có (sửa việc); đoạn trích nháp.
 */
export interface TaskSourceDraft {
  mode: TaskSourceMode;
  picked: string | null;
  newSource: NewTaskSource | null;
  pickedGroup: string | null;
  newGroup: SourceGroupFormResult | null;
  /** id các nguồn của tổ hợp đang chọn, theo thứ tự (để lọc đoạn trích nháp); tổ hợp mới: [] */
  groupSourceIds: readonly string[];
  /** id các tệp riêng của tổ hợp đang chọn (đoạn trích nháp từ tệp riêng); tổ hợp mới: [] */
  groupFileIds: readonly string[];
  /** thẻ Tệp riêng: tệp riêng việc đang có (sửa việc); gỡ hoặc chọn tệp khác: null */
  keptFile: SourceFile | null;
  /** thẻ Tệp riêng: tệp mới chọn (từ máy / Google Drive), gửi kèm việc; chưa chọn: null */
  newFile: NewSourceFile | null;
  original: readonly string[];
  originalGroup: string | null;
  /** tệp gốc của các nguồn đã biết (đang gắn, đã chọn, nguồn của tổ hợp đã chọn): id nguồn → id tệp */
  files: Readonly<Record<string, string>>;
  /** đoạn trích nháp, mọi tệp; sửa việc chưa tải xong đoạn đã lưu: null (không gửi, để không xóa nhầm) */
  cites: readonly Cite[] | null;
}

/**
 * Ô Nguồn lúc mở form.
 * @param sources  các nguồn việc đang gắn (sửa việc), hoặc nguồn chọn sẵn (thêm việc từ trang nguồn): id, id tệp gốc (chưa biết: null); không có: []
 * @param cites    đoạn trích đã lưu (sửa việc; chưa tải: null); thêm việc: []
 * @param group    tổ hợp của việc (sửa việc), hoặc tổ hợp chọn sẵn (thêm việc từ trang tổ hợp): id, id các tệp riêng; không có: null
 * @param file     tệp riêng của việc (sửa việc); không có: null
 * @returns        có tổ hợp: chọn sẵn tổ hợp; có tệp riêng: thẻ Tệp riêng; không: chọn sẵn nguồn đầu
 */
export function taskSourceDraftOf(
  sources: readonly { id: string; fileId: string | null }[],
  cites: readonly Cite[] | null,
  group: { id: string; fileIds: readonly string[] } | null = null,
  file: SourceFile | null = null,
): TaskSourceDraft {
  const groupId = group?.id ?? null;
  return {
    mode: groupId ? 'group' : file ? 'file' : 'source',
    picked: groupId ? null : (sources[0]?.id ?? null),
    newSource: null,
    pickedGroup: groupId,
    newGroup: null,
    groupSourceIds: groupId ? sources.map((source) => source.id) : [],
    groupFileIds: group?.fileIds ?? [],
    keptFile: file,
    newFile: null,
    original: sources.map((source) => source.id),
    originalGroup: groupId,
    files: Object.fromEntries(sources.flatMap((source) => (source.fileId ? [[source.id, source.fileId]] : []))),
    cites,
  };
}

/** Nguồn đã lưu của form: id các nguồn của việc, tổ hợp (không: null), tệp gốc của nguồn mới (không có: null); tệp riêng gửi kèm việc, tệp tải lên (không có: null). */
export interface SavedTaskSources {
  sourceIds: string[];
  groupId: string | null;
  newFileId: string | null;
  file: TaskFileInput | null;
  upload: File | null;
}

/**
 * Thẻ Tệp riêng gửi kèm việc: tệp mới (tải lên / Drive), giữ tệp đang có, hoặc không có.
 * @param draft  ô Nguồn
 * @returns      ô file của việc, tệp tải lên
 */
function taskFileOf(draft: TaskSourceDraft): Pick<SavedTaskSources, 'file' | 'upload'> {
  const { newFile, keptFile } = draft;
  if (newFile?.kind === 'upload') return { file: { kind: 'upload' }, upload: newFile.upload };
  if (newFile?.kind === 'drive') return { file: { kind: 'drive', drive: newFile.picked.choice }, upload: null };
  return { file: keptFile ? { kind: 'keep' } : null, upload: null };
}

/** Lưu nguồn mới, tổ hợp mới của form. */
export interface TaskSourceSavers {
  createSource: (newSource: NewTaskSource) => Promise<SourceDetail>;
  createGroup: (newGroup: SourceGroupFormResult) => Promise<SourceGroupDetail>;
}

/**
 * Nguồn, tổ hợp, tệp riêng gửi lên máy chủ (mỗi việc một trong ba, theo thẻ đang mở); nguồn / tổ hợp mới thì lưu trước, tệp riêng mới gửi kèm việc.
 * @param draft   ô Nguồn
 * @param savers  lưu nguồn mới, tổ hợp mới
 * @returns       id các nguồn, tổ hợp, tệp gốc của nguồn mới, tệp riêng
 */
export async function saveTaskSources(draft: TaskSourceDraft, savers: TaskSourceSavers): Promise<SavedTaskSources> {
  const none: SavedTaskSources = { sourceIds: [], groupId: null, newFileId: null, file: null, upload: null };
  if (draft.mode === 'file') return { ...none, ...taskFileOf(draft) };
  if (draft.mode === 'group') {
    if (draft.pickedGroup === NEW_GROUP_ID && draft.newGroup) {
      const created = await savers.createGroup(draft.newGroup);
      return { ...none, sourceIds: created.sources.map((source) => source.id), groupId: created.id };
    }
    return draft.pickedGroup ? { ...none, sourceIds: [...draft.groupSourceIds], groupId: draft.pickedGroup } : none;
  }
  if (draft.picked === NEW_SOURCE_ID && draft.newSource) {
    const created = await savers.createSource(draft.newSource);
    return { ...none, sourceIds: [created.id], newFileId: created.file.id };
  }
  return draft.picked ? { ...none, sourceIds: [draft.picked] } : none;
}

/**
 * Đoạn trích gửi lên máy chủ sau khi lưu việc: chỉ đoạn thuộc tệp gốc của các nguồn việc gắn, tệp riêng của tổ hợp, tệp riêng của việc;
 * đoạn của nguồn mới, tệp riêng mới đổi sang id tệp thật; đoạn mới không có id.
 * @param draft       ô Nguồn
 * @param saved       nguồn đã lưu
 * @param taskFileId  tệp riêng của việc sau khi lưu (máy chủ trả về); không có: null
 * @returns           đoạn trích; không gửi (chưa tải xong đoạn đã lưu): null
 */
export function taskCiteInputsOf(draft: TaskSourceDraft, saved: SavedTaskSources, taskFileId: string | null = null): TaskCiteInput[] | null {
  if (!draft.cites) return null;
  const fileIds = new Set(saved.sourceIds.map((sourceId) => draft.files[sourceId]).filter(Boolean));
  if (saved.newFileId) fileIds.add(NEW_SOURCE_FILE_ID);
  if (saved.groupId && saved.groupId === draft.pickedGroup) draft.groupFileIds.forEach((fileId) => fileIds.add(fileId));
  const fileIdOfNew = saved.file && saved.file.kind !== 'keep' ? taskFileId : null;
  if (saved.file?.kind === 'keep' && draft.keptFile) fileIds.add(draft.keptFile.id);
  if (fileIdOfNew) fileIds.add(NEW_TASK_FILE_ID);
  const realFileId = (fileId: string) => (fileId === NEW_SOURCE_FILE_ID ? saved.newFileId! : fileId === NEW_TASK_FILE_ID ? fileIdOfNew! : fileId);
  return draft.cites
    .filter((cite) => fileIds.has(cite.fileId))
    .map((cite) => ({ id: cite.id.startsWith(DRAFT_CITE_PREFIX) ? null : cite.id, fileId: realFileId(cite.fileId), place: cite.place, text: cite.text }));
}

/**
 * Ô Nguồn sau khi lưu nguồn / tổ hợp mà thêm việc lỗi: chọn sẵn nguồn / tổ hợp vừa lưu (bấm Thêm lại không lưu lần nữa), đoạn trích của nguồn mới đổi sang tệp thật.
 * @param draft  ô Nguồn
 * @param saved  nguồn đã lưu
 * @returns      ô Nguồn mới
 */
export function taskSourceDraftAfterSave(draft: TaskSourceDraft, saved: SavedTaskSources): TaskSourceDraft {
  if (saved.groupId) return { ...draft, pickedGroup: saved.groupId, newGroup: null, groupSourceIds: saved.sourceIds, groupFileIds: [] };
  const newFileId = saved.newFileId;
  if (!newFileId) return draft;
  const createdId = saved.sourceIds[0]!;
  return {
    ...draft,
    picked: createdId,
    newSource: null,
    files: { ...draft.files, [createdId]: newFileId },
    cites: draft.cites && draft.cites.map((cite) => (cite.fileId === NEW_SOURCE_FILE_ID ? { ...cite, fileId: newFileId } : cite)),
  };
}
