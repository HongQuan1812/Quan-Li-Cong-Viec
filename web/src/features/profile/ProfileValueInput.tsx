/* Ô nhập một giá trị của hồ sơ, theo kiểu trường (như infoInput của bản mẫu):
   Trả lời dài: ô nhiều dòng · Ngày: ô dd/mm/yyyy · Số điện thoại, Chuỗi số: bàn phím số · Số: bàn phím số thập phân · Email: ô email. */
import type { ProfileFieldKind } from '@qlcv/shared';
import { DateInput } from '../../components/DateInput';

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
 * @returns          ô nhập
 */
export function ProfileValueInput({
  kind,
  value,
  onChange,
  invalid,
  autoFocus = false,
}: {
  kind: ProfileFieldKind;
  value: string;
  onChange: (nextValue: string) => void;
  invalid: boolean;
  autoFocus?: boolean;
}) {
  if (kind === 'long') {
    return <textarea rows={4} value={value} aria-invalid={invalid} autoFocus={autoFocus} onChange={(event) => onChange(event.target.value)} />;
  }
  if (kind === 'date') {
    return <DateInput value={value} aria-invalid={invalid} autoFocus={autoFocus} onValueChange={onChange} />;
  }
  return (
    <input
      type={kind === 'email' ? 'email' : 'text'}
      inputMode={kind === 'phone' || kind === 'number' ? 'numeric' : kind === 'amount' ? 'decimal' : undefined}
      autoComplete="off"
      placeholder={PLACEHOLDER[kind]}
      value={value}
      aria-invalid={invalid}
      autoFocus={autoFocus}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
