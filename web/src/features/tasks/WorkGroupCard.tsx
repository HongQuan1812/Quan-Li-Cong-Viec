/* Khung Theo nhóm công việc (wgCard của bản mẫu): thẻ Phân công (nhóm công việc của nhóm) · Việc của tôi (nhóm công việc của tôi).
   Mỗi nhóm công việc một dòng: biểu tượng màu theo thứ tự, tên, số việc, tỉ lệ; dòng cuối Chưa có nhóm công việc. Bấm một dòng để lọc Danh sách công việc
   (điều kiện cột Nhóm công việc ở tầng ngoài của bảng Lọc; Chưa có: "Trống"), bấm lại thì bỏ.
   Người sửa được (nhóm: quyền Thêm việc; của tôi: luôn được): nút sửa, xóa ngay sau tên (lớp phủ có bản sao tên vô hình đẩy nút tới đúng chỗ,
   vì nút không nằm được trong nút của dòng), nút + Tạo nhóm công việc ở cuối khung. Tạo, đổi tên, xóa chờ 10 giây hoàn tác; đang chờ thì dòng mờ đi. */
import { useRef, useState } from 'react';
import type { WorkGroupStat } from '@qlcv/shared';
import type { WorkGroupScope } from '../../api/tasks';
import { useWorkGroups } from '../../api/workGroups';
import { Button } from '../../components/Button';
import { ChartCard, ChartTotal } from '../../components/ChartCard';
import { EditIcon, TrashIcon } from '../../components/FieldList';
import { LegendButton, percentOf } from '../../components/LegendButton';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { RefreshButton } from '../../components/RefreshButton';
import { FLASH_CLASS, useFlashing } from '../../lib/flash';
import { useUndoable } from '../undo/UndoProvider';
import type { TaskListView } from './useTaskListView';
import { useWorkGroupActions, workGroupUndoKey } from './useWorkGroupActions';
import { WorkGroupDialog } from './WorkGroupDialog';
import styles from './WorkGroupCard.module.css';

/** Màu của từng nhóm công việc theo thứ tự trong danh sách (như bản mẫu); quá 8 nhóm thì lặp lại. */
const WORK_GROUP_COLORS = ['#3b6fd8', '#e08a2c', '#1f9d74', '#8b5cf6', '#d64f7a', '#1e9bb8', '#b08a1e', '#64748b'];

/** Biểu tượng nhóm công việc: ba lớp chồng nhau. */
const WORK_GROUP_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m12 3 9 4.5-9 4.5-9-4.5z" />
    <path d="m3 12 9 4.5 9-4.5" />
    <path d="m3 16.5 9 4.5 9-4.5" />
  </svg>
);

/** Hộp đang mở: tạo mới · đổi tên một nhóm công việc. */
type OpenDialog = { workGroup: WorkGroupStat | null } | null;

interface WorkGroupCardProps {
  /** của nhóm nào; 'mine' = nhóm công việc của tôi (Việc của tôi) */
  scope: WorkGroupScope;
  /** cách xem Danh sách công việc (lọc theo nhóm công việc) */
  view: TaskListView;
}

/**
 * Khung Theo nhóm công việc.
 * @param props  xem WorkGroupCardProps
 * @returns      khung biểu đồ
 */
