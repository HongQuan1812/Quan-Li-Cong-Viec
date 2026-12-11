/* Trang nguồn (#/nguon/<id>; sourcePage của bản mẫu, docs 06 mục Trang nguồn).
   Đầu trang: nhãn "Nguồn · <loại>", tên nguồn, nút Thông tin nguồn, Sửa (ai xem được cũng có; không có Thêm, sửa nguồn thì chỉ đổi được tag), Xóa (Thêm, sửa nguồn ở nhóm sở hữu; Xóa khóa khi còn việc gắn,
   chờ 10 giây hoàn tác, xóa xong thì về trang trước).
   Bên trái: Nội dung tóm tắt, Tệp gốc (bấm mở trình xem tệp, ghi âm kèm transcript; nhãn Mất tệp / Tệp đã sửa; Mất tệp thì nút Thay tệp mở form sửa),
   Công việc gắn nguồn này (khung Danh sách công việc: việc mình xem được ở mọi nhóm; + Thêm việc chọn sẵn nguồn này).
   Trình Preview mở từ đây có ＋ Việc mới từ đoạn trích này: form Thêm việc nổi trên Trình Preview, chọn sẵn nguồn, kèm đoạn vừa chọn (đoạn trích nháp);
   thêm xong hay đóng form đều về lại Trình Preview.
   Khung bên phải: Thông tin chung (Trạng thái trích việc, Số công việc gắn nguồn) · Tag (tag của từng nhóm, của tôi; docs 06, mục Tag nguồn) · Tổ hợp (các tổ hợp mình xem được chứa nguồn, tên bấm được, số nguồn) ·
   Nhóm (Thuộc nhóm, Chia sẻ cho; nút Chia sẻ khi có Chia sẻ nguồn ở nhóm sở hữu; nguồn nhóm khác chia sẻ thì ghi chú chỉ xem, trích) ·
   Lịch sử (tạo nguồn, đưa vào tổ hợp, gắn vào việc).
   Dưới dòng việc: nút "N đoạn trích" mở các đoạn trích của việc trong tệp gốc, bấm một đoạn mở Trình Preview chọn sẵn
   (sang từ tên nguồn ở trang việc thì dòng của việc đó mở sẵn).
   Chưa có ở đây: Tóm tắt bằng AI, Trích việc bằng AI (bước 11). */
import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { SOURCE_MESSAGES, SOURCE_TYPE_LABEL, formatDateTime, isRichTextEmpty, type Cite, type SourceDetail } from '@qlcv/shared';
import { useFileCites } from '../../api/cites';
import { useSource } from '../../api/sources';
import { PAGE_ICON } from '../../app/pageIcons';
import { PAGE_LABEL, PAGE_PATH, sourceGroupPagePath, sourcePagePath, taskPagePath, teamPagePath } from '../../app/paths';
import { BackButton } from '../../components/BackButton';
import { Button } from '../../components/Button';
import { DeleteButton } from '../../components/DeleteButton';
import { DetailHead } from '../../components/DetailHead';
import { EditIcon } from '../../components/FieldList';
import { InfoPanel, InfoPanelColumns, InfoPanelToggle, InfoSection, PanelSection, useInfoPanel } from '../../components/InfoPanel';
import { ItemCard, ItemList } from '../../components/ItemCard';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { RichTextView } from '../../components/rich-text/RichTextView';
import { Timeline, type TimelineEvent } from '../../components/Timeline';
import { FileList, FileRow } from '../../features/files/FileRow';
import { SourceExtractPill } from '../../features/sources/SourceExtractPill';
import type { CitePreviewOptions } from '../../features/file-preview/useCitePreview';
import { SourceFilePreview, type SourcePreviewTarget } from '../../features/sources/SourceFilePreview';
import { SourceTaskCites } from '../../features/sources/SourceTaskCites';
import { OwnerShareSection } from '../../features/sources/OwnerShareSection';
import { SourceItemTagsSection } from '../../features/tags/SourceItemTagsSection';
import { ShareSourceDialog } from '../../features/sources/ShareSourceDialog';
import { changedShares } from '../../features/sources/ShareTeamChoices';
import { SourceFormDialog } from '../../features/sources/SourceFormDialog';
import { useItemDelete, useItemDeleting } from '../../features/sources/useItemDelete';
import { useSourceActions } from '../../features/sources/useSourceActions';
import type { BackTarget } from '../../features/tasks/taskBack';
import { TaskFormDialog, type TaskFormTarget } from '../../features/tasks/TaskFormDialog';
import { TaskListCard } from '../../features/tasks/TaskListCard';
import { TASK_STATUS_COLOR } from '../../features/tasks/taskStatusColor';
import { useTaskListFields } from '../../features/tasks/useTaskListFields';
import { useTaskListView } from '../../features/tasks/useTaskListView';
import pageStyles from '../../styles/page.module.css';
import styles from './SourcePage.module.css';
import { uploadOf } from '../../features/sources/newSourceFile';
import taskStyles from '../task/TaskPage.module.css';

