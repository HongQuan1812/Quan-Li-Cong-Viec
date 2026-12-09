/* Luật của tổ hợp (docs 06, mục Tổ hợp; mục Mất tệp, tệp đã sửa): nhãn tình trạng tệp của tổ hợp (thẻ tổ hợp, ô chọn tổ hợp ở form việc), số ở khung Thông tin chung. */
import type { SourceFile } from '../api-contract/files';

/** Phần của tổ hợp để đếm tệp: tệp riêng, tệp gốc của các nguồn (tổ hợp ở danh sách, tổ hợp của việc). */
export interface SourceGroupFiles {
  files: readonly SourceFile[];
  sources: readonly { file: SourceFile }[];
}

/** Tệp mất / đã sửa của tổ hợp: tính cả tệp riêng và tệp gốc của nguồn trong tổ hợp. */
export interface SourceGroupFileState {
  /** số tệp riêng mất / đã sửa */
  files: number;
  /** số nguồn mất tệp / đã sửa tệp (nguồn đã mất tệp không đếm lại ở đã sửa) */
  sources: number;
  /** tệp đầu tiên (tệp riêng trước) để ghi lí do khi di chuột; không có: null */
  first: SourceFile | null;
}

/** Tệp mất / đã sửa (Tệp đã sửa không tính tệp đã mất). */
const isLost = (file: SourceFile) => file.missing;
const isEdited = (file: SourceFile) => !file.missing && !!file.changedAt;

/**
 * Đếm tệp mất / đã sửa của tổ hợp.
 * @param group  tổ hợp (tệp riêng, nguồn)
 * @param test   tệp mất hay tệp đã sửa
 * @returns      số tệp riêng, số nguồn, tệp đầu tiên
 */
function fileStateOf(group: SourceGroupFiles, test: (file: SourceFile) => boolean): SourceGroupFileState {
  const files = group.files.filter(test);
  const sources = group.sources.filter((source) => test(source.file));
  return { files: files.length, sources: sources.length, first: files[0] ?? sources[0]?.file ?? null };
}

/**
 * Tệp mất của tổ hợp.
 * @param group  tổ hợp
 * @returns      số tệp riêng mất, số nguồn mất tệp, tệp đầu tiên
 */
export const groupLostFiles = (group: SourceGroupFiles) => fileStateOf(group, isLost);

/**
 * Tệp đã sửa của tổ hợp (nguồn đã mất tệp không đếm lại).
 * @param group  tổ hợp
 * @returns      số tệp riêng đã sửa, số nguồn đã sửa tệp, tệp đầu tiên
 */
export const groupEditedFiles = (group: SourceGroupFiles) => fileStateOf(group, isEdited);

/**
 * Chữ nhãn tình trạng tệp của tổ hợp (grpFileNote của bản mẫu).
 * @param group  tổ hợp
 * @returns      lost: "Mất 1 tệp riêng, 2 nguồn mất tệp" · edited: "1 tệp riêng đã sửa, 1 nguồn đã sửa tệp"; không có: null
 */
export function groupFileNotes(group: SourceGroupFiles): { lost: string | null; edited: string | null } {
  const lost = groupLostFiles(group);
  const edited = groupEditedFiles(group);
  const lostParts = [lost.files && `Mất ${lost.files} tệp riêng`, lost.sources && `${lost.sources} nguồn mất tệp`].filter(Boolean);
  const editedParts = [edited.files && `${edited.files} tệp riêng đã sửa`, edited.sources && `${edited.sources} nguồn đã sửa tệp`].filter(Boolean);
  return { lost: lostParts.join(', ') || null, edited: editedParts.join(', ') || null };
}

/**
 * Số ở khung Thông tin chung của trang tổ hợp (groupPage của bản mẫu).
 * @param group  tổ hợp
 * @returns      sources: "3, 1 mất tệp, 1 đã sửa tệp" · files: "2, mất 1, đã sửa 1"
 */
export function groupCountTexts(group: SourceGroupFiles): { sources: string; files: string } {
  const lost = groupLostFiles(group);
  const edited = groupEditedFiles(group);
  return {
    sources: [String(group.sources.length), lost.sources && `${lost.sources} mất tệp`, edited.sources && `${edited.sources} đã sửa tệp`].filter(Boolean).join(', '),
    files: [String(group.files.length), lost.files && `mất ${lost.files}`, edited.files && `đã sửa ${edited.files}`].filter(Boolean).join(', '),
  };
}
