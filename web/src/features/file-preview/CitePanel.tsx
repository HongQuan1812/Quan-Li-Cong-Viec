/* Bảng Đoạn trích của Trình Preview (pvPanel của bản mẫu, docs 06), màn hình rộng nằm cạnh tệp, ≤ 720px là tấm dưới kéo cao thấp được.
   Chế độ Xem: đầu bảng (tìm, Lọc theo việc), đoạn trích gom theo việc, đoạn đang chọn (Trích bởi / AI trích, Sửa, Xóa), chân bảng ▲ ▼, + Thêm đoạn trích.
   Chế độ Thêm: CiteCompose. */
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router';
import { citePlaceText, type Cite } from '@qlcv/shared';
import { taskPagePath } from '../../app/paths';
import { useCloseOnEscape } from '../../lib/useCloseOnEscape';
import { StatusPill } from '../tasks/StatusPill';
import { CiteCompose, type CitePickState } from './CiteCompose';
import type { CiteGroupView } from './citeHits';
import { CITE_ICONS } from './citeIcons';
import { DRAFT_TASK_ID, type CitePreview, type FilterSection } from './useCitePreview';
import styles from './CitePanel.module.css';

/** Tấm dưới (≤ 720px): chiều cao thấp nhất (px), cao nhất (phần màn hình), mỗi lần bấm phím ↑ ↓ (px). */
const SHEET_MIN_HEIGHT = 160;
const SHEET_MAX_SHARE = 0.85;
const SHEET_KEY_STEP = 40;

/**
 * Chiều cao tấm dưới kẹp trong khoảng cho phép.
 * @param height  chiều cao muốn (px)
 * @returns       chiều cao (px)
 */
const clampSheetHeight = (height: number) => Math.round(Math.max(SHEET_MIN_HEIGHT, Math.min(height, window.innerHeight * SHEET_MAX_SHARE)));

interface CitePanelProps {
  preview: CitePreview;
  /** bấm tên việc (sang trang việc): đóng Trình Preview */
  onLeave: () => void;
  /** tệp chọn được đoạn trích không (chế độ Thêm) */
  pickState: CitePickState;
}

/**
 * Bảng Đoạn trích.
 * @param props  xem CitePanelProps
 * @returns      <aside>
 */