export function WorkGroupCard({ scope, view }: WorkGroupCardProps) {
  const query = useWorkGroups(scope);
  const { scheduleCreate, scheduleRename, scheduleDelete } = useWorkGroupActions();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const mine = scope === 'mine';
  const list = query.data;
  const loadError = loadErrorMessage(query);
  const filter = view.quickFilter('workGroup');

  /**
   * Bấm một dòng: lọc theo dòng đó, bấm lại thì bỏ.
   * @param value  id nhóm công việc · null = Chưa có nhóm công việc
   */
  const toggle = (value: string | null) => view.toggleQuick('workGroup', value);

  /**
   * Xóa một nhóm công việc: đang lọc theo nhóm đó thì bỏ lọc (như bản mẫu).
   * @param workGroup  nhóm công việc
   */
  function remove(workGroup: WorkGroupStat) {
    if (filter === workGroup.id) toggle(workGroup.id);
    scheduleDelete(scope, workGroup, workGroup.taskCount);
  }

  const refresh = <RefreshButton query={query} label="thống kê theo nhóm công việc" size="small" />;
  if (!list) {
    return (
      <ChartCard title="Theo nhóm công việc" refresh={refresh}>
        {loadError ? <LoadError message={loadError} /> : <p className={styles.empty}>Đang tải…</p>}
      </ChartCard>
    );
  }

  const total = list.workGroups.reduce((sum, workGroup) => sum + workGroup.taskCount, list.noneCount);
  return (
    <ChartCard title="Theo nhóm công việc" refresh={refresh} aside={<ChartTotal amount={list.workGroups.length} unit="nhóm" />} className={styles.card}>
      <div className={styles.list}>
        {list.workGroups.map((workGroup, index) => (
          <WorkGroupRow
            key={workGroup.id}
            scope={scope}
            workGroup={workGroup}
            color={WORK_GROUP_COLORS[index % WORK_GROUP_COLORS.length]!}
            total={total}
            selected={filter === workGroup.id}
            canEdit={list.canEdit}
            onToggle={() => toggle(workGroup.id)}
            onEdit={() => setDialog({ workGroup })}
            onDelete={() => remove(workGroup)}
          />
        ))}
        <LegendButton
          className={styles.item}
          label="Chưa có nhóm công việc"
          amount={list.noneCount}
          percentage={percentOf(list.noneCount, total)}
          selected={filter === null}
          color="var(--gray-dot)"
          marker={WORK_GROUP_ICON}
          onClick={() => toggle(null)}
        />
      </div>
      {(!list.workGroups.length || list.canEdit) && (
        <div className={styles.foot}>
          {!list.workGroups.length && <p className={styles.empty}>{mine ? 'Chưa có nhóm nào. Nhóm riêng chỉ mình bạn thấy.' : 'Chưa có nhóm công việc nào.'}</p>}
          {list.canEdit && (
            <Button size="sm" className={styles.add} onClick={() => setDialog({ workGroup: null })}>
              + Tạo nhóm công việc
            </Button>
          )}
        </div>
      )}
      <WorkGroupDialog
        open={!!dialog}
        mine={mine}
        workGroup={dialog?.workGroup ?? null}
        existing={list.workGroups}
        onClose={() => setDialog(null)}
        onSubmit={(name) => (dialog?.workGroup ? scheduleRename(scope, dialog.workGroup, name) : scheduleCreate(scope, name))}
      />
    </ChartCard>
  );
}

interface WorkGroupRowProps {
  scope: WorkGroupScope;
  workGroup: WorkGroupStat;
  color: string;
  /** tổng số việc (tính tỉ lệ) */
  total: number;
  selected: boolean;
  canEdit: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/**
 * Một dòng nhóm công việc: nút lọc; người sửa được thì có lớp phủ chứa nút sửa, xóa ngay sau tên.
 * @param props  xem WorkGroupRowProps
 * @returns      dòng
 */
function WorkGroupRow({ scope, workGroup, color, total, selected, canEdit, onToggle, onEdit, onDelete }: WorkGroupRowProps) {
  const key = workGroupUndoKey(scope, workGroup.id);
  const rowRef = useRef<HTMLDivElement>(null);
  const flashing = useFlashing(key, rowRef);
  const pending = useUndoable().isPending(key);
  const button = (
    <LegendButton
      className={`${styles.item} ${canEdit ? styles.editable : ''}`}
      label={workGroup.name}
      amount={workGroup.taskCount}
      percentage={percentOf(workGroup.taskCount, total)}
      selected={selected}
      color={color}
      marker={WORK_GROUP_ICON}
      onClick={onToggle}
    />
  );

  return (
    <div ref={rowRef} className={`${styles.row} ${pending ? styles.pending : ''} ${flashing ? FLASH_CLASS : ''}`}>
      {button}
      {canEdit && (
        <div className={`${styles.item} ${styles.editable} ${styles.actions}`}>
          <span className={styles.ghost} aria-hidden="true">
            {workGroup.name}
          </span>
          <span className={styles.buttons}>
            <button type="button" className={styles.iconButton} aria-label={`Sửa tên nhóm công việc ${workGroup.name}`} title="Sửa tên nhóm công việc" onClick={onEdit}>
              <EditIcon />
            </button>
            <button
              type="button"
              className={`${styles.iconButton} ${styles.trash}`}
              aria-label={`Xóa nhóm công việc ${workGroup.name}`}
              title="Xóa nhóm công việc (các việc của nhóm về “Chưa có nhóm công việc”)"
              onClick={onDelete}
            >
              <TrashIcon />
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