/** Tên khung bên phải, cũng là chữ trên nút mở khung. */
const SIDE_PANEL_TITLE = 'Thông tin nguồn';

/** Khóa nhớ ẩn khung, nhớ thu gọn mục (dùng chung mọi nguồn). */
const SIDE_PANEL_STORAGE_KEY = 'sourcePanel.hidden';
const GENERAL_STORAGE_KEY = 'sourcePanel.general.collapsed';
const GROUPS_STORAGE_KEY = 'sourcePanel.groups.collapsed';
const TAGS_STORAGE_KEY = 'sourcePanel.tags.collapsed';
const SHARE_STORAGE_KEY = 'sourcePanel.share.collapsed';
const HISTORY_STORAGE_KEY = 'sourcePanel.history.collapsed';

/**
 * Trang để quay về: trang vừa rời (danh sách gửi theo đường dẫn); mở thẳng đường dẫn thì Kho nguồn của nhóm sở hữu
 * (nguồn cá nhân, nguồn chỉ thấy qua nhóm được chia sẻ: Nguồn của tôi).
 * @param source  nguồn (chưa tải xong: null)
 * @returns       trang để quay về
 */
function useSourceBackTarget(source: SourceDetail | null): BackTarget {
  const state = useLocation().state as { backTo?: BackTarget } | null;
  if (state?.backTo) return state.backTo;
  if (source && !source.team.personal && !source.viaShare) return { label: 'Kho nguồn', path: teamPagePath(source.team.id, 'sources') };
  return { label: PAGE_LABEL.mySources, path: PAGE_PATH.mySources };
}

/**
 * Trang nguồn: tải nguồn, vẽ trang.
 * @returns  trang nguồn, hoặc báo lỗi (không có, không xem được)
 */
export function SourcePage() {
  const sourceId = useParams().sourceId ?? '';
  const navigate = useNavigate();
  const sourceQuery = useSource(sourceId);
  const backTarget = useSourceBackTarget(sourceQuery.data ?? null);
  const backButton = <BackButton label={backTarget.label} onClick={() => navigate(backTarget.path)} />;
  const loadError = loadErrorMessage(sourceQuery);

  if (!sourceQuery.data) {
    return (
      <div className={pageStyles.page}>
        {backButton}
        {loadError ? <LoadError message={loadError} /> : <p className={styles.muted}>Đang tải nguồn…</p>}
      </div>
    );
  }
  return <SourceLoaded source={sourceQuery.data} backButton={backButton} backPath={backTarget.path} />;
}

/**
 * Trang nguồn khi đã tải xong.
 * @param source      nguồn
 * @param backButton  nút ‹ Quay lại
 * @param backPath    trang trước (xóa xong thì về đây)
 * @returns           khung trang
 */
