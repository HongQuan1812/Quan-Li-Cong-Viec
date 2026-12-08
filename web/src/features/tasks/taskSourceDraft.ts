/* Ô Nguồn của form việc (thêm, sửa việc): nguồn đang chọn, nguồn mới thêm trong form (chưa lưu), đổi ra danh sách nguồn gửi lên máy chủ.
   Nguồn mới thêm trong form lưu cùng lúc với việc (thêm việc: ngay khi bấm Thêm; sửa việc: hết 10 giây hoàn tác), hủy form việc thì không thêm. */
import type { CreateSourceRequest, SourceDetail } from '@qlcv/shared';

/** Nguồn thêm trong form việc, chưa lưu: các ô của hộp Thêm nguồn (Thuộc nhóm: nhóm của việc), tệp gốc. */
export interface NewTaskSource {
  sourceInput: CreateSourceRequest;
  file: File;
}

/** Giá trị của lựa chọn "nguồn mới" ở ô Nguồn. */
export const NEW_SOURCE_ID = '_new';

/** Ô Nguồn: nguồn đang chọn (nguồn mới: NEW_SOURCE_ID; chưa chọn: null), nguồn mới, các nguồn việc đang gắn (sửa việc). */
export interface TaskSourceDraft {
  picked: string | null;
  newSource: NewTaskSource | null;
  original: readonly string[];
}

/**
 * Ô Nguồn lúc mở form.
 * @param sourceIds  các nguồn việc đang gắn (sửa việc), hoặc nguồn chọn sẵn (thêm việc từ trang nguồn); không có: []
 * @returns          chọn sẵn nguồn đầu
 */
export const taskSourceDraftOf = (sourceIds: readonly string[]): TaskSourceDraft => ({ picked: sourceIds[0] ?? null, newSource: null, original: sourceIds });

/**
 * Các nguồn gửi lên máy chủ. Form chọn một nguồn: vẫn chọn nguồn đầu đang gắn thì giữ đủ các nguồn đang gắn (việc thuộc tổ hợp, 6g); nguồn mới thì lưu nguồn trước.
 * @param draft         ô Nguồn
 * @param createSource  lưu nguồn mới, trả về nguồn vừa lưu
 * @returns             id các nguồn
 */
export async function taskSourceIdsOf(draft: TaskSourceDraft, createSource: (newSource: NewTaskSource) => Promise<SourceDetail>): Promise<string[]> {
  if (draft.picked === NEW_SOURCE_ID && draft.newSource) return [(await createSource(draft.newSource)).id];
  if (!draft.picked) return [];
  return draft.picked === draft.original[0] ? [...draft.original] : [draft.picked];
}
