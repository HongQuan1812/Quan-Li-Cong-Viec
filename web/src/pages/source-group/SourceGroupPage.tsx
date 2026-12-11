/* Trang tổ hợp (#/to-hop/<id>; groupPage của bản mẫu, docs 06 mục Tổ hợp).
   Đầu trang: nhãn "Tổ hợp nguồn", tên tổ hợp, nút Thông tin tổ hợp, Sửa (ai xem được cũng có; không có Thêm, sửa nguồn thì chỉ đổi được tag), Xóa (Thêm, sửa nguồn ở nhóm sở hữu; Xóa khóa khi còn việc thuộc tổ hợp,
   chờ 10 giây hoàn tác, xóa xong thì về trang trước).
   Bên trái: Mô tả · Nguồn và tệp riêng (một khung; nút Xem tệp mở Trình Preview của tổ hợp ở tệp đầu): Nguồn (bảng như danh sách nguồn: dòng phụ là tên tệp gốc,
   bấm mở trang nguồn), Tệp riêng (có tệp Mất tệp thì nút Thay tệp mở form sửa; bấm mở Trình Preview của tổ hợp: tệp gốc của mọi nguồn rồi tệp riêng, dải tab tệp, đoạn trích của mọi tệp;
   ＋ Việc mới từ đoạn trích này: form Thêm việc nổi trên Trình Preview, chọn sẵn tổ hợp, kèm đoạn vừa chọn, như trang nguồn) ·
   Công việc của tổ hợp (như Công việc gắn nguồn này; + Thêm việc luôn hiện: mở form Thêm việc chọn sẵn tổ hợp, Thuộc nhóm chọn sẵn nhóm sở hữu).
   Khung bên phải: Thông tin chung (Trích việc, Số nguồn, Số tệp riêng kèm số mất / đã sửa, Số công việc) · Tag (tag của từng nhóm, của tôi; docs 06) · Nhóm (Thuộc nhóm, Chia sẻ cho, nút Chia sẻ) ·
   Lịch sử (tạo tổ hợp, thêm nguồn, tải lên tệp riêng, gắn vào việc).
   Chưa có ở đây: Trích việc bằng AI (bước 11). */
import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { SOURCE_GROUP_MESSAGES, formatDateTime, groupCountTexts, isRichTextEmpty, type SourceGroupDetail } from '@qlcv/shared';
import { useSourceGroup } from '../../api/sourceGroups';
import { MY_SOURCE_GROUPS_PATH, PAGE_LABEL, sourceGroupPagePath, sourcePagePath, taskPagePath, teamSourceGroupsPagePath } from '../../app/paths';
import { BackButton } from '../../components/BackButton';
import { Button } from '../../components/Button';
import { DeleteButton } from '../../components/DeleteButton';
import { DetailHead } from '../../components/DetailHead';
import { EditIcon } from '../../components/FieldList';
import { InfoPanel, InfoPanelColumns, InfoPanelToggle, InfoSection, PanelSection, useInfoPanel } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { RichTextView } from '../../components/rich-text/RichTextView';
import { Timeline, type TimelineEvent } from '../../components/Timeline';
import tableStyles from '../../components/table/table.module.css';
import { FileList, FileRow } from '../../features/files/FileRow';
import { FolderIcon } from '../../features/source-groups/FolderIcon';
import { GroupFilePreview, groupPreviewFiles, type GroupPreviewTarget } from '../../features/source-groups/GroupFilePreview';
import { SourceGroupFormDialog } from '../../features/source-groups/SourceGroupFormDialog';
import { useSourceGroupActions } from '../../features/source-groups/useSourceGroupActions';
import { OwnerShareSection } from '../../features/sources/OwnerShareSection';
import { SourceItemTagsSection } from '../../features/tags/SourceItemTagsSection';
import { useItemDelete, useItemDeleting } from '../../features/sources/useItemDelete';
import { ShareSourceDialog } from '../../features/sources/ShareSourceDialog';
import { changedShares } from '../../features/sources/ShareTeamChoices';
import { SourceExtractPill } from '../../features/sources/SourceExtractPill';
import { SourceRow } from '../../features/sources/SourceListCard';
import type { BackTarget } from '../../features/tasks/taskBack';
import { TaskFormDialog, type TaskFormTarget } from '../../features/tasks/TaskFormDialog';
import { TaskListCard } from '../../features/tasks/TaskListCard';
import { useTaskListFields } from '../../features/tasks/useTaskListFields';
import { useTaskListView } from '../../features/tasks/useTaskListView';
import { TASK_STATUS_COLOR } from '../../features/tasks/taskStatusColor';
import pageStyles from '../../styles/page.module.css';
import styles from '../source/SourcePage.module.css';
import taskStyles from '../task/TaskPage.module.css';