export function CitePanel({ preview, onLeave, pickState }: CitePanelProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [editing, setEditing] = useState(false);
  // Tấm dưới: chiều cao người dùng kéo (chưa kéo: null, cao theo nội dung, tối đa 52%)
  const [sheetHeight, setSheetHeight] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const { response, groups, total, shownGroups, shownEntries, currentId } = preview;

  // Đổi đoạn đang chọn: thôi sửa, cuộn bảng tới đoạn đó
  useEffect(() => {
    setEditing(false);
    if (currentId)
      requestAnimationFrame(() => listRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }, [currentId]);

  const team = response?.team ?? null;
  const subText = total
    ? [`${total} đoạn trích`, `${groups.length} công việc`, team && (team.personal ? 'Cá nhân' : `Nhóm ${team.name}`)].filter(Boolean).join(' · ')
    : 'Chưa có đoạn trích nào';
  const position = shownEntries.findIndex((entry) => entry.cite.id === currentId);

  /**
   * Bấm một đoạn: chọn; bấm lại đoạn đang chọn: bỏ chọn.
   * @param cite  đoạn trích
   */
  const toggleCite = (cite: Cite) => preview.setCurrentId(cite.id === currentId ? null : cite.id);

  /**
   * Nhấn giữ thanh kéo: tấm dưới cao theo chỗ con trỏ.
   * @param event  sự kiện con trỏ
   */
  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };

  /**
   * Kéo thanh: đáy tấm là đáy màn hình, đỉnh tấm theo con trỏ.
   * @param event  sự kiện con trỏ
   */
  const drag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging) setSheetHeight(clampSheetHeight(window.innerHeight - event.clientY));
  };

  /**
   * Phím ↑ ↓ trên thanh kéo: cao lên / thấp xuống.
   * @param event  sự kiện phím
   */
  const resizeByKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    event.stopPropagation();
    const height = sheetHeight ?? panelRef.current?.offsetHeight ?? SHEET_MIN_HEIGHT;
    setSheetHeight(clampSheetHeight(height + (event.key === 'ArrowUp' ? SHEET_KEY_STEP : -SHEET_KEY_STEP)));
  };

  /** Danh sách hoặc câu báo trống. */
  const renderList = () => {
    if (preview.citesQuery.isPending) return <p className={styles.loading}>Đang tải đoạn trích…</p>;
    if (preview.citesQuery.isError) return <p className={styles.loading}>{preview.citesQuery.error.message}</p>;
    if (!total) {
      return (
        <div className={styles.empty}>
          {CITE_ICONS.quote}
          <p>
            <b>Chưa có đoạn trích</b>
            {preview.canAdd ? 'Bấm Thêm đoạn trích, rồi bôi đen hoặc khoanh vùng ngay trên tệp.' : 'Các đoạn trích của công việc trong nhóm sẽ hiện ở đây.'}
          </p>
        </div>
      );
    }
    if (!shownEntries.length) {
      return (
        <div className={styles.empty}>
          <p>
            <b>Không có đoạn trích khớp</b>
            Thử từ khóa khác hoặc bỏ lọc.
          </p>
        </div>
      );
    }
    return shownGroups.map((group) => (
      <section key={group.task.id} className={styles.group}>
        <header className={styles.groupHead}>
          <span className={styles.dot} style={{ background: group.line }} />
          <div className={styles.groupMain}>
            {group.task.id === DRAFT_TASK_ID ? (
              <b className={styles.groupTitle}>{group.task.title}</b>
            ) : (
              <Link className={styles.groupTitle} to={taskPagePath(group.task.id)} onClick={onLeave}>
                {group.task.title}
              </Link>
            )}
            <span className={styles.groupMeta}>
              {group.task.id === DRAFT_TASK_ID ? <StatusPill status="soon" label="Đang soạn" small /> : <StatusPill status={group.task.status} small />}
              {group.task.id === preview.openedTaskId && !preview.isDraft && <span className={styles.here}>Việc đang mở</span>}
            </span>
          </div>
          <span className={styles.count}>{group.cites.length}</span>
        </header>
        <ol className={styles.items}>
          {group.cites.map((cite) => (
            <CiteItem key={cite.id} cite={cite} group={group} preview={preview} editing={editing} setEditing={setEditing} onToggle={() => toggleCite(cite)} />
          ))}
        </ol>
      </section>
    ));
  };

  return (
    <aside
      ref={panelRef}
      className={`${styles.panel} ${sheetHeight ? styles.sized : ''}`}
      style={sheetHeight ? ({ '--sheetHeight': `${sheetHeight}px` } as CSSProperties) : undefined}
      aria-labelledby="cite-panel-title"
    >
      <div
        className={`${styles.grip} ${dragging ? styles.gripActive : ''}`}
        role="separator"
        aria-orientation="horizontal"
        aria-label="Kéo lên, kéo xuống để đổi chiều cao bảng đoạn trích"
        tabIndex={0}
        onPointerDown={startDrag}
        onPointerMove={drag}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        onKeyDown={resizeByKey}
      />
      {preview.mode === 'add' ? (
        <CiteCompose preview={preview} pickState={pickState} />
      ) : (
        <>
          <div className={styles.head}>
            <div className={styles.titleRow}>
              <h2 id="cite-panel-title">Đoạn trích</h2>
              <button type="button" className={styles.icon} aria-label="Ẩn bảng đoạn trích" title="Ẩn bảng" onClick={() => preview.showPanel(false)}>
                {CITE_ICONS.close}
              </button>
            </div>
            <p className={styles.sub}>{subText}</p>
            {total > 0 && (
              <div className={styles.tools}>
                <label className={styles.search}>
                  {CITE_ICONS.search}
                  <input
                    type="search"
                    placeholder="Tìm đoạn trích"
                    aria-label="Tìm đoạn trích"
                    value={preview.search}
                    onChange={(event) => preview.setSearch(event.target.value)}
                  />
                </label>
                <TaskFilter preview={preview} />
              </div>
            )}
          </div>
          <div ref={listRef} className={styles.list}>
            {renderList()}
          </div>
          <div className={styles.foot}>
            {shownEntries.length > 0 && (
              <div className={styles.nav}>
                <button
                  type="button"
                  className={styles.icon}
                  aria-label="Đoạn trích trước"
                  title="Đoạn trích trước"
                  disabled={position === 0}
                  onClick={() => preview.stepCurrent(-1)}
                >
                  {CITE_ICONS.up}
                </button>
                <span>{position < 0 ? `${shownEntries.length} đoạn` : `${position + 1} / ${shownEntries.length}`}</span>
                <button
                  type="button"
                  className={styles.icon}
                  aria-label="Đoạn trích sau"
                  title="Đoạn trích sau"
                  disabled={position === shownEntries.length - 1}
                  onClick={() => preview.stepCurrent(1)}
                >
                  {CITE_ICONS.down}
                </button>
              </div>
            )}
            {preview.canAdd && (
              <button
                type="button"
                className={`${styles.button} ${styles.primary} ${styles.addButton}`}
                disabled={!!pickState.addBlocked}
                title={pickState.addBlocked ?? undefined}
                onClick={() => preview.setMode('add')}
              >
                {CITE_ICONS.plus}Thêm đoạn trích
              </button>
            )}
          </div>
        </>
      )}
    </aside>
  );
}