function SourceLoaded({ source, backButton, backPath }: { source: SourceDetail; backButton: ReactNode; backPath: string }) {
  const sidePanel = useInfoPanel(SIDE_PANEL_STORAGE_KEY);
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [preview, setPreview] = useState<SourcePreviewTarget | null>(null);
  const [taskForm, setTaskForm] = useState<TaskFormTarget | null>(null);
  const { scheduleSave, scheduleShare } = useSourceActions();
  const scheduleDelete = useItemDelete();
  const deleting = useItemDeleting('source', source.id);

  /**
   * Mở form Thêm việc chọn sẵn nguồn này, Thuộc nhóm chọn sẵn nhóm của nguồn.
   * @param extra  đoạn trích nháp, hàm gọi khi đã thêm (từ Trình Preview); + Thêm việc: không có
   */
  const openTaskForm = (extra: Pick<TaskFormTarget, 'cites' | 'onCreated'> = {}) =>
    setTaskForm({ teamId: source.taskTeamId, source: { id: source.id, fileId: source.file.id }, ...extra });

  /**
   * Mở Trình Preview tệp gốc; ＋ Việc mới từ đoạn trích này thì mở form Thêm việc nổi trên nó, kèm đoạn vừa chọn.
   * @param cites  việc đang mở, đoạn chọn sẵn
   */
  const openPreview = (cites: CitePreviewOptions) =>
    setPreview({ sourceId: source.id, file: source.file, cites: { ...cites, onNewTask: (cite, onCreated) => openTaskForm({ cites: [cite], onCreated }) } });

  const generalRows: [string, ReactNode][] = [
    ['Trạng thái', <SourceExtractPill status={source.extract} />],
    ['Loại nguồn', SOURCE_TYPE_LABEL[source.type]],
    ['Chủ thể ban hành', source.issuer],
    ['Ngày ban hành', formatDateTime(source.date)],
    ['Số công việc gắn nguồn', String(source.taskCount)],
    ['Người tạo', source.createdBy?.name ?? '—'],
    ['Ngày tạo', formatDateTime(source.createdAt)],
  ];

  const headActions = (
    <>
      <InfoPanelToggle panel={sidePanel} label={SIDE_PANEL_TITLE} />
      <Button disabled={deleting} onClick={() => setEditing(true)}>
        <EditIcon size={16} />
        Sửa
      </Button>
      {source.canEdit && (
        <>
          <DeleteButton
            what="nguồn"
            name={source.title}
            pending={deleting}
            blocked={source.inUse ? SOURCE_MESSAGES.inUse : null}
            onDelete={() => scheduleDelete('source', source, backPath)}
          />
        </>
      )}
    </>
  );

  return (
    <div className={pageStyles.page}>
      {backButton}
      <DetailHead kind="source" icon={PAGE_ICON.mySources} label={`Nguồn · ${SOURCE_TYPE_LABEL[source.type]}`} title={source.title} actions={headActions} />

      <InfoPanelColumns panel={sidePanel}>
        <div className={styles.main}>
          <section className={styles.section}>
            <h2>Nội dung tóm tắt</h2>
            {isRichTextEmpty(source.summary) ? <p className={styles.muted}>Chưa có tóm tắt.</p> : <RichTextView value={source.summary} />}
          </section>
          <section className={styles.section}>
            <div className={taskStyles.sectionHeadRow}>
              <h2>Tệp gốc</h2>
              {source.file.missing && source.canEdit && <Button onClick={() => setEditing(true)}>Thay tệp</Button>}
            </div>
            <FileList label="Tệp gốc">
              <FileRow file={source.file} onOpen={() => openPreview({})} />
            </FileList>
          </section>
          <SourceTasks
            source={source}
            onAdd={() => openTaskForm()}
            onOpenCite={(taskId, cite) => openPreview({ taskId, selectedCiteId: cite.id })}
          />
        </div>

        <InfoPanel panel={sidePanel} title={SIDE_PANEL_TITLE}>
          <InfoSection title="Thông tin chung" storageKey={GENERAL_STORAGE_KEY} rows={generalRows} />
          <SourceItemTagsSection item={source} storageKey={TAGS_STORAGE_KEY} />
          <PanelSection title="Tổ hợp" count={source.groups.length} storageKey={GROUPS_STORAGE_KEY}>
            {source.groups.length ? (
              <ItemList>
                {source.groups.map((group) => (
                  <ItemCard key={group.id} title={group.title} to={sourceGroupPagePath(group.id)} rows={[['Số nguồn', String(group.sourceCount)]]} />
                ))}
              </ItemList>
            ) : (
              <p className={styles.muted}>Chưa thuộc tổ hợp nào.</p>
            )}
          </PanelSection>
          <OwnerShareSection item={source} noun="nguồn" storageKey={SHARE_STORAGE_KEY} onShare={() => setSharing(true)} />
          <PanelSection title="Lịch sử" count={source.history.length} storageKey={HISTORY_STORAGE_KEY}>
            <Timeline events={historyEvents(source)} />
          </PanelSection>
        </InfoPanel>
      </InfoPanelColumns>

      <SourceFormDialog
        target={editing ? { kind: 'edit', source } : null}
        onClose={() => setEditing(false)}
        onSubmit={(sourceInput, placement, file, tagChanges) => scheduleSave(source, sourceInput, uploadOf(file), changedShares(source.shared, placement.sharedTeamIds), tagChanges)}
      />
      <SourceFilePreview target={preview} onClose={() => setPreview(null)} />
      <TaskFormDialog target={taskForm} onClose={() => setTaskForm(null)} />
      <ShareSourceDialog item={sharing ? source : null} onClose={() => setSharing(false)} onSubmit={(teamIds) => scheduleShare(source.id, source.title, teamIds)} />
    </div>
  );
}

