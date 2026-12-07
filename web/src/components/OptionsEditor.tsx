/* Khối soạn các lựa chọn (chép OptionsEditor của trình soạn loại đơn ở Cổng xử lí đơn; dùng ở trường Chọn một / Chọn nhiều của nhóm):
   mỗi lựa chọn một ô và nút bỏ, nút "+ Thêm lựa chọn". Thu gọn được để danh sách dài không chiếm chỗ.
   Soạn bằng bàn phím như danh sách gạch đầu dòng: Enter ở cuối ô thêm lựa chọn ngay dưới (Enter khi đang sửa giữa chữ thì không làm gì),
   Enter / Backspace ở ô trống thì bỏ ô đó, ↑ ↓ chuyển ô, dán nhiều dòng thì mỗi dòng một lựa chọn. */
import { useLayoutEffect, useRef, type ClipboardEvent, type KeyboardEvent, type ReactNode } from 'react';
import { IconButton } from './FieldList';
import { GrowingTextarea } from './GrowingTextarea';
import styles from './OptionsEditor.module.css';

interface OptionsEditorProps {
  /** tiêu đề, bấm vào để thu gọn / mở, vd "Các lựa chọn *" */
  heading: ReactNode;
  /** dấu trước mỗi ô: tròn (Chọn một), vuông (Chọn nhiều) */
  mark: 'radio' | 'check';
  /** các lựa chọn */
  options: string[];
  /** câu báo lỗi dưới khối (tô đỏ các ô) */
  error?: string;
  /** gọi với danh sách lựa chọn đã sửa */
  onChange: (nextOptions: string[]) => void;
}

/** Ô cần đưa con trỏ vào sau khi danh sách đổi: thứ tự ô, con trỏ ở đầu hay cuối chữ. */
interface PendingFocus {
  index: number;
  caret: 'start' | 'end';
}

/**
 * Thay phần tử ở một vị trí.
 * @returns  mảng mới
 */
const replaceAt = (items: readonly string[], index: number, nextItem: string) => items.map((item, i) => (i === index ? nextItem : item));

/**
 * Bỏ phần tử ở một vị trí.
 * @returns  mảng mới
 */
const removeAt = (items: readonly string[], index: number) => items.filter((_, i) => i !== index);

/**
 * Thêm một lựa chọn trống ngay dưới một lựa chọn (Enter ở cuối ô lựa chọn).
 * @returns  các lựa chọn mới; lựa chọn trống nằm ở index + 1
 */
const insertEmptyOption = (options: readonly string[], index: number) => [...options.slice(0, index + 1), '', ...options.slice(index + 1)];

/**
 * Dán chữ nhiều dòng vào ô lựa chọn: mỗi dòng (bỏ dòng trống) thành một lựa chọn, chèn tại con trỏ.
 * Chữ trước con trỏ ghép với dòng đầu, chữ sau con trỏ ghép với dòng cuối.
 * @param options         các lựa chọn
 * @param index           lựa chọn đang gõ
 * @param selectionStart  đầu vùng chọn
 * @param selectionEnd    cuối vùng chọn
 * @param pastedText      chữ dán vào
 * @returns               các lựa chọn mới và vị trí lựa chọn cuối vừa dán; chữ dán chỉ một dòng thì null (để ô tự dán như thường)
 */
export function pasteOptions(
  options: readonly string[],
  index: number,
  selectionStart: number,
  selectionEnd: number,
  pastedText: string,
): { options: string[]; lastIndex: number } | null {
  const lines = pastedText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) return null;

  // Ghép chữ trước con trỏ vào dòng đầu, chữ sau con trỏ vào dòng cuối
  const option = options[index] ?? '';
  const pasted = [...lines];
  pasted[0] = option.slice(0, selectionStart) + pasted[0];
  pasted[pasted.length - 1] = pasted[pasted.length - 1] + option.slice(selectionEnd);
  return { options: [...options.slice(0, index), ...pasted, ...options.slice(index + 1)], lastIndex: index + pasted.length - 1 };
}

/**
 * Khối soạn các lựa chọn, thu gọn được (mặc định mở). Còn một lựa chọn thì không bỏ được.
 * @param props  xem OptionsEditorProps
 * @returns      tiêu đề có mũi tên, mở ra thì có danh sách ô và nút "+ Thêm lựa chọn"
 */
