/* Nhãn tình trạng tệp của tổ hợp (grpFileNote của bản mẫu; thẻ tổ hợp, ô chọn tổ hợp ở form việc): đỏ khi có tệp mất, vàng khi có tệp đã sửa;
   tính cả tệp riêng và tệp gốc của nguồn trong tổ hợp, vd "Mất 1 tệp riêng, 2 nguồn mất tệp". Di chuột: lí do của tệp đầu tiên. */
import { groupEditedFiles, groupFileNotes, groupLostFiles, type SourceGroupSummary } from '@qlcv/shared';
import { FileStateLabel, fileStateReason } from '../files/FileRow';

/**
 * Nhãn tình trạng tệp của tổ hợp; bình thường: không có gì.
 * @param group  tổ hợp (tệp riêng, nguồn)
 * @returns      các nhãn
 */
export function GroupFileNotes({ group }: { group: Pick<SourceGroupSummary, 'files' | 'sources'> }) {
  const notes = groupFileNotes(group);
  const lostFile = groupLostFiles(group).first;
  const editedFile = groupEditedFiles(group).first;
  return (
    <>
      {notes.lost && lostFile && (
        <FileStateLabel kind="lost" title={fileStateReason(lostFile)}>
          {notes.lost}
        </FileStateLabel>
      )}
      {notes.edited && editedFile && (
        <FileStateLabel kind="edited" title={fileStateReason(editedFile)}>
          {notes.edited}
        </FileStateLabel>
      )}
    </>
  );
}
