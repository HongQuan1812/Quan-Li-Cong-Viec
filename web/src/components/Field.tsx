/* Ô nhập có nhãn, ghi chú và câu báo lỗi. */
import { useId, type ReactNode } from 'react';
import styles from './Field.module.css';

interface FieldProps {
  /** Tên ô, vd "Họ và tên" */
  label: string;
  /** Ô bắt buộc: hiện dấu * màu đỏ cạnh tên ô */
  required?: boolean;
  /** Dòng ghi chú nhỏ dưới ô nhập */
  hint?: string;
  /** Câu báo lỗi; có thì hiện màu đỏ dưới ô và ô nhập viền đỏ (ô nhập cần aria-invalid) */
  error?: string;
  /** Ô nhập (thẻ <input>…) */
  children: ReactNode;
  /** 'label' (mặc định): bấm vào nhãn thì con trỏ vào ô · 'div': ô gồm nhiều lựa chọn (nút tròn, ô vuông), nhãn đặt tên cho cả nhóm */
  tag?: 'label' | 'div';
  /** Ẩn tên ô (chỉ cho trình đọc màn hình): ô duy nhất của một nhóm ô đã ghi tên (FieldGroup, như .fieldGroup.solo của bản mẫu) */
  hideLabel?: boolean;
}

/**
 * Dấu * màu đỏ cạnh tên ô bắt buộc (quy ước chung: ô có * là phải điền). Dùng riêng cho nhãn không nằm trong Field, vd tên cột của bảng.
 * @returns  thẻ <span> " *" (trình đọc màn hình bỏ qua; ô nhập tự báo bắt buộc bằng aria-required nếu cần)
 */
export function RequiredMark() {
  return (
    <span className={styles.required} aria-hidden="true">
      {' '}*
    </span>
  );
}

/**
 * Bọc một ô nhập: nhãn ở trên, ô nhập, ghi chú, rồi câu báo lỗi. Bấm vào nhãn thì con trỏ vào ô nhập.
 * @returns  thẻ <label> chứa toàn bộ (tag 'div': nhóm có tên)
 */
export function Field({ label, required = false, hint, error, children, tag = 'label', hideLabel = false }: FieldProps) {
  const labelId = useId();
  const content = (
    <>
      <span id={tag === 'div' ? labelId : undefined} className={hideLabel ? 'sr-only' : undefined}>
        {label}
        {required && <RequiredMark />}
      </span>
      {children}
      {hint && <small>{hint}</small>}
      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
    </>
  );
  return tag === 'div' ? (
    <div className={styles.field} role="group" aria-labelledby={labelId} data-invalid={error ? true : undefined}>
      {content}
    </div>
  ) : (
    <label className={styles.field} data-invalid={error ? true : undefined}>
      {content}
    </label>
  );
}