/** Tên khung bên phải, cũng là chữ trên nút mở khung. */
const SIDE_PANEL_TITLE = 'Thông tin tổ hợp';

/** Khóa nhớ ẩn khung, nhớ thu gọn mục (dùng chung mọi tổ hợp). */
const SIDE_PANEL_STORAGE_KEY = 'groupPanel.hidden';
const GENERAL_STORAGE_KEY = 'groupPanel.general.collapsed';
const SHARE_STORAGE_KEY = 'groupPanel.share.collapsed';
const TAGS_STORAGE_KEY = 'groupPanel.tags.collapsed';
const HISTORY_STORAGE_KEY = 'groupPanel.history.collapsed';

/**
 * Trang để quay về: trang vừa rời (danh sách gửi theo đường dẫn); mở thẳng đường dẫn thì Tổ hợp nguồn ở Kho nguồn của nhóm sở hữu
 * (tổ hợp cá nhân, tổ hợp chỉ thấy qua nhóm được chia sẻ: Nguồn của tôi).
 * @param group  tổ hợp (chưa tải xong: null)
 * @returns      trang để quay về
 */
function useGroupBackTarget(group: SourceGroupDetail | null): BackTarget {
  const state = useLocation().state as { backTo?: BackTarget } | null;
  if (state?.backTo) return state.backTo;
  if (group && !group.team.personal && !group.viaShare) return { label: 'Kho nguồn', path: teamSourceGroupsPagePath(group.team.id) };
  return { label: PAGE_LABEL.mySources, path: MY_SOURCE_GROUPS_PATH };
}

/**
 * Trang tổ hợp: tải tổ hợp, vẽ trang.
 * @returns  trang tổ hợp, hoặc báo lỗi (không có, không xem được)
 */
export function SourceGroupPage() {
  const groupId = useParams().groupId ?? '';
  const navigate = useNavigate();
  const groupQuery = useSourceGroup(groupId);
  const backTarget = useGroupBackTarget(groupQuery.data ?? null);
  const backButton = <BackButton label={backTarget.label} onClick={() => navigate(backTarget.path)} />;
  const loadError = loadErrorMessage(groupQuery);

  if (!groupQuery.data) {
    return (
      <div className={pageStyles.page}>
        {backButton}
        {loadError ? <LoadError message={loadError} /> : <p className={styles.muted}>Đang tải tổ hợp…</p>}
      </div>
    );
  }
  return <GroupLoaded group={groupQuery.data} backButton={backButton} backPath={backTarget.path} />;
}

/**
 * Trang tổ hợp khi đã tải xong.
 * @param group       tổ hợp
 * @param backButton  nút ‹ Quay lại
 * @param backPath    trang trước (xóa xong thì về đây)
 * @returns           khung trang
 */
