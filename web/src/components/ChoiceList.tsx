/* Danh sách lựa chọn có dòng mô tả (như hộp Sao lưu ngay của Cổng, .choiceList của bản mẫu): khung viền, mỗi lựa chọn một dòng.
   Dùng cho nút tròn (chọn một) lẫn ô tích (chọn nhiều), vd form nhóm: Hiển thị, Duyệt vào, ra nhóm. */
import type { ComponentProps, ReactNode } from 'react';
import styles from './ChoiceList.module.css';

/**
 * Khung danh sách lựa chọn kèm tên nhóm lựa chọn và ghi chú.
 * @param label     tên nhóm lựa chọn, vd "Hiển thị"
 * @param hint      ghi chú dưới khung, vd "Không chọn: vào, ra tự do."
 * @param children  các ChoiceOption
 * @returns         <fieldset>
 */
export function ChoiceList({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className={styles.group}>
      <legend>{label}</legend>
      <div className={styles.list}>{children}</div>
      {hint && <small className={styles.hint}>{hint}</small>}
    </fieldset>
  );
}

/**
 * Một lựa chọn: ô tích / nút tròn, tên đậm, dòng mô tả nhỏ.
 * @param title        tên lựa chọn, vd "Riêng tư"
 * @param description  dòng mô tả, vd "Chỉ vào được khi có lời mời."; bỏ trống = chỉ có tên
 * @param inputProps   thuộc tính của <input> (type 'radio' | 'checkbox', value, và register của React Hook Form)
 * @returns            <label>
 */
export function ChoiceOption({ title, description, ...inputProps }: { title: string; description?: string } & ComponentProps<'input'>) {
  return (
    <label className={styles.choice}>
      <input {...inputProps} />
      <span className={styles.text}>
        <b>{title}</b>
        {description && <small>{description}</small>}
      </span>
    </label>
  );
}
