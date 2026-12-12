/* Hộp "Thêm việc mới" (openForm của bản mẫu, docs 04 mục Thêm việc). Ô Thuộc nhóm (khác bản mẫu): Cá nhân và mọi nhóm mình ở, chọn sẵn chỗ đang đứng;
   nhóm không có quyền Thêm việc, hoặc không dùng được nguồn đang chọn: báo lỗi, khóa nút Thêm. Việc vào đâu theo quyền ở nhóm đã chọn (taskCreateMode):
   chỉ Thêm việc → "Thêm, chờ duyệt": chọn trước phân công, thời gian được (người không bắt buộc), duyệt xong mới giao / mở đăng kí ·
   có Duyệt và giao → giao ngay ("Thêm và giao") hoặc mở đăng kí ngay ("Mở đăng kí") · nhóm cá nhân → mình làm, mình theo dõi, không có ô phân công.
   Đổi nhóm: Tag nhóm, Phân công về trống, ô Nguồn theo nhóm mới. Khung thời gian lặp lại: Tạo thành một việc cho cả đợt, hoặc mỗi buổi một việc riêng.
   Ô tag: Tag nhóm <nhóm đã chọn> (gửi cùng việc), Tag cá nhân (gắn cho từng việc vừa thêm); Cá nhân chỉ có Tag cá nhân.
   Ô Nguồn (có quyền xem nguồn ở nhóm): chọn một nguồn hoặc một tổ hợp, hoặc thêm nguồn / tổ hợp mới (lưu trước, rồi thêm việc);
   thêm từ trang nguồn / trang tổ hợp thì chọn sẵn nguồn / tổ hợp đó. */
import { useState, type FormEvent } from 'react';
import {
  CITE_MESSAGES,
  EMPTY_RICH_TEXT_DOC,
  TAG_MESSAGES,
  TASK_MESSAGES,
  canCreateTask,
  taskCreateMode,
  taskCreateErrors,
  taskCreatedMessage,
  vietnamNow,
  type Cite,
  type CreateTaskRequest,
  type RichTextDoc,
  type TaskFormErrors,
  type TaskSummary,
  type TagInput,
  type Team,
  teamAccessOf,
} from '@qlcv/shared';
import { useSaveTaskCites } from '../../api/cites';
import { useSourceGroupPick } from '../../api/sourceGroups';
import { useSourcePick } from '../../api/sources';
import { fetchTask, useCreateTask, useTaskAssignees } from '../../api/tasks';
import { useMyTeams } from '../../api/teams';
import { Button } from '../../components/Button';
import { dateTimeValueOf } from '../../components/DateTimeInput';
import { FieldGroup } from '../../components/FieldGroup';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { revealTasks } from './openTaskGroups';
import { useAuth } from '../auth/useAuth';
import { useCreateGroupFromForm } from '../source-groups/useSourceGroupActions';
import { OwnerTeamField } from '../teams/OwnerTeamField';
import { TaskPeopleFields, TaskTimeField, type TaskPlanChange } from './TaskPlanFields';
import { TaskSourceField } from './TaskSourceField';
import { NEW_GROUP_ID, NEW_SOURCE_ID, saveTaskSources, taskCiteInputsOf, taskSourceDraftAfterSave, taskSourceDraftOf, type TaskSourceDraft } from './taskSourceDraft';
import { emptyTaskPlanDraft, taskPlanOf } from './taskPlanDraft';
import { TaskTextFields } from './TaskTextFields';
import { TagLayerFields } from '../tags/TagLayerFields';
import { changedTagLayers, newTagLayers, ownerTagLayerKey, type TagValues } from '../tags/tagLayers';
import { useSetMyTaskTags } from '../../api/tags';
import styles from './TaskFormDialog.module.css';
import { Form } from '../../components/Form';
import { useCreateSourceFromForm } from '../sources/useCreateSourceFromForm';

