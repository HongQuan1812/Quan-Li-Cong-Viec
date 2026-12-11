/* Nhóm ô có tên (fieldGroup của bản mẫu), vd form việc: Công việc, Phân công, Thời gian. */
import type { ReactNode } from 'react';
import { RequiredMark } from './Field';
import styles from './FieldGroup.module.css';

/**
 * Khung nhóm ô.
 * @param title     tên nhóm, vd "Công việc"
 * @param required  nhóm chỉ có một ô bắt buộc (ô không ghi tên riêng): dấu * cạnh tên nhóm
 * @param locked    khóa cả nhóm (form Sửa của người chỉ đổi được tag): mọi ô không bấm, không gõ được
 * @param children  các ô
 * @returns         <fieldset>
 */
export function FieldGroup({ title, required = false, locked = false, children }: { title: string; required?: boolean; locked?: boolean; children: ReactNode }) {
  return (
    <fieldset className={styles.group} disabled={locked} inert={locked}>
      <legend>
        {title}
        {required && <RequiredMark />}
      </legend>
      {children}
    </fieldset>
  );
}
