/* Khung Tag công việc, Tag nguồn (wgCard của bản mẫu; docs 04, mục Tag công việc · docs 06, mục Tag nguồn): thẻ Phân công, Kho nguồn (tag của nhóm) ·
   Việc của tôi, Nguồn của tôi (tag của tôi). Tag nguồn: thẻ Nguồn đếm nguồn, thẻ Tổ hợp nguồn đếm tổ hợp.
   Mỗi tag một dòng: biểu tượng màu theo thứ tự, tên, số mục có tag đó; dòng cuối Chưa có tag. Một mục nhiều tag đếm ở mỗi tag nên không có tỉ lệ %.
   Bấm một dòng để lọc danh sách (điều kiện cột Tag ở tầng ngoài của bảng Lọc; Chưa có: "Trống"), bấm lại thì bỏ.
   Người sửa được: nút sửa, xóa ngay sau tên (lớp phủ có bản sao tên vô hình đẩy nút tới đúng chỗ, vì nút không nằm được trong nút của dòng),
   nút + Tạo tag ở cuối khung. Tạo, đổi tên, xóa chờ 10 giây hoàn tác; đang chờ thì dòng mờ đi. */
import { useRef, useState } from 'react';
import { TAG_CARD_TITLE, type SourceTagItems, type TagKind, type TagStat } from '@qlcv/shared';
import { useTags, type TagScope } from '../../api/tags';
import { Button } from '../../components/Button';
import { ChartCard, ChartTotal } from '../../components/ChartCard';
import { EditIcon, TrashIcon } from '../../components/FieldList';
import { LegendButton } from '../../components/LegendButton';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { RefreshButton } from '../../components/RefreshButton';
import { FLASH_CLASS, useFlashing } from '../../lib/flash';
import { useUndoable } from '../undo/UndoProvider';
import { TagDialog } from './TagDialog';
import { tagUndoKey, useTagActions } from './useTagActions';
import styles from './TagCard.module.css';

/** Màu của từng tag theo thứ tự trong danh sách (như bản mẫu); quá 8 tag thì lặp lại. */
const TAG_COLORS = ['#3b6fd8', '#e08a2c', '#1f9d74', '#8b5cf6', '#d64f7a', '#1e9bb8', '#b08a1e', '#64748b'];

/** Biểu tượng tag: nhãn treo. */
export const TAG_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z" />
    <circle cx="7.5" cy="7.5" r="1.5" />
  </svg>
);

/** Tên cột lọc theo tag ở danh sách. */
const TAG_FIELD_KEY = 'tag';

/** Lọc danh sách theo ô thống kê (cách xem của danh sách, vd TaskListView). */
export interface QuickFilterView {
  /** giá trị đang lọc bằng ô thống kê ở một cột; không lọc: undefined; Trống: null */
  quickFilter: (fieldKey: string) => string | null | undefined;
  /** bấm ô thống kê: lọc theo giá trị, bấm lại thì bỏ */
  toggleQuick: (fieldKey: string, value: string | null) => void;
}

/** Hộp đang mở: tạo mới · đổi tên một tag. */
type OpenDialog = { tag: TagStat | null } | null;

interface TagCardProps {
  kind: TagKind;
  /** của nhóm nào; 'mine' = tag của tôi (trang "của tôi") */
  scope: TagScope;
  /** cách xem của danh sách (lọc theo tag) */
  view: QuickFilterView;
  /** đơn vị mục, vd "việc" */
  unit: string;
  /** tag nguồn: đếm nguồn (mặc định) hay tổ hợp */
  items?: SourceTagItems;
  className?: string;
}

/**
 * Khung tag (Tag công việc, Tag nguồn).
 * @param props  xem TagCardProps
 * @returns      khung biểu đồ
 */