/**
 * Khung Công việc gắn nguồn này (taskListCard của bản mẫu): như Danh sách công việc của Việc của tôi (tìm, lọc riêng cho từng nguồn); + Thêm việc luôn hiện (Thuộc nhóm chọn sẵn nhóm của nguồn, form báo lỗi khi không có quyền Thêm việc).
 * Dưới dòng việc: đoạn trích của việc trong tệp gốc (mở / đóng từng việc).
 * @param source      nguồn
 * @param onAdd       mở hộp Thêm việc mới chọn sẵn nguồn này
 * @param onOpenCite  bấm một đoạn trích: mở Trình Preview chọn sẵn
 * @returns           khung danh sách
 */
function SourceTasks({ source, onAdd, onOpenCite }: { source: SourceDetail; onAdd: () => void; onOpenCite: (taskId: number, cite: Cite) => void }) {
  const scope = { sourceId: source.id };
  const view = useTaskListView(`source.${source.id}.tasks`);
  const fields = useTaskListFields(scope);
  // Đoạn trích trong tệp gốc theo việc; sang từ trang việc (tên nguồn) thì việc đó mở sẵn
  const citeGroups = useFileCites(source.file.id, {}, true).data?.groups;
  const openFrom = (useLocation().state as { openCitesOf?: number } | null)?.openCitesOf;
  const [openTasks, setOpenTasks] = useState<ReadonlySet<number>>(() => new Set(openFrom ? [openFrom] : []));

  /**
   * Mở / đóng đoạn trích của một việc.
   * @param taskId  id việc
   */
  const toggle = (taskId: number) =>
    setOpenTasks((current) => {
      const next = new Set(current);
      if (!next.delete(taskId)) next.add(taskId);
      return next;
    });
  return (
    <TaskListCard
      key={source.id}
      scope={scope}
      title="Công việc gắn nguồn này"
      showTeam
      view={view}
      fields={fields}
      searchPlaceholder="Tìm theo tên, nội dung việc, nhóm, người tạo, người theo dõi, người thực hiện"
      backTo={{ label: 'Nguồn', path: sourcePagePath(source.id) }}
      rowExtra={(task) => {
        const cites = citeGroups?.find((group) => group.task.id === task.id)?.cites;
        return cites?.length ? (
          <SourceTaskCites file={source.file} cites={cites} open={openTasks.has(task.id)} onToggle={() => toggle(task.id)} onOpenCite={(cite) => onOpenCite(task.id, cite)} />
        ) : null;
      }}
      actions={
        <Button variant="primary" onClick={onAdd}>
          + Thêm việc
        </Button>
      }
    />
  );
}

/**
 * Các mốc Lịch sử của nguồn: tạo nguồn (chấm màu nhấn), đưa vào tổ hợp (liên kết sang tổ hợp), gắn vào việc (liên kết sang việc, chấm màu trạng thái hiện của việc).
 * @param source  nguồn
 * @returns       mốc cho Timeline, cũ nhất trước
 */
function historyEvents(source: SourceDetail): TimelineEvent[] {
  return source.history.map((event) => ({
    what: event.task ? (
      <>
        Gắn vào việc{' '}
        <Link to={taskPagePath(event.task.id)}>
          #{event.task.id} {event.task.title}
        </Link>
      </>
    ) : event.group ? (
      <>
        Đưa vào tổ hợp <Link to={sourceGroupPagePath(event.group.id)}>{event.group.title}</Link>
      </>
    ) : (
      'Tạo nguồn'
    ),
    who: event.ai ? 'AI' : (event.by?.name ?? '—'),
    at: event.at,
    color: event.task ? TASK_STATUS_COLOR[event.task.status] : event.group ? undefined : 'var(--accent)',
  }));
}
