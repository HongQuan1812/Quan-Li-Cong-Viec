/* Ô nhập chữ tự do kèm danh sách gợi ý tự vẽ (thay <datalist> của trình duyệt, vốn trông khác nhau mỗi trình duyệt, có nơi hiện lệch chỗ).
   Danh sách cùng kiểu với GroupSelect: hiện ngay dưới ô khi bấm vào hoặc gõ, chỉ các gợi ý chứa chữ đang gõ (không phân biệt dấu, hoa thường).
   ↑ ↓ chuyển dòng · Enter chọn · Esc đóng danh sách (không đóng hộp thoại) · bấm ra ngoài thì đóng.
   Dùng ở ô Chủ thể ban hành (hộp Thêm / sửa nguồn). */
import { useId, useState, type ComponentProps, type KeyboardEvent } from 'react';
import { normalizeText } from '@qlcv/shared';
import styles from './GroupSelect.module.css';

type SuggestInputProps = Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'list'> & {
  value: string;
  onChange: (nextValue: string) => void;
  /** các gợi ý, theo thứ tự hiện */
  suggestions: readonly string[];
};

/**
 * Ô nhập có gợi ý.
 * @param props  xem SuggestInputProps; các thuộc tính khác chuyển cho <input>
 * @returns      ô nhập và danh sách gợi ý
 */
export function SuggestInput({ value, onChange, suggestions, onKeyDown, onBlur, onFocus, ...inputProps }: SuggestInputProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  // Gợi ý khớp chữ đang gõ; chỉ còn đúng chữ đang gõ thì không cần hiện
  const typed = normalizeText(value.trim());
  const matches = suggestions.filter((suggestion) => normalizeText(suggestion).includes(typed));
  const shown = matches.length === 1 && matches[0] === value ? [] : matches;
  const isOpen = open && shown.length > 0;

  /**
   * Chọn một gợi ý: điền vào ô, đóng danh sách.
   * @param suggestion  gợi ý
   */
  const pick = (suggestion: string) => {
    onChange(suggestion);
    setOpen(false);
    setActive(-1);
  };

  /**
   * Phím trong ô: ↑ ↓ chuyển dòng, Enter chọn, Esc đóng danh sách.
   * @param event  sự kiện phím
   */
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) return setOpen(true);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current) => (current + step + shown.length) % shown.length);
    } else if (event.key === 'Enter' && isOpen && active >= 0) {
      event.preventDefault();
      pick(shown[active]!);
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div className={styles.box}>
      <input
        {...inputProps}
        value={value}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-activedescendant={isOpen && active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={(event) => {
          onFocus?.(event);
          setOpen(true);
        }}
        onClick={() => setOpen(true)}
        onBlur={(event) => {
          onBlur?.(event);
          setOpen(false);
          setActive(-1);
        }}
        onKeyDown={handleKeyDown}
      />
      {isOpen && (
        <div id={listId} className={styles.list} role="listbox">
          {shown.map((suggestion, index) => (
            <div
              key={suggestion}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={styles.option}
              // giữ con trỏ trong ô khi bấm chọn
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(suggestion)}
            >
              {suggestion}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
