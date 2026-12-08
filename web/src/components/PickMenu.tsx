/* Ô chọn nhiều trong danh sách dài, mặc định tích hết (pickMenu của bản mẫu; vd ô Việc ở khung Công việc theo thành viên):
   nút ghi lựa chọn đang chọn, bấm mở bảng nổi có ô tìm, Chọn tất cả / Bỏ chọn hết (chỉ các dòng đang hiện), ô tích từng dòng.
   Ít lựa chọn cố định (Năm / Tháng…) thì dùng Segmented. */
import { useState } from 'react';
import { normalizeText } from '@qlcv/shared';
import { ChevronDownIcon } from './table/icons';
import { SearchField } from './table/SearchField';
import { ToolPopover } from './table/ToolPopover';
import styles from './PickMenu.module.css';

interface PickMenuProps {
  /** tên ô, vd "Việc" */
  label: string;
  /** các lựa chọn (chữ hiện cũng là giá trị) */
  options: readonly string[];
  /** các lựa chọn đang tích */
  values: readonly string[];
  /** chữ trên nút khi tích đủ, khi chưa tích gì, đơn vị khi tích nhiều (vd "Tất cả việc", "Chưa chọn việc nào", "việc") */
  allText: string;
  noneText: string;
  unit: string;
  /** đổi các lựa chọn đang tích */
  onChange: (values: string[]) => void;
}

/**
 * Ô chọn nhiều.
 * @param props  xem PickMenuProps
 * @returns      nút và bảng nổi
 */
export function PickMenu({ label, options, values, allText, noneText, unit, onChange }: PickMenuProps) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');

  // Chữ trên nút: tất cả · chưa chọn · một tên · N đơn vị
  const chosen = options.filter((option) => values.includes(option));
  const allChosen = chosen.length === options.length;
  const current = allChosen ? allText : !chosen.length ? noneText : chosen.length === 1 ? chosen[0]! : `${chosen.length} ${unit}`;

  // Dòng đang hiện theo chữ tìm (không phân biệt hoa thường, dấu)
  const search = normalizeText(typed.trim()).toLowerCase();
  const shown = options.filter((option) => !search || normalizeText(option).toLowerCase().includes(search));

  /**
   * Tích / bỏ tích một số dòng.
   * @param names  các dòng
   * @param on     true: tích · false: bỏ tích
   */
  const pick = (names: readonly string[], on: boolean) =>
    onChange(on ? options.filter((option) => values.includes(option) || names.includes(option)) : values.filter((value) => !names.includes(value)));

  /** Đóng bảng nổi, quên chữ đang tìm. */
  const close = () => {
    setOpen(false);
    setTyped('');
  };

  return (
    <ToolPopover
      label={label}
      open={open}
      onToggle={() => (open ? close() : setOpen(true))}
      onClose={close}
      className={styles.menu}
      popoverClassName={styles.list}
      trigger={{
        on: !allChosen,
        title: allChosen ? allText : chosen.join(', ') || noneText,
        content: (
          <>
            {label}: <b className={`${styles.current} ${allChosen ? styles.currentAll : ''}`}>{current}</b>
            <ChevronDownIcon />
          </>
        ),
      }}
    >
      <SearchField value={typed} onValueChange={setTyped} placeholder="Tìm" aria-label={`Tìm ${label.toLowerCase()}`} autoFocus />
      <div className={styles.bulk}>
        <button type="button" onClick={() => pick(shown, true)}>
          Chọn tất cả
        </button>
        <button type="button" onClick={() => pick(shown, false)}>
          Bỏ chọn hết
        </button>
      </div>
      <div className={styles.items} role="group" aria-label={label}>
        {shown.map((option) => (
          <label key={option} className={styles.row}>
            <input type="checkbox" checked={values.includes(option)} onChange={(event) => pick([option], event.target.checked)} />
            <span>{option}</span>
          </label>
        ))}
      </div>
      {!shown.length && <p className={styles.none}>Không có kết quả</p>}
    </ToolPopover>
  );
}
