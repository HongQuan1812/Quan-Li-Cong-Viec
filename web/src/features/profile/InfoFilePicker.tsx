/* Ô chọn tệp của trường kiểu Tệp (filePick của bản mẫu, docs 08 mục Trường kiểu Tệp): khung kéo thả, dòng tệp (bấm tên để mở trình xem tệp, nút gỡ).
   Mỗi giá trị một tệp: chọn tệp khác thì thay tệp cũ. Tệp vừa chọn chỉ ở trình duyệt, bấm lưu mới gửi cùng giá trị / câu trả lời.
   Kiểm định dạng, dung lượng theo trường lúc chọn. Dùng ở trang Tôi (thêm trường, thêm / sửa giá trị) và hộp điền thông tin cho nhóm. */
import { infoFileAcceptAttribute, infoFileError, infoFileHint, type InfoFileRule } from '@qlcv/shared';
import { FileDropZone } from '../../components/FileDropZone';
import type { InfoFileChoice } from './infoFileChoice';
import { InfoFileRow } from './InfoFileView';

/** Thuộc tính của ô chọn tệp. */
interface InfoFilePickerProps {
  /** định dạng, dung lượng trường nhận */
  rule: InfoFileRule;
  /** tệp đang chọn: tệp đã lưu, hoặc tệp vừa chọn (chưa gửi); chưa có: null */
  file: InfoFileChoice | null;
  /** chọn / gỡ tệp */
  onChange: (file: InfoFileChoice | null) => void;
  /** báo lỗi (sai định dạng, quá cỡ); null = bỏ lỗi */
  onError: (message: string | null) => void;
  /** đang báo lỗi (viền đỏ) */
  invalid: boolean;
}

/**
 * Ô chọn tệp.
 * @param props  xem InfoFilePickerProps
 * @returns      khung kéo thả, dòng tệp, trình xem tệp
 */
export function InfoFilePicker({ rule, file, onChange, onError, invalid }: InfoFilePickerProps) {
  /**
   * Chọn / kéo thả tệp: kiểm theo trường; đúng thì thay tệp đang chọn.
   * @param chosen  các tệp vừa chọn (chỉ lấy tệp đầu)
   */
  function pick(chosen: FileList) {
    const picked = chosen[0];
    if (!picked) return;
    const error = infoFileError(rule, { name: picked.name, size: picked.size });
    onError(error);
    if (!error) onChange(picked);
  }

  return (
    <>
      <FileDropZone accept={infoFileAcceptAttribute(rule.accept)} hint={infoFileHint(rule)} multiple={false} invalid={invalid} onFiles={pick} />
      {file && <InfoFileRow file={file} onRemove={() => onChange(null)} />}
    </>
  );
}
