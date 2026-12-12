/* Nhóm ô có tên (fieldGroup của bản mẫu), vd form việc: Công việc, Phân công, Thời gian.
   Nhóm không có ô bắt buộc thu gọn được: bấm tên nhóm để thu gọn / mở (docs 09). */
import { useState, type ReactNode } from 'react';
import { ChevronDownIcon } from './table/icons';
import { RequiredMark } from './Field';
import styles from './FieldGroup.module.css';

interface FieldGroupProps {
  /** tên nhóm, vd "Công việc" */
  title: string;
  /** nhóm chỉ có một ô bắt buộc (ô không ghi tên riêng): dấu * cạnh tên nhóm */
  required?: boolean;
  /** khóa cả nhóm (form Sửa của người chỉ đổi được tag): mọi ô không bấm, không gõ được; nhóm khóa luôn mở */
  locked?: boolean;
  /** nhóm không có ô bắt buộc: bấm tên nhóm để thu gọn / mở */
  collapsible?: boolean;
  /** nhóm thu gọn được mà đã có giá trị (vd form Sửa): mở sẵn; không thì thu gọn sẵn */
  filled?: boolean;
  /** các ô */
  children: ReactNode;
}

/**
 * Khung nhóm ô. Thu gọn: chỉ còn tên nhóm, viền của nhóm và chữ "Nhấn để mở"; các ô vẫn giữ giá trị (chỉ ẩn).
 * @param props  xem FieldGroupProps
 * @returns      <fieldset>
 */
export function FieldGroup({ title, required = false, locked = false, collapsible = false, filled = false, children }: FieldGroupProps) {
  const canCollapse = collapsible && !locked;
  const [open, setOpen] = useState(filled);
  const collapsed = canCollapse && !open;

  return (
    <fieldset className={styles.group} disabled={locked} inert={locked} data-collapsed={collapsed || undefined}>
      <legend>
        {canCollapse ? (
          <button type="button" className={styles.toggle} aria-expanded={open} onClick={() => setOpen(!open)}>
            {title}
            <ChevronDownIcon />
          </button>
        ) : (
          <>
            {title}
            {required && <RequiredMark />}
          </>
        )}
      </legend>
      {collapsed && (
        <button type="button" className={styles.openBox} data-open-group onClick={() => setOpen(true)}>
          Nhấn để mở
        </button>
      )}
      <div className={styles.body} hidden={collapsed}>
        {children}
      </div>
    </fieldset>
  );
}
