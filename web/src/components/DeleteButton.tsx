/* Nút xóa (deleteButton, delBtn của bản mẫu; docs 09, mục Nút xóa):
   DeleteButton ở đầu trang chi tiết (việc, nguồn, tổ hợp): đang chờ xóa thì ghi "Đang chờ xóa"; còn thứ gắn vào thì khóa, lí do ở title.
   RowDeleteButton: thùng rác trên dòng bảng / thẻ, xám, di chuột thành đỏ; bị chặn thì khóa (mờ). Đang chờ xóa: PendingDeleteLabel thay chỗ nút. */
import type { MouseEvent } from 'react';
import { Button } from './Button';
import { TrashIcon } from './FieldList';
import styles from './DeleteButton.module.css';

interface DeleteButtonProps {
  /** loại, cho nhãn đọc màn hình: 'công việc' | 'nguồn' | 'tổ hợp' */
  what: string;
  /** tên thứ cần xóa */
  name: string;
  /** đang chờ xóa (hoàn tác được) */
  pending: boolean;
  /** lí do chưa xóa được; xóa được: null */
  blocked?: string | null;
  /** khóa tạm (đang chờ thao tác khác) */
  disabled?: boolean;
  onDelete: () => void;
}

/**
 * Nút Xóa ở đầu trang chi tiết.
 * @param props  xem DeleteButtonProps
 * @returns      nút, hoặc chữ "Đang chờ xóa"
 */
export function DeleteButton({ what, name, pending, blocked = null, disabled = false, onDelete }: DeleteButtonProps) {
  if (pending) return <PendingDeleteLabel />;
  return (
    <Button
      variant="danger"
      disabled={disabled || !!blocked}
      title={blocked ? `${blocked} nên chưa xóa được` : undefined}
      aria-label={blocked ? `Không xóa được ${what}: ${blocked.charAt(0).toLowerCase()}${blocked.slice(1)}` : `Xóa ${what} ${name}`}
      onClick={onDelete}
    >
      <TrashIcon size={16} />
      Xóa
    </Button>
  );
}

/**
 * Chữ "Đang chờ xóa" thay chỗ nút xóa khi đang chờ 10 giây hoàn tác.
 * @returns  <span>
 */
export function PendingDeleteLabel() {
  return <span className={styles.pendingLabel}>Đang chờ xóa</span>;
}

/**
 * Nút thùng rác trên dòng bảng / thẻ (dòng, thẻ là liên kết: bấm nút, Enter trên nút không mở trang).
 * @param props  như DeleteButtonProps (trừ pending, disabled: đang chờ xóa thì nơi gọi hiện PendingDeleteLabel)
 * @returns      nút
 */
export function RowDeleteButton({ what, name, blocked = null, onDelete }: Omit<DeleteButtonProps, 'pending' | 'disabled'>) {

  /** Xóa mà không mở trang của dòng / thẻ. */
  const handleClick = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    onDelete();
  };
  return (
    <button
      type="button"
      className={styles.rowDelete}
      disabled={!!blocked}
      title={blocked ? `${blocked} nên chưa xóa được` : `Xóa ${what}`}
      aria-label={blocked ? `Không xóa được ${what} ${name}: ${blocked.charAt(0).toLowerCase()}${blocked.slice(1)}` : `Xóa ${what} ${name}`}
      onClick={handleClick}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <TrashIcon size={16} />
    </button>
  );
}