/** Mở hộp: ô Thuộc nhóm chọn sẵn (Cá nhân: null), khung thời gian, nguồn chọn sẵn, đoạn trích nháp. */
export interface TaskFormTarget {
  teamId: string | null;
  /** bấm + ở một ngày / ô giờ của Lịch: điền sẵn khung thời gian 'YYYY-MM-DDTHH:mm' (openCalDay của bản mẫu) */
  time?: { start: string; end: string };
  /** + Thêm việc ở trang nguồn: chọn sẵn nguồn đó (id, id tệp gốc) */
  source?: { id: string; fileId: string };
  /** + Thêm việc ở trang tổ hợp: chọn sẵn tổ hợp đó (id, các nguồn: id, id tệp gốc; id các tệp riêng) */
  group?: { id: string; sources: { id: string; fileId: string }[]; fileIds: string[] };
  /** ＋ Việc mới từ đoạn trích này (Trình Preview ở trang nguồn, tệp riêng ở trang tổ hợp): đoạn trích nháp của việc đang soạn */
  cites?: readonly Cite[];
  /** gọi khi đã thêm việc (trước khi đóng hộp), với các việc vừa thêm */
  onCreated?: (tasks: readonly TaskSummary[]) => void;
}

interface TaskFormDialogProps {
  /** đang mở: thêm vào đâu; đóng: null */
  target: TaskFormTarget | null;
  onClose: () => void;
}

/**
 * Hộp Thêm việc mới.
 * @param props  xem TaskFormDialogProps
 * @returns      hộp thoại
 */
export function TaskFormDialog({ target, onClose }: TaskFormDialogProps) {
  // Chờ tải xong các nhóm: cách thêm (giao ngay / chờ duyệt) quyết định người theo dõi chọn sẵn
  const myTeams = useMyTeams().data;
  return (
    <Modal open={!!target} onClose={onClose} title="Thêm việc mới">
      {target && myTeams && <TaskForm target={target} myTeams={myTeams} onClose={onClose} />}
    </Modal>
  );
}

/**
 * Lỗi của ô Thuộc nhóm.
 * @param canCreate    có quyền Thêm việc ở nhóm đã chọn (Cá nhân: có)
 * @param sourceDraft  ô Nguồn
 * @param pick         nguồn chọn được ở nhóm đã chọn; chưa tải: undefined
 * @param groupPick    tổ hợp chọn được ở nhóm đã chọn; chưa tải: undefined
 * @returns            câu báo; không lỗi, chưa tải: undefined
 */
function ownerTeamErrorOf(
  canCreate: boolean,
  sourceDraft: TaskSourceDraft,
  pick: ReturnType<typeof useSourcePick>['data'],
  groupPick: ReturnType<typeof useSourceGroupPick>['data'],
): string | undefined {
  if (!canCreate) return TASK_MESSAGES.teamCannotCreate;
  if (sourceDraft.mode === 'file') return sourceDraft.newFile && pick && !(pick.canView && pick.canAdd) ? TASK_MESSAGES.teamCannotUseFile : undefined;
  if (sourceDraft.mode === 'group') {
    const pickedGroup = sourceDraft.pickedGroup;
    if (!pickedGroup || !pick || !groupPick) return undefined;
    const usable = pick.canView && (pickedGroup === NEW_GROUP_ID ? groupPick.canAdd : groupPick.groups.some((group) => group.id === pickedGroup));
    return usable ? undefined : TASK_MESSAGES.teamCannotUseGroup;
  }
  const picked = sourceDraft.picked;
  if (!picked || !pick) return undefined;
  const usable = pick.canView && (picked === NEW_SOURCE_ID ? pick.canAdd : pick.sources.some((source) => source.id === picked));
  return usable ? undefined : TASK_MESSAGES.teamCannotUseSource;
}

/**
 * Form trong hộp Thêm việc mới.
 * @param target   chọn sẵn
 * @param myTeams  các nhóm mình ở (ô Thuộc nhóm)
 * @param onClose  đóng hộp
 * @returns        form
 */
