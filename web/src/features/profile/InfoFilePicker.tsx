/* Ô chọn tệp của trường kiểu Tệp (filePick của bản mẫu, docs 08 mục Trường kiểu Tệp): khung kéo thả, chọn xong là tải lên máy chủ ngay,
   hiện dòng tệp (bấm tên để mở trình xem tệp, nút gỡ). Mỗi giá trị một tệp: chọn tệp khác thì thay tệp cũ.
   Kiểm định dạng, dung lượng theo trường trước khi tải lên. Dùng ở trang Tôi (thêm trường, thêm / sửa giá trị) và hộp điền thông tin cho nhóm. */
import { infoFileAcceptAttribute, infoFileError, infoFileHint, type InfoFileRule, type SourceFile } from '@qlcv/shared';
import { useUploadInfoFile } from '../../api/files';
import { FileDropZone } from '../../components/FileDropZone';
import { InfoFileRow } from './InfoFileView';

/** Thuộc tính của ô chọn tệp. */
interface InfoFilePickerProps {
  /** định dạng, dung lượng trường nhận */
  rule: InfoFileRule;
  /** tệp đang chọn (đã tải lên); chưa có: null */
  file: SourceFile | null;
  /** chọn xong (đã tải lên) / gỡ tệp */
  onChange: (file: SourceFile | null) => void;
  /** báo lỗi (sai định dạng, quá cỡ, tải lên lỗi); null = bỏ lỗi */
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
  const upload = useUploadInfoFile();

  /**
   * Chọn / kéo thả tệp: kiểm theo trường rồi tải lên; xong thì thay tệp đang chọn.
   * @param chosen  các tệp vừa chọn (chỉ lấy tệp đầu)
   */
  async function pick(chosen: FileList) {
    const picked = chosen[0];
    if (!picked) return;
    const error = infoFileError(rule, { name: picked.name, size: picked.size });
    onError(error);
    if (error) return;
    try {
      onChange(await upload.mutateAsync(picked));
    } catch (uploadError) {
      onError(uploadError instanceof Error ? uploadError.message : 'Chưa tải được tệp lên.');
    }
  }

  return (
    <>
      <FileDropZone
        accept={infoFileAcceptAttribute(rule.accept)}
        hint={upload.isPending ? 'Đang tải tệp lên…' : infoFileHint(rule)}
        multiple={false}
        invalid={invalid}
        onFiles={(chosen) => void pick(chosen)}
      />
      {file && <InfoFileRow file={file} onRemove={() => onChange(null)} />}
    </>
  );
}
