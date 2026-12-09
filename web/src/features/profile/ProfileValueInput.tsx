/* Ô nhập một giá trị của hồ sơ, theo kiểu trường (như infoInput của bản mẫu):
   Trả lời dài: ô nhiều dòng · Ngày: ô dd/mm/yyyy · Số điện thoại, Chuỗi số: bàn phím số · Số: bàn phím số thập phân · Email: ô email ·
   Tệp: khung chọn tệp, tệp chỉ ở trình duyệt tới lúc bấm lưu (InfoFilePicker). */
import { PROFILE_FILE_RULE, type InfoFileRule, type ProfileFieldKind } from '@qlcv/shared';
import { DateInput } from '../../components/DateInput';
import type { InfoFileChoice } from './infoFileChoice';
import { InfoFilePicker } from './InfoFilePicker';

/** Ô kiểu Tệp: tệp đang chọn (đã lưu hoặc vừa chọn), đổi tệp, báo lỗi, định dạng / dung lượng nhận (không có: luật của trang Tôi). */
export interface InfoFileInputProps {
  file: InfoFileChoice | null;
  onFileChange: (file: InfoFileChoice | null) => void;
  onFileError: (message: string | null) => void;
  fileRule?: InfoFileRule;
}

/** Chữ gợi ý trong ô, theo kiểu. */
const PLACEHOLDER: Partial<Record<ProfileFieldKind, string>> = {
  phone: 'VD: 0901234567',
  number: 'Chỉ gồm chữ số',
  amount: 'VD: 21 hoặc 52,5',
  email: 'VD: ten@gmail.com',
};

/**
 * Ô nhập giá trị.
 * @param kind       kiểu trường
 * @param value      giá trị đang có (ngày: 'YYYY-MM-DD')
 * @param onChange   gọi với giá trị mới
 * @param invalid    đang báo lỗi (viền đỏ)
 * @param autoFocus  đưa con trỏ vào ô khi mở hộp
 * @param placeholder  chữ gợi ý riêng (vd của trường nhóm); bỏ trống thì theo kiểu
 * @param fileInput  kiểu Tệp: xem InfoFileInputProps
 * @returns          ô nhập
 */
export function ProfileValueInput({
  kind,
  value,
  onChange,
  invalid,
  autoFocus = false,
  placeholder,
  fileInput,
}: {
  kind: ProfileFieldKind;
  value: string;
  onChange: (nextValue: string) => void;
  invalid: boolean;
  autoFocus?: boolean;
  placeholder?: string;
  fileInput?: InfoFileInputProps;
}) {
  if (kind === 'file' && fileInput) {
    return (
      <InfoFilePicker
        rule={fileInput.fileRule ?? PROFILE_FILE_RULE}
        file={fileInput.file}
        onChange={fileInput.onFileChange}
        onError={fileInput.onFileError}
        invalid={invalid}
      />
    );
  }
  if (kind === 'long') {
    return <textarea rows={4} value={value} placeholder={placeholder} aria-invalid={invalid} autoFocus={autoFocus} onChange={(event) => onChange(event.target.value)} />;
  }
  if (kind === 'date') {
    return <DateInput value={value} aria-invalid={invalid} autoFocus={autoFocus} onValueChange={onChange} />;
  }
  return (
    <input
      type={kind === 'email' ? 'email' : 'text'}
      inputMode={kind === 'phone' || kind === 'number' ? 'numeric' : kind === 'amount' ? 'decimal' : undefined}
      autoComplete="off"
      placeholder={placeholder || PLACEHOLDER[kind]}
      value={value}
      aria-invalid={invalid}
      autoFocus={autoFocus}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