function TaskForm({ target, myTeams, onClose }: { target: TaskFormTarget; myTeams: readonly Team[]; onClose: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const createTask = useCreateTask();
  const createSource = useCreateSourceFromForm();
  const createGroup = useCreateGroupFromForm();
  const saveTaskCites = useSaveTaskCites();
  const setMyTaskTags = useSetMyTaskTags();

  // Thuộc nhóm: cách thêm theo quyền ở nhóm đã chọn
  const [teamId, setTeamId] = useState(target.teamId);
  const team = myTeams.find((one) => one.id === teamId);
  const access = team ? teamAccessOf(team, user.id) : null;
  const mode = access ? taskCreateMode(access) : 'personal';
  const canCreate = !access || canCreateTask(access);
  const withPeople = mode !== 'personal';
  const peopleRequired = mode === 'assign';
  const assignees = useTaskAssignees(teamId ?? '', withPeople);
  const sourcePick = useSourcePick(teamId).data;
  const groupPick = useSourceGroupPick(teamId, !!sourcePick?.canView).data;
  const [title, setTitle] = useState('');
  const [content, setContent] = useState<RichTextDoc | null>(null);
  // Các ô tag: Tag nhóm <nhóm đã chọn> (gửi cùng việc; Cá nhân: không có), Tag cá nhân (lưu sau khi thêm việc)
  const tagLayers = newTagLayers(team ? { id: team.id, name: team.name } : null);
  const ownerKey = ownerTagLayerKey(teamId);
  const [tagValues, setTagValues] = useState<TagValues>({});
  const [sourceDraft, setSourceDraft] = useState(() =>
    target.group ? taskSourceDraftOf(target.group.sources, target.cites ?? [], target.group) : taskSourceDraftOf(target.source ? [target.source] : [], target.cites ?? []),
  );
  // Thêm và giao: người theo dõi chọn sẵn là mình (như bản mẫu); thêm chờ duyệt: để trống
  const [plan, setPlan] = useState(() => {
    const empty = emptyTaskPlanDraft(peopleRequired ? user.id : '');
    return target.time ? { ...empty, timeKind: 'span' as const, start: dateTimeValueOf(target.time.start), end: dateTimeValueOf(target.time.end) } : empty;
  });
  const [errors, setErrors] = useState<TaskFormErrors>({});
  const ownerTeamError = ownerTeamErrorOf(canCreate, sourceDraft, sourcePick, groupPick);

  /**
   * Đổi Thuộc nhóm: Tag nhóm, Phân công về trống (Tag cá nhân giữ nguyên) (giao ngay: người theo dõi chọn sẵn là mình); nguồn mới, tổ hợp mới lưu vào nhóm mới.
   * @param nextTeamId  nhóm mới; Cá nhân: null
   */
  function changeTeam(nextTeamId: string | null) {
    const nextTeam = myTeams.find((one) => one.id === nextTeamId);
    const assignsNow = !!nextTeam && taskCreateMode(teamAccessOf(nextTeam, user.id)) === 'assign';
    const { assignMode, followerId, doerIds, need, closeAt } = emptyTaskPlanDraft(assignsNow ? user.id : '');
    setTeamId(nextTeamId);
    setTagValues((current) => ({ [ownerTagLayerKey(null)]: current[ownerTagLayerKey(null)] ?? [] }));
    setPlan((current) => ({ ...current, assignMode, followerId, doerIds, need, closeAt }));
    setSourceDraft((current) => ({
      ...current,
      newSource: current.newSource && { ...current.newSource, sourceInput: { ...current.newSource.sourceInput, teamId: nextTeamId } },
      newGroup: current.newGroup && { ...current.newGroup, placement: { ...current.newGroup.placement, teamId: nextTeamId } },
    }));
    setErrors((current) => ({ ...current, tags: undefined, followerId: undefined, doerIds: undefined, need: undefined, closeAt: undefined }));
  }

  /**
   * Bỏ lỗi của một ô khi người dùng sửa ô đó.
   * @param field  tên ô
   */
  const clearError = (field: keyof TaskFormErrors) => setErrors((current) => ({ ...current, [field]: undefined }));

  /** Đổi ô phân công, thời gian. */
  const changePlan: TaskPlanChange = (changes, field) => {
    setPlan((current) => ({ ...current, ...changes }));
    clearError(field);
  };

  /**
   * Bấm Thêm: kiểm các ô như máy chủ, lưu nguồn mới (nếu có), gửi, báo theo trạng thái (và số việc) vừa thêm, các dòng việc chớp sáng.
   * Lưu được nguồn mà thêm việc lỗi: ô Nguồn chọn sẵn nguồn vừa lưu, bấm Thêm lại không lưu nguồn lần nữa.
   * @param event  sự kiện gửi form
   */
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (ownerTeamError) return;
    const tags: TagInput[] = tagValues[ownerKey] ?? [];
    const personalTags = teamId ? (changedTagLayers(tagLayers, tagValues, ownerKey)[0]?.tags ?? null) : null;
    const taskInput: CreateTaskRequest = { title, content: content ?? EMPTY_RICH_TEXT_DOC, tags, ...taskPlanOf(plan), split: plan.split, sourceIds: [], groupId: null, file: null };
    const found = taskCreateErrors(taskInput, peopleRequired, vietnamNow());
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    try {
      const saved = await saveTaskSources(sourceDraft, { createSource: createSource.create, createGroup: createGroup.create });
      taskInput.sourceIds = saved.sourceIds;
      taskInput.groupId = saved.groupId;
      taskInput.file = saved.file;
      setSourceDraft(taskSourceDraftAfterSave(sourceDraft, saved));
      const { tasks } = await createTask.mutateAsync({ teamId, taskInput, upload: saved.upload });
      toast(taskCreatedMessage(tasks[0]!.status as keyof typeof TASK_MESSAGES.created, tasks.length), 'success');
      // Tệp riêng mới: lấy id tệp thật (các việc tách buổi dùng chung một tệp) để đổi đoạn trích nháp sang
      const taskFileId = saved.file && saved.file.kind !== 'keep' ? ((await fetchTask(tasks[0]!.id).catch(() => null))?.file?.id ?? null) : null;
      const cites = taskCiteInputsOf(sourceDraft, saved, taskFileId);
      // Đoạn trích nháp: lưu vào từng việc vừa thêm; lỗi thì báo, việc vẫn đã thêm (không thêm lại khi bấm lần nữa)
      if (cites?.length) {
        await Promise.all(tasks.map((task) => saveTaskCites.mutateAsync({ taskId: task.id, body: { cites } }))).catch((error: unknown) =>
          toast(error instanceof Error ? error.message : CITE_MESSAGES[422], 'error'),
        );
      }
      // Tag cá nhân: gắn cho từng việc vừa thêm; lỗi thì báo, việc vẫn đã thêm
      if (personalTags) {
        await Promise.all(tasks.map((task) => setMyTaskTags.mutateAsync({ taskId: task.id, tags: personalTags }))).catch((error: unknown) =>
          toast(error instanceof Error ? error.message : TAG_MESSAGES[422], 'error'),
        );
      }
      revealTasks(tasks, user.id);
      target.onCreated?.(tasks);
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : TASK_MESSAGES[422], 'error');
    }
  }

  const saving = createTask.isPending || createSource.isPending || createGroup.isPending || saveTaskCites.isPending || setMyTaskTags.isPending;
  // Chữ trên nút Thêm: chờ duyệt · mở đăng kí ngay · giao ngay
  const submitLabel = mode === 'propose' ? 'Thêm, chờ duyệt' : withPeople && plan.assignMode === 'signup' ? 'Mở đăng kí' : 'Thêm và giao';

  return (
    <Form className={styles.form} onSubmit={submit}>
      {mode === 'personal' && <p className={styles.note}>Việc cá nhân: chỉ mình bạn thấy, bạn tự làm và tự theo dõi.</p>}
      {canCreate && mode === 'propose' && (
        <p className={styles.note}>Việc bạn thêm nằm ở Chờ duyệt. Phân công bạn chọn chưa có hiệu lực: người có quyền Duyệt và giao việc xem lại, đổi được, duyệt xong mới giao.</p>
      )}

      <TaskTextFields
        title={title}
        content={content}
        errors={errors}
        onTitleChange={(nextTitle) => {
          setTitle(nextTitle);
          clearError('title');
        }}
        onContentChange={(nextContent) => {
          setContent(nextContent);
          clearError('content');
        }}
      >
        <OwnerTeamField value={teamId} teams={myTeams} error={ownerTeamError} onChange={changeTeam} />
        <TagLayerFields
          kind="task"
          layers={tagLayers}
          values={tagValues}
          error={errors.tags}
          onChange={(key, nextTags) => {
            setTagValues((current) => ({ ...current, [key]: nextTags }));
            clearError('tags');
          }}
        />
      </TaskTextFields>

      {withPeople && (
        <FieldGroup title="Phân công" collapsible={!peopleRequired}>
          <TaskPeopleFields draft={plan} onChange={changePlan} errors={errors} people={assignees.data ?? []} peopleRequired={peopleRequired} />
        </FieldGroup>
      )}

      <FieldGroup title="Thời gian" required>
        <TaskTimeField draft={plan} onChange={changePlan} error={errors.when} hideLabel split />
      </FieldGroup>

      <TaskSourceField teamId={teamId} taskTitle={title} draft={sourceDraft} onChange={setSourceDraft} />

      <div className={styles.actions}>
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          Hủy
        </Button>
        <Button variant="primary" type="submit" disabled={saving || !!ownerTeamError} title={ownerTeamError}>
          {saving ? 'Đang lưu…' : submitLabel}
        </Button>
      </div>
    </Form>
  );
}
