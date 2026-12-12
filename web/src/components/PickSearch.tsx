/* Ô tìm của một danh sách chọn trong form (ô Nguồn của form việc, ô Gắn việc, nguồn của hộp Đăng tin): Enter không gửi form. */
import { SearchField } from './table/SearchField';

/**
 * Ô tìm của một danh sách chọn.
 * @param value        chữ đang gõ
 * @param onChange     gọi với chữ mới
 * @param label        tên ô, vd "Tìm nguồn"
 * @param placeholder  chữ mờ
 * @returns            SearchField
 */
export function PickSearch({ value, onChange, label, placeholder }: { value: string; onChange: (value: string) => void; label: string; placeholder: string }) {
  return (
    <SearchField
      value={value}
      onValueChange={onChange}
      placeholder={placeholder}
      aria-label={label}
      autoComplete="off"
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.preventDefault();
      }}
    />
  );
}
