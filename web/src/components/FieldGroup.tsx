/* Nhóm ô có tên (fieldGroup của bản mẫu), vd form việc: Công việc, Phân công, Thời gian. */
import type { ReactNode } from 'react';
import { RequiredMark } from './Field';
import styles from './FieldGroup.module.css';

/**
 * Khung nhóm ô.
 * @param title     tên nhóm, vd "Công việc"
 * @param required  nhóm chỉ có một ô bắt buộc (ô không ghi tên riêng): dấu * cạnh tên nhóm
 * @param children  các ô
 * @returns         <fieldset>
 */
export function FieldGroup({ title, required = false, children }: { title: string; required?: boolean; children: ReactNode }) {
  return (
    <fieldset className={styles.group}>
      <legend>
        {title}
        {required && <RequiredMark />}
      </legend>
      {children}
    </fieldset>
  );
}