export function OptionsEditor({ heading, mark, options, error, onChange }: OptionsEditorProps) {
  const inputRefs = useRef<(HTMLTextAreaElement | null)[]>([]);
  const pendingFocusRef = useRef<PendingFocus | null>(null);

  // Danh sách vừa đổi do bàn phím / nút thêm: đưa con trỏ vào ô đã hẹn
  useLayoutEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;
    pendingFocusRef.current = null;
    focusOption(pending);
  }, [options]);

  /**
   * Đưa con trỏ vào một ô lựa chọn.
   * @param target  ô và vị trí con trỏ
   */
  function focusOption({ index, caret }: PendingFocus): void {
    const input = inputRefs.current[index];
    if (!input) return;
    input.focus();
    const position = caret === 'start' ? 0 : input.value.length;
    input.setSelectionRange(position, position);
  }

  /**
   * Đổi danh sách rồi đưa con trỏ vào một ô (sau khi vẽ lại).
   * @param nextOptions  danh sách mới
   * @param focus        ô cần đưa con trỏ vào
   */
  function changeAndFocus(nextOptions: string[], focus: PendingFocus): void {
    pendingFocusRef.current = focus;
    onChange(nextOptions);
  }

  /**
   * Phím trong ô lựa chọn: Enter, Backspace, ↑ ↓.
   * @param event  sự kiện phím
   * @param index  thứ tự ô
   */
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>, index: number): void {
    // Đang gõ dấu bằng bộ gõ (IME) thì để bộ gõ xử lí
    if (event.nativeEvent.isComposing) return;
    const input = event.currentTarget;
    const isEmpty = input.value.trim() === '';
    const caretAtStart = input.selectionStart === 0 && input.selectionEnd === 0;
    const caretAtEnd = input.selectionStart === input.value.length;

    // Enter ở ô trống: bỏ ô (còn một ô thì thôi); Enter ở cuối chữ: thêm lựa chọn trống ngay dưới; Enter giữa chữ: không làm gì
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (isEmpty) {
        if (options.length > 1) changeAndFocus(removeAt(options, index), { index: Math.max(0, index - 1), caret: 'end' });
        return;
      }
      if (caretAtEnd) changeAndFocus(insertEmptyOption(options, index), { index: index + 1, caret: 'start' });
      return;
    }

    // Backspace ở ô trống: bỏ ô, con trỏ về cuối ô trên
    if (event.key === 'Backspace' && input.value === '' && options.length > 1) {
      event.preventDefault();
      changeAndFocus(removeAt(options, index), { index: Math.max(0, index - 1), caret: 'end' });
      return;
    }

    // ↑ ở đầu chữ / ↓ ở cuối chữ: sang ô trên / ô dưới
    if (event.key === 'ArrowUp' && caretAtStart && index > 0) {
      event.preventDefault();
      focusOption({ index: index - 1, caret: 'end' });
    } else if (event.key === 'ArrowDown' && caretAtEnd && index < options.length - 1) {
      event.preventDefault();
      focusOption({ index: index + 1, caret: 'end' });
    }
  }

  /**
   * Dán chữ nhiều dòng: mỗi dòng một lựa chọn; một dòng thì dán như thường.
   * @param event  sự kiện dán
   * @param index  thứ tự ô
   */
  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>, index: number): void {
    const input = event.currentTarget;
    const pasted = pasteOptions(options, index, input.selectionStart, input.selectionEnd, event.clipboardData.getData('text'));
    if (!pasted) return;
    event.preventDefault();
    changeAndFocus(pasted.options, { index: pasted.lastIndex, caret: 'end' });
  }

  return (
    <details className={styles.group} open>
      {/* tiêu đề bọc trong một thẻ để dấu * sát chữ; tổng số lựa chọn ở cuối hàng */}
      <summary className={styles.summary}>
        <span>{heading}</span>
        <span className={styles.count}>{options.length} lựa chọn</span>
      </summary>
      <div className={styles.options}>
        {options.map((option, i) => (
          <div key={i} className={styles.option}>
            <span className={`${styles.mark} ${mark === 'radio' ? styles.radio : ''}`} aria-hidden="true" />
            <GrowingTextarea
              ref={(input: HTMLTextAreaElement | null) => {
                inputRefs.current[i] = input;
              }}
              className={styles.input}
              value={option}
              placeholder="Lựa chọn"
              aria-label={`Lựa chọn ${i + 1}`}
              aria-invalid={(!!error && !option.trim()) || undefined}
              onValueChange={(nextOption) => onChange(replaceAt(options, i, nextOption))}
              onKeyDown={(event) => handleKeyDown(event, i)}
              onPaste={(event) => handlePaste(event, i)}
            />
            <IconButton label="Xóa lựa chọn" danger disabled={options.length < 2} onClick={() => onChange(removeAt(options, i))}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </IconButton>
          </div>
        ))}
        {/* Nút thêm: thêm ô trống ở cuối và đưa con trỏ vào luôn */}
        <div className={styles.foot}>
          <button type="button" className={styles.linkButton} onClick={() => changeAndFocus([...options, ''], { index: options.length, caret: 'end' })}>
            + Thêm lựa chọn
          </button>
          <small className={styles.keys}>Enter ở cuối ô: thêm lựa chọn · Enter ở ô trống: bỏ ô · dán nhiều dòng: mỗi dòng một lựa chọn</small>
        </div>
        {error && (
          <span className={styles.error} role="alert">
            {error}
          </span>
        )}
      </div>
    </details>
  );
}
