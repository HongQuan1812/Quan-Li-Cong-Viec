/* Ô chọn một giá trị, các lựa chọn gom theo nhóm (theo groupSelect của bản mẫu, thay cho <select> có optgroup):
   nút trông như ô nhập, bấm mở danh sách tự vẽ ngay dưới; dòng đang chọn tô nền, có dấu tích.
   Dòng thêm mới (add, hoặc nút action cùng hàng tên nhóm) không phải giá trị: bấm thì không đổi giá trị, chỉ gọi onAction để nơi dùng mở form thêm.
   Bấm ra ngoài, Esc, Tab thì đóng · ↓ trên nút thì mở · ↑ ↓ chuyển dòng · Enter / Space chọn.
   Dùng ở ô Kiểu (trường ở trang Tôi, trường của nhóm) và ô chọn giá trị từ trang Tôi (hộp điền thông tin cho nhóm). */
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { useCloseOnEscape } from '../lib/useCloseOnEscape';
import styles from './GroupSelect.module.css';

/** Một dòng của danh sách. */
export interface GroupSelectOption {
  value: string;
  text: string;
  /** chữ nhỏ màu nhạt bên cạnh (vd nhãn của giá trị) */
  sub?: string | null;
  /** dòng thêm mới: chữ màu nhấn, bấm thì gọi onAction */
  add?: boolean;
}

/** Một nhóm dòng; nhóm không có dòng nào và không có nút thêm thì ẩn. */
export interface GroupSelectGroup {
  key: string;
  /** tên nhóm; '' = không có hàng tên */
  label: string;
  options: readonly GroupSelectOption[];
  /** nút thêm nằm cùng hàng tên nhóm */
  action?: { value: string; text: string } | null;
}

interface GroupSelectProps {
  value: string;
  onChange: (nextValue: string) => void;
  /** bấm dòng thêm mới / nút thêm của nhóm, nhận value của dòng đó */
  onAction?: (actionValue: string) => void;
  groups: readonly GroupSelectGroup[];
  /** tên đọc cho trình đọc màn hình */
  label: string;
  /** chữ khi chưa chọn */
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
}

/** Ô chọn chưa chọn gì thì ghi chữ này. */
const DEFAULT_PLACEHOLDER = '— Chọn —';

/**
 * Ô chọn có nhóm.
 * @param props  xem GroupSelectProps
 * @returns      nút và (khi mở) danh sách
 */
export function GroupSelect({ value, onChange, onAction, groups, label, placeholder = DEFAULT_PLACEHOLDER, disabled = false, invalid = false }: GroupSelectProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const shownGroups = groups.filter((group) => group.options.length > 0 || group.action);
  const current = groups.flatMap((group) => group.options).find((option) => option.value === value && !option.add);

  // Mở: con trỏ tới dòng đang chọn (không có thì dòng đầu) · nhấn chuột ra ngoài thì đóng
  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    (list?.querySelector<HTMLElement>('[aria-selected="true"]') ?? list?.querySelector<HTMLElement>('[role="option"]'))?.focus();
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePress);
    return () => document.removeEventListener('pointerdown', closeOnOutsidePress);
  }, [open]);

  /** Đóng danh sách, trả con trỏ về nút. */
  function closeList() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  // Esc: đóng danh sách trước, hộp thoại chứa ô vẫn mở
  useCloseOnEscape(open, closeList);

  /**
   * Bấm một dòng: dòng thêm mới thì báo onAction, giữ giá trị cũ; dòng thường thì chọn.
   * @param option  dòng vừa bấm
   */
  function choose(option: GroupSelectOption) {
    closeList();
    if (option.add) onAction?.(option.value);
    else onChange(option.value);
  }

  /**
   * Phím trong danh sách: ↑ ↓ chuyển dòng (vòng quanh), Tab đóng.
   * @param event  sự kiện phím
   */
  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Tab') return setOpen(false);
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const rows = [...(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];
    const index = rows.indexOf(document.activeElement as HTMLElement);
    rows[(index + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length]?.focus();
  }

  /**
   * Bấm chỗ trống trong danh sách (tên nhóm…): ô nằm trong <label> thì không để nhãn bấm lại nút (đóng danh sách).
   * @param event  sự kiện bấm
   */
  function keepOpen(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target as Element).closest('button')) event.preventDefault();
  }

  /**
   * Một dòng của danh sách.
   * @param option     dòng
   * @param className  lớp thêm (nút thêm cùng hàng tên nhóm)
   * @returns          nút role=option
   */
  function renderOption(option: GroupSelectOption, className = '') {
    const selected = !option.add && option.value === value;
    return (
      <button
        key={option.value}
        type="button"
        role="option"
        aria-selected={selected}
        tabIndex={-1}
        className={`${styles.option} ${option.add ? styles.add : ''} ${className}`}
        onClick={() => choose(option)}
      >
        <span>{option.text}</span>
        {option.sub && <small>{option.sub}</small>}
        {!option.add && (
          <span className={styles.tick} aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12 5 5 9-10" />
            </svg>
          </span>
        )}
      </button>
    );
  }

  return (
    <div ref={boxRef} className={styles.box}>
      <button
        ref={buttonRef}
        type="button"
        className={`${styles.button} ${current ? '' : styles.empty}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className={styles.text}>{current?.text ?? placeholder}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div ref={listRef} className={styles.list} role="listbox" aria-label={label} onKeyDown={moveFocus} onClick={keepOpen}>
          {shownGroups.map((group) => (
            <div key={group.key} className={styles.group} role="group" aria-label={group.label || undefined}>
              {group.label && (
                <div className={styles.head}>
                  <span>{group.label}</span>
                  {group.action && renderOption({ ...group.action, add: true }, styles.headAdd)}
                </div>
              )}
              {group.options.map((option) => renderOption(option))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
