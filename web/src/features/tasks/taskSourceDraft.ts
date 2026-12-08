/* Ô Nguồn của form việc (thêm, sửa việc): nguồn đang chọn, nguồn mới thêm trong form (chưa lưu), đoạn trích nháp (việc Đang soạn),
   đổi ra danh sách nguồn, đoạn trích gửi lên máy chủ.
   Nguồn mới thêm trong form lưu cùng lúc với việc (thêm việc: ngay khi bấm Thêm; sửa việc: hết 10 giây hoàn tác), hủy form việc thì không thêm.
   Đoạn trích nháp lưu ngay sau khi lưu việc; chỉ giữ đoạn thuộc tệp gốc của các nguồn việc sẽ gắn. */
import type { Cite, CreateSourceRequest, SourceDetail, TaskCiteInput } from '@qlcv/shared';
import { DRAFT_CITE_PREFIX } from '../file-preview/useCitePreview';

/** Nguồn thêm trong form việc, chưa lưu: các ô của hộp Thêm nguồn (Thuộc nhóm: nhóm của việc), tệp gốc. */
export interface NewTaskSource {
  sourceInput: CreateSourceRequest;
  file: File;
}

/** Giá trị của lựa chọn "nguồn mới" ở ô Nguồn. */
export const NEW_SOURCE_ID = '_new';

/** Id tạm của tệp gốc của nguồn mới (đoạn trích nháp trích từ nguồn mới); lưu nguồn xong thì đổi sang id thật. */
export const NEW_SOURCE_FILE_ID = '_new';

/** Ô Nguồn: nguồn đang chọn (nguồn mới: NEW_SOURCE_ID; chưa chọn: null), nguồn mới, các nguồn việc đang gắn (sửa việc), đoạn trích nháp. */
export interface TaskSourceDraft {
  picked: string | null;
  newSource: NewTaskSource | null;
  original: readonly string[];
  /** tệp gốc của các nguồn đã biết (đang gắn, đã chọn): id nguồn → id tệp */
  files: Readonly<Record<string, string>>;
  /** đoạn trích nháp, mọi tệp; sửa việc chưa tải xong đoạn đã lưu: null (không gửi, để không xóa nhầm) */
  cites: readonly Cite[] | null;
}

/**
 * Ô Nguồn lúc mở form.
 * @param sources  các nguồn việc đang gắn (sửa việc), hoặc nguồn chọn sẵn (thêm việc từ trang nguồn): id, id tệp gốc (chưa biết: null); không có: []
 * @param cites    đoạn trích đã lưu (sửa việc; chưa tải: null); thêm việc: []
 * @returns        chọn sẵn nguồn đầu
 */
export function taskSourceDraftOf(sources: readonly { id: string; fileId: string | null }[], cites: readonly Cite[] | null): TaskSourceDraft {
  return {
    picked: sources[0]?.id ?? null,
    newSource: null,
    original: sources.map((source) => source.id),
    files: Object.fromEntries(sources.flatMap((source) => (source.fileId ? [[source.id, source.fileId]] : []))),
    cites,
  };
}

/** Nguồn đã lưu của form: id các nguồn gửi lên máy chủ, tệp gốc của nguồn mới (không có: null). */
export interface SavedTaskSources {
  sourceIds: string[];
  newFileId: string | null;
}

/**
 * Các nguồn gửi lên máy chủ. Form chọn một nguồn: vẫn chọn nguồn đầu đang gắn thì giữ đủ các nguồn đang gắn (việc thuộc tổ hợp, 6g); nguồn mới thì lưu nguồn trước.
 * @param draft         ô Nguồn
 * @param createSource  lưu nguồn mới, trả về nguồn vừa lưu
 * @returns             id các nguồn, tệp gốc của nguồn mới
 */
export async function saveTaskSources(draft: TaskSourceDraft, createSource: (newSource: NewTaskSource) => Promise<SourceDetail>): Promise<SavedTaskSources> {
  if (draft.picked === NEW_SOURCE_ID && draft.newSource) {
    const created = await createSource(draft.newSource);
    return { sourceIds: [created.id], newFileId: created.file.id };
  }
  if (!draft.picked) return { sourceIds: [], newFileId: null };
  return { sourceIds: draft.picked === draft.original[0] ? [...draft.original] : [draft.picked], newFileId: null };
}

/**
 * Đoạn trích gửi lên máy chủ sau khi lưu việc: chỉ đoạn thuộc tệp gốc của các nguồn việc gắn; đoạn của nguồn mới đổi sang id tệp thật; đoạn mới không có id.
 * @param draft  ô Nguồn
 * @param saved  nguồn đã lưu
 * @returns      đoạn trích; không gửi (chưa tải xong đoạn đã lưu): null
 */
export function taskCiteInputsOf(draft: TaskSourceDraft, saved: SavedTaskSources): TaskCiteInput[] | null {
  if (!draft.cites) return null;
  const fileIds = new Set(saved.sourceIds.map((sourceId) => draft.files[sourceId]).filter(Boolean));
  if (saved.newFileId) fileIds.add(NEW_SOURCE_FILE_ID);
  return draft.cites
    .filter((cite) => fileIds.has(cite.fileId))
    .map((cite) => ({
      id: cite.id.startsWith(DRAFT_CITE_PREFIX) ? null : cite.id,
      fileId: cite.fileId === NEW_SOURCE_FILE_ID ? saved.newFileId! : cite.fileId,
      place: cite.place,
      text: cite.text,
    }));
}

/**
 * Ô Nguồn sau khi lưu nguồn mà thêm việc lỗi: chọn sẵn nguồn vừa lưu (bấm Thêm lại không lưu nguồn lần nữa), đoạn trích của nguồn mới đổi sang tệp thật.
 * @param draft  ô Nguồn
 * @param saved  nguồn đã lưu
 * @returns      ô Nguồn mới
 */
export function taskSourceDraftAfterSave(draft: TaskSourceDraft, saved: SavedTaskSources): TaskSourceDraft {
  const newFileId = saved.newFileId;
  if (!newFileId) return { ...draft, original: saved.sourceIds };
  const createdId = saved.sourceIds[0]!;
  return {
    picked: createdId,
    newSource: null,
    original: saved.sourceIds,
    files: { ...draft.files, [createdId]: newFileId },
    cites: draft.cites && draft.cites.map((cite) => (cite.fileId === NEW_SOURCE_FILE_ID ? { ...cite, fileId: newFileId } : cite)),
  };
}