interface CiteItemProps {
  cite: Cite;
  group: CiteGroupView;
  preview: CitePreview;
  /** đang sửa chữ của đoạn đang chọn */
  editing: boolean;
  setEditing: (editing: boolean) => void;
  onToggle: () => void;
}

/**
 * Một đoạn trích: vị trí, chữ; đang chọn thì có người trích, Sửa, Xóa (hoặc ô sửa).
 * @param props  xem CiteItemProps
 * @returns      <li>
 */
function CiteItem({ cite, group, preview, editing, setEditing, onToggle }: CiteItemProps) {
  const isCurrent = cite.id === preview.currentId;
  const [draftText, setDraftText] = useState(cite.text);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  // Mở ô sửa: chữ hiện tại, con trỏ ở cuối
  useEffect(() => {
    if (!editing || !isCurrent) return;
    setDraftText(cite.text);
    const area = areaRef.current;
    area?.focus();
    area?.setSelectionRange(area.value.length, area.value.length);
  }, [editing, isCurrent, cite.text]);

  /** Lưu chữ đang sửa; trống thì giữ con trỏ ở ô. */
  const save = async () => {
    const text = draftText.trim();
    if (!text) return areaRef.current?.focus();
    if (await preview.saveText(cite, text)) setEditing(false);
  };

  return (
    <li className={`${styles.item} ${isCurrent ? styles.isCurrent : ''}`} style={{ '--hue': group.line, '--hueFill': group.fill } as CSSProperties}>
      <button type="button" className={styles.itemButton} aria-current={isCurrent} onClick={onToggle}>
        <span className={styles.where}>{[preview.fileNameOf(cite), citePlaceText(cite.place)].filter(Boolean).join(' · ')}</span>
        <span className={styles.text}>{cite.text}</span>
      </button>
      {isCurrent &&
        (editing ? (
          <div className={styles.editBox}>
            <textarea
              ref={areaRef}
              className={styles.area}
              rows={4}
              aria-label="Sửa nội dung đoạn trích"
              value={draftText}
              onChange={(event) => setDraftText(event.target.value)}
            />
            <div className={styles.row}>
              <button type="button" className={styles.button} onClick={() => setEditing(false)}>
                Hủy
              </button>
              <button type="button" className={`${styles.button} ${styles.primary}`} disabled={preview.saving} onClick={() => void save()}>
                Lưu
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.itemBar}>
            <span className={styles.by}>{cite.by ? `Trích bởi ${cite.by.name}` : cite.ai ? 'AI trích' : ''}</span>
            {group.task.canEditCites && (
              <>
                <button type="button" className={styles.link} onClick={() => setEditing(true)}>
                  {CITE_ICONS.edit}Sửa
                </button>
                <button type="button" className={`${styles.link} ${styles.danger}`} onClick={() => preview.remove(cite)}>
                  {CITE_ICONS.trash}Xóa
                </button>
              </>
            )}
          </div>
        ))}
    </li>
  );
}