export function TagCard({ kind, scope, view, unit, items, className = '' }: TagCardProps) {
  const query = useTags(kind, scope, items);
  const { scheduleCreate, scheduleRename, scheduleDelete } = useTagActions(kind, scope, unit);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const mine = scope === 'mine';
  const list = query.data;
  const loadError = loadErrorMessage(query);
  const filter = view.quickFilter(TAG_FIELD_KEY);

  /**
   * Bấm một dòng: lọc theo dòng đó, bấm lại thì bỏ.
   * @param value  id tag · null = Chưa có tag
   */
  const toggle = (value: string | null) => view.toggleQuick(TAG_FIELD_KEY, value);

  /**
   * Xóa một tag: đang lọc theo tag đó thì bỏ lọc (như bản mẫu).
   * @param tag  tag
   */
  function remove(tag: TagStat) {
    if (filter === tag.id) toggle(tag.id);
    scheduleDelete(tag, tag.count);
  }

  const refresh = <RefreshButton query={query} label="thống kê theo tag" size="small" />;
  if (!list) {
    return (
      <ChartCard title={TAG_CARD_TITLE[kind]} refresh={refresh} className={className}>
        {loadError ? <LoadError message={loadError} /> : <p className={styles.empty}>Đang tải…</p>}
      </ChartCard>
    );
  }

  return (
    <ChartCard title={TAG_CARD_TITLE[kind]} refresh={refresh} aside={<ChartTotal amount={list.tags.length} unit="tag" />} className={`${styles.card} ${className}`}>
      <div className={styles.list}>
        {list.tags.map((tag, index) => (
          <TagRow
            key={tag.id}
            kind={kind}
            scope={scope}
            tag={tag}
            color={TAG_COLORS[index % TAG_COLORS.length]!}
            selected={filter === tag.id}
            canEdit={list.canEdit}
            onToggle={() => toggle(tag.id)}
            onEdit={() => setDialog({ tag })}
            onDelete={() => remove(tag)}
          />
        ))}
        <LegendButton
          className={styles.item}
          label="Chưa có tag"
          amount={list.noneCount}
          selected={filter === null}
          color="var(--gray-dot)"
          marker={TAG_ICON}
          onClick={() => toggle(null)}
        />
      </div>
      {(!list.tags.length || list.canEdit) && (
        <div className={styles.foot}>
          {!list.tags.length && <p className={styles.empty}>{mine ? 'Chưa có tag nào. Tag của tôi chỉ mình bạn thấy.' : 'Chưa có tag nào.'}</p>}
          {list.canEdit && (
            <Button size="sm" className={styles.add} onClick={() => setDialog({ tag: null })}>
              + Tạo tag
            </Button>
          )}
        </div>
      )}
      <TagDialog
        open={!!dialog}
        mine={mine}
        tag={dialog?.tag ?? null}
        existing={list.tags}
        onClose={() => setDialog(null)}
        onSubmit={(name) => (dialog?.tag ? scheduleRename(dialog.tag, name) : scheduleCreate(name))}
      />
    </ChartCard>
  );
}

interface TagRowProps {
  kind: TagKind;
  scope: TagScope;
  tag: TagStat;
  color: string;
  selected: boolean;
  canEdit: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/**
 * Một dòng tag: nút lọc; người sửa được thì có lớp phủ chứa nút sửa, xóa ngay sau tên.
 * @param props  xem TagRowProps
 * @returns      dòng
 */
function TagRow({ kind, scope, tag, color, selected, canEdit, onToggle, onEdit, onDelete }: TagRowProps) {
  const key = tagUndoKey(kind, scope, tag.id);
  const rowRef = useRef<HTMLDivElement>(null);
  const flashing = useFlashing(key, rowRef);
  const pending = useUndoable().isPending(key);

  return (
    <div ref={rowRef} className={`${styles.row} ${pending ? styles.pending : ''} ${flashing ? FLASH_CLASS : ''}`}>
      <LegendButton
        className={`${styles.item} ${canEdit ? styles.editable : ''}`}
        label={tag.name}
        amount={tag.count}
        selected={selected}
        color={color}
        marker={TAG_ICON}
        onClick={onToggle}
      />
      {canEdit && (
        <div className={`${styles.item} ${styles.editable} ${styles.actions}`}>
          <span className={styles.ghost} aria-hidden="true">
            {tag.name}
          </span>
          <span className={styles.buttons}>
            <button type="button" className={styles.iconButton} aria-label={`Sửa tên tag ${tag.name}`} title="Sửa tên tag" onClick={onEdit}>
              <EditIcon />
            </button>
            <button type="button" className={`${styles.iconButton} ${styles.trash}`} aria-label={`Xóa tag ${tag.name}`} title="Xóa tag (các mục chỉ bỏ tag này)" onClick={onDelete}>
              <TrashIcon />
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
