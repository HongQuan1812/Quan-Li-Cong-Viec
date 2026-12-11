/* Ô Tag chọn nhiều (docs 04, mục Tag công việc): các tag đang gắn hiện thành nhãn có nút × ; ô gõ ở cuối để tìm trong danh sách
   (không phân biệt hoa thường, dấu), bấm một dòng để gắn. Người tạo được tag có dòng cuối "+ Tạo tag “…”" (Enter khi không có dòng nào khớp cũng là tạo);
   gõ trùng tên tag đã có thì gắn tag đó. Đủ TAGS_PER_ITEM_MAX tag thì không gắn thêm.
   Bàn phím: ↑ ↓ chuyển dòng · Enter chọn · Backspace ở ô trống bỏ tag cuối · Esc đóng danh sách. Bấm ra ngoài thì đóng.
   Dùng ở form việc (ô Tag) và trang việc (ô Tag của tôi). */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { TAGS_PER_ITEM_MAX, TAG_NAME_MAX, matchingTags, normalizeTagName, tagNameKey, type Tag, type TagInput } from '@qlcv/shared';
import { CloseIcon } from './CloseIcon';
import styles from './TagPicker.module.css';

interface TagPickerProps {
  /** tên đọc cho trình đọc màn hình, vd "Tag" */
  label: string;
  /** danh sách tag để chọn, theo thứ tự tạo */
  tags: readonly Tag[];
  /** các tag đã chọn, theo thứ tự chọn ({ id } có sẵn · { name } tạo mới khi lưu) */
  value: readonly TagInput[];
  onChange: (next: TagInput[]) => void;
  /** tạo được tag mới (có dòng + Tạo tag) */
  canCreate: boolean;
  disabled?: boolean;
  invalid?: boolean;
  /** chữ gợi ý trong ô gõ khi chưa chọn gì */
  placeholder?: string;
}

/** Một dòng của danh sách: tag có sẵn · tạo tag mới với chữ đang gõ. */
type PickOption = { kind: 'tag'; tag: Tag } | { kind: 'create'; name: string };

/**
 * Tên hiện của một tag đã chọn.
 * @param input  tag đã chọn
 * @param tags   danh sách tag
 * @returns      tên; tag có sẵn không còn trong danh sách (đang tải): ''
 */
const nameOf = (input: TagInput, tags: readonly Tag[]) => ('name' in input ? input.name : (tags.find((tag) => tag.id === input.id)?.name ?? ''));

/**
 * Ô Tag chọn nhiều.
 * @param props  xem TagPickerProps
 * @returns      khung nhãn và (khi mở) danh sách
 */
export function TagPicker({ label, tags, value, onChange, canCreate, disabled = false, invalid = false, placeholder = 'Gõ để tìm tag…' }: TagPickerProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [typed, setTyped] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const full = value.length >= TAGS_PER_ITEM_MAX;

  // Các dòng: tag khớp chữ gõ chưa chọn · tạo mới (gõ tên chưa có tag nào trùng, chưa chọn)
  const chosenIds = new Set(value.flatMap((input) => ('id' in input ? [input.id] : [])));
  const chosenKeys = new Set(value.map((input) => tagNameKey(nameOf(input, tags))));
  const normalized = normalizeTagName(typed);
  const exact = tags.some((tag) => tagNameKey(tag.name) === tagNameKey(normalized));
  const options: PickOption[] = full
    ? []
    : [
        ...matchingTags(tags, normalized, chosenIds).map((tag) => ({ kind: 'tag' as const, tag })),
        ...(canCreate && normalized && !exact && !chosenKeys.has(tagNameKey(normalized)) ? [{ kind: 'create' as const, name: normalized }] : []),
      ];
  const shownActive = Math.min(active, Math.max(options.length - 1, 0));

  // Nhấn chuột ra ngoài thì đóng danh sách
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  /**
   * Gắn một dòng: tag có sẵn theo id, tag mới theo tên; xong thì xóa chữ gõ, giữ danh sách mở để chọn tiếp.
   * @param option  dòng được chọn
   */
  function pick(option: PickOption) {
    onChange([...value, option.kind === 'tag' ? { id: option.tag.id } : { name: option.name }]);
    setTyped('');
    setActive(0);
    inputRef.current?.focus();
  }

  /**
   * Bỏ một tag đã chọn.
   * @param index  vị trí trong value
   */
  function remove(index: number) {
    onChange(value.filter((_, position) => position !== index));
    inputRef.current?.focus();
  }

  /**
   * Phím ở ô gõ: ↑ ↓ chuyển dòng, Enter chọn (không gửi form), Backspace ở ô trống bỏ tag cuối, Esc đóng danh sách (không đóng hộp).
   * @param event  sự kiện phím
   */
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      if (options.length) setActive((shownActive + (event.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const option = options[shownActive];
      if (open && option) pick(option);
    } else if (event.key === 'Backspace' && !typed && value.length) {
      remove(value.length - 1);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div ref={boxRef} className={styles.box}>
      <div className={`${styles.field} ${disabled ? styles.disabled : ''}`} aria-invalid={invalid} onClick={() => inputRef.current?.focus()}>
        {value.map((input, index) => {
          const name = nameOf(input, tags);
          return (
            <span key={'id' in input ? input.id : `moi:${input.name}`} className={`${styles.chip} ${'name' in input ? styles.draft : ''}`} title={'name' in input ? 'Tag mới, tạo khi lưu' : undefined}>
              {name}
              {!disabled && (
                <button
                  type="button"
                  className={styles.remove}
                  aria-label={`Bỏ tag ${name}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    remove(index);
                  }}
                >
                  <CloseIcon size={12} />
                </button>
              )}
            </span>
          );
        })}
        <input
          ref={inputRef}
          className={styles.input}
          role="combobox"
          aria-label={label}
          aria-expanded={open && options.length > 0}
          aria-controls={listId}
          autoComplete="off"
          maxLength={TAG_NAME_MAX}
          disabled={disabled}
          placeholder={full ? `Đủ ${TAGS_PER_ITEM_MAX} tag` : value.length ? '' : placeholder}
          readOnly={full}
          value={typed}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setTyped(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      {open && !disabled && options.length > 0 && (
        <div id={listId} className={styles.list} role="listbox" aria-label={label}>
          {options.map((option, index) => (
            <button
              key={option.kind === 'tag' ? option.tag.id : 'tao-moi'}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={index === shownActive}
              className={`${styles.option} ${option.kind === 'create' ? styles.create : ''}`}
              onPointerDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => pick(option)}
            >
              {option.kind === 'tag' ? option.tag.name : `+ Tạo tag “${option.name}”`}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
