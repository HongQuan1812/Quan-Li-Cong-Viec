/* Ô Nhóm công việc của form việc (wgField, bindWgField của bản mẫu), trong nhóm ô Công việc, sau Nội dung.
   Chọn trong danh sách của nhóm của việc (việc cá nhân: nhóm công việc của tôi); dòng đầu "Không thuộc nhóm công việc nào".
   Người tạo được nhóm công việc có thêm dòng cuối "+ Tạo nhóm công việc mới": hiện hàng gõ tên ngay dưới ô (Tạo, Hủy; Enter là Tạo, Esc là Hủy);
   gõ trùng tên nhóm đã có thì chọn nhóm đó. Nhóm mới chỉ lưu khi bấm Thêm / Lưu của form và việc được xếp vào nhóm đó (máy chủ tạo). */
import { useRef, useState, type KeyboardEvent } from 'react';
import { WORK_GROUP_NAME_MAX, normalizeWorkGroupName, workGroupNameKey, type TaskWorkGroupInput } from '@qlcv/shared';
import type { WorkGroupScope } from '../../api/tasks';
import { useWorkGroups } from '../../api/workGroups';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { GroupSelect, type GroupSelectGroup } from '../../components/GroupSelect';
import styles from './TaskFormDialog.module.css';

/** Giá trị của dòng nhóm mới gõ trong form, dòng Tạo nhóm công việc mới (không phải id nhóm công việc nào). */
const DRAFT_VALUE = '_draft';
const NEW_VALUE = '_new';

interface TaskWorkGroupFieldProps {
  /** danh sách của nhóm nào; 'mine' = nhóm công việc của tôi (việc cá nhân) */
  scope: WorkGroupScope;
  value: TaskWorkGroupInput;
  onChange: (value: TaskWorkGroupInput) => void;
  error?: string;
}

/**
 * Ô Nhóm công việc.
 * @param props  xem TaskWorkGroupFieldProps
 * @returns      ô có nhãn
 */
export function TaskWorkGroupField({ scope, value, onChange, error }: TaskWorkGroupFieldProps) {
  const list = useWorkGroups(scope).data;
  const workGroups = list?.workGroups ?? [];
  const [typing, setTyping] = useState(false);
  const [name, setName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const draftName = value && 'name' in value ? normalizeWorkGroupName(value.name) : null;

  // Dòng của ô chọn: không thuộc nhóm nào, các nhóm công việc, nhóm vừa gõ trong form · dòng Tạo nhóm công việc mới
  const groups: GroupSelectGroup[] = [
    {
      key: 'list',
      label: '',
      options: [
        { value: '', text: 'Không thuộc nhóm công việc nào' },
        ...workGroups.map((workGroup) => ({ value: workGroup.id, text: workGroup.name })),
        ...(draftName ? [{ value: DRAFT_VALUE, text: draftName }] : []),
      ],
    },
    { key: 'add', label: '', options: list?.canEdit ? [{ value: NEW_VALUE, text: '+ Tạo nhóm công việc mới', add: true }] : [] },
  ];
  const selected = !value ? '' : 'id' in value ? value.id : DRAFT_VALUE;

  /** Đóng hàng gõ tên. */
  function closeTyping() {
    setTyping(false);
    setName('');
  }

  /** Bấm Tạo ở hàng gõ tên: trùng tên nhóm đã có thì chọn nhóm đó, không thì nhóm mới (tạo khi lưu form). */
  function create() {
    const normalized = normalizeWorkGroupName(name);
    if (!normalized) {
      inputRef.current?.focus();
      return;
    }
    const existing = workGroups.find((workGroup) => workGroupNameKey(workGroup.name) === workGroupNameKey(normalized));
    onChange(existing ? { id: existing.id } : { name: normalized });
    closeTyping();
  }

  /**
   * Phím ở ô gõ tên: Enter là Tạo (không gửi form), Esc là Hủy (không đóng hộp).
   * @param event  sự kiện phím
   */
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      create();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeTyping();
    }
  }

  return (
    <Field label="Nhóm công việc" tag="div" hint="Gom các việc cùng một mảng (VD: Khảo thí, Tuyển sinh) để lọc cho dễ. Bỏ trống được." error={error}>
      <GroupSelect
        label="Nhóm công việc"
        placeholder="Không thuộc nhóm công việc nào"
        value={selected}
        groups={groups}
        invalid={!!error}
        onChange={(next) => {
          if (next !== DRAFT_VALUE) onChange(next ? { id: next } : null);
        }}
        onAction={() => {
          setTyping(true);
          setTimeout(() => inputRef.current?.focus());
        }}
      />
      {typing && (
        <div className={styles.newWorkGroup}>
          <input
            ref={inputRef}
            autoComplete="off"
            maxLength={WORK_GROUP_NAME_MAX}
            placeholder="Tên nhóm công việc, VD: Khảo thí"
            aria-label="Tên nhóm công việc mới"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={onKeyDown}
          />
          <Button variant="primary" onClick={create}>
            Tạo
          </Button>
          <Button onClick={closeTyping}>Hủy</Button>
        </div>
      )}
    </Field>
  );
}