/**
 * Nút Lọc theo việc: danh sách việc để tích chọn nhiều; không tích việc nào là xem tất cả. Esc hoặc bấm ra ngoài thì đóng danh sách.
 * @param preview  trạng thái phần đoạn trích
 * @returns        nút kèm danh sách
 */
function TaskFilter({ preview }: { preview: CitePreview }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const { filterSections, filter } = preview;
  const taskCount = filterSections.reduce((sum, section) => sum + section.tasks.length, 0);
  useCloseOnEscape(open, () => setOpen(false));

  // Bấm ra ngoài: đóng danh sách
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => !boxRef.current?.contains(event.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', closeOutside, true);
    return () => document.removeEventListener('pointerdown', closeOutside, true);
  }, [open]);

  /**
   * Tích / bỏ tích các việc (một việc, hoặc cả mục).
   * @param taskIds  id các việc
   * @param checked  tích
   */
  const toggleTasks = (taskIds: readonly number[], checked: boolean) => {
    const next = new Set(filter);
    taskIds.forEach((taskId) => (checked ? next.add(taskId) : next.delete(taskId)));
    preview.setFilter(next);
  };

  return (
    <div ref={boxRef} className={styles.filter}>
      <button
        type="button"
        className={`${styles.filterButton} ${filter.size ? styles.filterOn : ''}`}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen(!open)}
      >
        {CITE_ICONS.filter}
        <span>{filter.size ? `${filter.size} việc` : 'Lọc theo việc'}</span>
        {CITE_ICONS.down}
      </button>
      {open && (
        <div className={styles.pop} role="group" aria-label="Chọn công việc">
          <div className={styles.popHead}>
            <b>Công việc</b>
            <button type="button" className={styles.link} disabled={!filter.size} onClick={() => preview.setFilter(new Set())}>
              Bỏ chọn
            </button>
          </div>
          <div className={styles.popList}>
            {filterSections.map((section) => (
              <FilterSectionList key={section.title ?? ''} section={section} filter={filter} onToggle={toggleTasks} />
            ))}
          </div>
          <p className={styles.popNote}>{filter.size ? `Đang xem ${filter.size}/${taskCount} việc` : 'Không tích việc nào: xem tất cả'}</p>
        </div>
      )}
    </div>
  );
}

/**
 * Một mục của Lọc theo việc: tiêu đề kèm ô tích cả mục (mục trống: câu báo), rồi các việc.
 * @param section   mục (một mục không tiêu đề: chỉ các việc)
 * @param filter    các việc đang tích
 * @param onToggle  tích / bỏ tích các việc
 * @returns         danh sách việc của mục
 */
function FilterSectionList({
  section,
  filter,
  onToggle,
}: {
  section: FilterSection;
  filter: ReadonlySet<number>;
  onToggle: (taskIds: readonly number[], checked: boolean) => void;
}) {
  const taskIds = section.tasks.map((task) => task.id);
  const checkedCount = taskIds.filter((taskId) => filter.has(taskId)).length;
  return (
    <div className={styles.filterSection} role="group" aria-label={section.title ?? undefined}>
      {section.title && (
        <label className={`${styles.check} ${styles.checkSection}`}>
          <input
            type="checkbox"
            disabled={!taskIds.length}
            checked={!!taskIds.length && checkedCount === taskIds.length}
            ref={(input) => {
              if (input) input.indeterminate = checkedCount > 0 && checkedCount < taskIds.length;
            }}
            onChange={(event) => onToggle(taskIds, event.target.checked)}
          />
          <span className={styles.checkText}>{section.title}</span>
        </label>
      )}
      {section.title && !taskIds.length && <p className={styles.checkEmpty}>{section.emptyText}</p>}
      <ul className={styles.checkList}>
        {section.tasks.map((task) => (
          <li key={task.id}>
            <label className={styles.check}>
              <input type="checkbox" checked={filter.has(task.id)} onChange={(event) => onToggle([task.id], event.target.checked)} />
              <span className={styles.checkText}>{task.title}</span>
              <span className={styles.checkCount}>{task.count}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