function GroupLoaded({ group, backButton, backPath }: { group: SourceGroupDetail; backButton: ReactNode; backPath: string }) {
  const navigate = useNavigate();
  const sidePanel = useInfoPanel(SIDE_PANEL_STORAGE_KEY);
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [previewing, setPreviewing] = useState<GroupPreviewTarget | null>(null);
  const [taskForm, setTaskForm] = useState<TaskFormTarget | null>(null);
  const { scheduleSave, scheduleShare } = useSourceGroupActions();
  const scheduleDelete = useItemDelete();
  const deleting = useItemDeleting('group', group.id);
  const counts = groupCountTexts(group);

  /**
   * Mở form Thêm việc chọn sẵn tổ hợp này, Thuộc nhóm chọn sẵn nhóm của tổ hợp.
   * @param extra  đoạn trích nháp, hàm gọi khi đã thêm (từ Trình Preview); + Thêm việc: không có
   */
  const openTaskForm = (extra: Pick<TaskFormTarget, 'cites' | 'onCreated'> = {}) =>
    setTaskForm({
      teamId: group.taskTeamId,
      group: { id: group.id, sources: group.sources.map((source) => ({ id: source.id, fileId: source.file.id })), fileIds: group.files.map((file) => file.id) },
      ...extra,
    });

  /**
   * Mở Trình Preview của tổ hợp (tệp gốc của mọi nguồn rồi tệp riêng); ＋ Việc mới từ đoạn trích này thì mở form Thêm việc nổi trên nó, kèm đoạn vừa chọn.
   * @param fileId  tệp mở trước
   */
  const previewFiles = groupPreviewFiles(group.sources, group.files);
  const openPreview = (fileId: string) =>
    setPreviewing({ groupId: group.id, files: previewFiles, fileId, cites: { onNewTask: (cite, onCreated) => openTaskForm({ cites: [cite], onCreated }) } });

  const generalRows: [string, ReactNode][] = [
    ['Trích việc', <SourceExtractPill status={group.extract} />],
    ['Số nguồn', counts.sources],
    ['Số tệp riêng', counts.files],
    ['Số công việc', String(group.taskCount)],
    ['Người tạo', group.createdBy?.name ?? '—'],
    ['Ngày tạo', formatDateTime(group.createdAt)],
  ];

  const headActions = (
    <>
      <InfoPanelToggle panel={sidePanel} label={SIDE_PANEL_TITLE} />
      <Button disabled={deleting} onClick={() => setEditing(true)}>
        <EditIcon size={16} />
        Sửa
      </Button>
      {group.canEdit && (
        <>
          <DeleteButton
            what="tổ hợp"
            name={group.title}
            pending={deleting}
            blocked={group.inUse ? SOURCE_GROUP_MESSAGES.inUse : null}
            onDelete={() => scheduleDelete('group', group, backPath)}
          />
        </>
      )}
    </>
  );

  return (
    <div className={pageStyles.page}>
      {backButton}
      <DetailHead kind="group" icon={<FolderIcon size={14} />} label="Tổ hợp nguồn" title={group.title} actions={headActions} />

      <InfoPanelColumns panel={sidePanel}>
        <div className={styles.main}>
          <section className={styles.section}>
            <h2>Mô tả</h2>
            {isRichTextEmpty(group.description) ? <p className={styles.muted}>Chưa có mô tả.</p> : <RichTextView value={group.description} />}
          </section>
          <section className={styles.section}>
            <div className={taskStyles.sectionHeadRow}>
              <h2>Nguồn và tệp riêng</h2>
              {previewFiles[0] && (
                <button type="button" className={taskStyles.sectionAction} onClick={() => openPreview(previewFiles[0]!.id)}>
                  Xem tệp
                </button>
              )}
            </div>
            <div className={styles.subsection}>
              <h3>Nguồn</h3>
              {group.sources.length ? (
                <div className={tableStyles.tableWrap}>
                  <table className={tableStyles.table}>
                    <thead>
                      <tr>
                        <th>Tên nguồn</th>
                        <th>Loại</th>
                        <th>Tệp gốc</th>
                        <th>Ban hành</th>
                        <th>Trích việc</th>
                        <th>
                          <span className="sr-only">Mở</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.sources.map((source) => (
                        <SourceRow
                          key={source.id}
                          source={source}
                          viewTeamId={group.team.id}
                          inGroup
                          onOpen={() => navigate(sourcePagePath(source.id), { state: { backTo: { label: 'Tổ hợp', path: sourceGroupPagePath(group.id) } } })}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className={styles.muted}>Chưa có nguồn nào. Bấm Sửa để thêm nguồn.</p>
              )}
            </div>
            <div className={styles.subsection}>
              <div className={taskStyles.sectionHeadRow}>
                <h3>Tệp riêng</h3>
                {group.canEdit && group.files.some((file) => file.missing) && <Button onClick={() => setEditing(true)}>Thay tệp</Button>}
              </div>
              {group.files.length ? (
                <FileList label="Tệp riêng của tổ hợp">
                  {group.files.map((file) => (
                    <FileRow key={file.id} file={file} onOpen={() => openPreview(file.id)} />
                  ))}
                </FileList>
              ) : (
                <p className={styles.muted}>Chưa có tệp riêng. Bấm Sửa để tải tệp lên.</p>
              )}
            </div>
          </section>
          <GroupTasks group={group} onAdd={() => openTaskForm()} />
        </div>

        <InfoPanel panel={sidePanel} title={SIDE_PANEL_TITLE}>
          <InfoSection title="Thông tin chung" storageKey={GENERAL_STORAGE_KEY} rows={generalRows} />
          <SourceItemTagsSection item={group} storageKey={TAGS_STORAGE_KEY} />
          <OwnerShareSection item={group} noun="tổ hợp" storageKey={SHARE_STORAGE_KEY} onShare={() => setSharing(true)} />
          <PanelSection title="Lịch sử" count={group.history.length} storageKey={HISTORY_STORAGE_KEY}>
            <Timeline events={historyEvents(group)} />
          </PanelSection>
        </InfoPanel>
      </InfoPanelColumns>

      <SourceGroupFormDialog target={editing ? { kind: 'edit', group } : null} onClose={() => setEditing(false)} onSubmit={(result) => scheduleSave(group, result, changedShares(group.shared, result.placement.sharedTeamIds))} />
      <GroupFilePreview target={previewing} onClose={() => setPreviewing(null)} />
      <TaskFormDialog target={taskForm} onClose={() => setTaskForm(null)} />
      <ShareSourceDialog item={sharing ? group : null} onClose={() => setSharing(false)} onSubmit={(teamIds) => scheduleShare(group.id, group.title, teamIds)} />
    </div>
  );
}

/**
 * Khung Công việc của tổ hợp (taskListCard của bản mẫu): như Công việc gắn nguồn này (tìm, lọc riêng cho từng tổ hợp); + Thêm việc luôn hiện.
 * @param group  tổ hợp
 * @param onAdd  mở hộp Thêm việc mới chọn sẵn tổ hợp này
 * @returns      khung danh sách
 */
function GroupTasks({ group, onAdd }: { group: SourceGroupDetail; onAdd: () => void }) {
  const scope = { groupId: group.id };
  const view = useTaskListView(`group.${group.id}.tasks`);
  const fields = useTaskListFields(scope);
  return (
    <TaskListCard
      key={group.id}
      scope={scope}
      title="Công việc của tổ hợp"
      showTeam
      view={view}
      fields={fields}
      searchPlaceholder="Tìm theo tên, nội dung việc, nhóm, người tạo, người theo dõi, người thực hiện"
      backTo={{ label: 'Tổ hợp', path: sourceGroupPagePath(group.id) }}
      actions={
        <Button variant="primary" onClick={onAdd}>
          + Thêm việc
        </Button>
      }
    />
  );
}

/**
 * Các mốc Lịch sử của tổ hợp: tạo tổ hợp (chấm màu nhấn), thêm nguồn (liên kết sang nguồn), tải lên tệp riêng, gắn vào việc (liên kết sang việc, chấm màu trạng thái hiện của việc).
 * @param group  tổ hợp
 * @returns      mốc cho Timeline, cũ nhất trước
 */
function historyEvents(group: SourceGroupDetail): TimelineEvent[] {
  return group.history.map((event) => ({
    what:
      event.kind === 'link' && event.task ? (
        <>
          Gắn vào việc{' '}
          <Link to={taskPagePath(event.task.id)}>
            #{event.task.id} {event.task.title}
          </Link>
        </>
      ) : event.kind === 'addSource' && event.source ? (
        <>
          Thêm nguồn <Link to={sourcePagePath(event.source.id)}>{event.source.title}</Link>
        </>
      ) : event.kind === 'addFiles' ? (
        `Tải lên ${event.fileCount} tệp riêng`
      ) : (
        'Tạo tổ hợp'
      ),
    who: event.ai ? 'AI' : (event.by?.name ?? '—'),
    at: event.at,
    color: event.task ? TASK_STATUS_COLOR[event.task.status] : event.kind === 'create' ? 'var(--accent)' : undefined,
  }));
}
