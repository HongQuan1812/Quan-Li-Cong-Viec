/* Hộp Sửa công việc (openForm 'full' / 'edit' của bản mẫu): mở như lúc thêm việc, điền sẵn mọi thông tin.
   Ai xem được việc cũng mở được: không sửa được việc thì mọi ô khóa, chỉ đổi được Tag cá nhân (docs 04, mục Sửa, đổi người, xóa).
   Công việc (tên, nội dung, Thuộc nhóm: khóa, Tag nhóm <tên nhóm>, Tag cá nhân; việc cá nhân chỉ có Tag cá nhân) · Phân công (Theo dõi, Thực hiện: chỉ khi việc đã giao
   và người sửa có quyền Duyệt và giao việc; người còn giữ giữ mốc như Đổi người) · Thời gian.
   Nguồn (có quyền xem nguồn ở nhóm của việc): đổi nguồn, thêm nguồn mới (lưu khi hết 10 giây hoàn tác, trước khi sửa việc).
   Việc Chờ duyệt đổi người ở khung Dự kiến giao việc. Bấm Lưu thì đóng hộp, chờ 10 giây hoàn tác rồi mới gửi (lưu việc, rồi Tag cá nhân nếu có đổi). */
import { useState, type FormEvent } from 'react';
import { TAG_MESSAGES, canEditTask, canReassignTask, taskEditErrors, type EditTaskRequest, type RichTextDoc, type TaskDetail, type TaskFormErrors, type TagInput } from '@qlcv/shared';
import { useTaskCites } from '../../api/cites';
import { useTaskAssignees } from '../../api/tasks';
import { Button } from '../../components/Button';
import { FieldGroup } from '../../components/FieldGroup';
import { Modal } from '../../components/Modal';
import { TaskPeopleFields, TaskTimeField, type TaskPlanChange } from './TaskPlanFields';
import { TaskSourceField, useHasSourceField } from './TaskSourceField';
import { taskSourceDraftOf } from './taskSourceDraft';
import { taskPlanDraftOf, taskPlanOf } from './taskPlanDraft';
import { TaskTextFields } from './TaskTextFields';
import { TagLayerFields } from '../tags/TagLayerFields';
import { changedTagLayers, ownerTagLayerKey, taskTagLayers, tagValuesOf } from '../tags/tagLayers';
import { useAuth } from '../auth/useAuth';
import { EditedOwnerTeamField } from '../teams/OwnerTeamField';
import { useTaskActions } from './useTaskActions';
import styles from './TaskFormDialog.module.css';
import { Form } from '../../components/Form';

/** Tên hộp: nút Sửa ở đầu trang · nút Sửa ở mục Nội dung của việc Chờ duyệt (như bản mẫu). */
export type TaskEditTitle = 'Sửa công việc' | 'Sửa nội dung';

interface TaskEditDialogProps {
  /** việc đang sửa; đóng: null */
  task: TaskDetail | null;
  title: TaskEditTitle;
  onClose: () => void;
}

/**
 * Hộp Sửa công việc.
 * @param props  xem TaskEditDialogProps
 * @returns      hộp thoại
 */
export function TaskEditDialog({ task, title, onClose }: TaskEditDialogProps) {
  return (
    <Modal open={!!task} onClose={onClose} title={title}>
      {task && <TaskEditForm task={task} onClose={onClose} />}
    </Modal>
  );
}

/**
 * Form trong hộp Sửa công việc.
 * @param task     việc đang sửa
 * @param onClose  đóng hộp
 * @returns        form
 */
function TaskEditForm({ task, onClose }: { task: TaskDetail; onClose: () => void }) {
  const { scheduleEdit } = useTaskActions();
  const canEdit = canEditTask(task.canApprove, task, useAuth().user.id);
  const withPeople = canReassignTask(task.canApprove, task);
  const assignees = useTaskAssignees(task.team.id, withPeople);
  const [title, setTitle] = useState(task.title);
  const [content, setContent] = useState<RichTextDoc | null>(task.content);
  // Các ô tag: ô của nhóm của việc (việc cá nhân: Tag cá nhân) gửi cùng bản sửa, Tag cá nhân lưu riêng sau đó
  const [tagLayers] = useState(() => taskTagLayers(task, canEdit));
  const [tagValues, setTagValues] = useState(() => tagValuesOf(tagLayers));
  const ownerKey = ownerTagLayerKey(task.team.personal ? null : task.team.id);
  const [plan, setPlan] = useState(() => taskPlanDraftOf(task));
  const sourceTeamId = task.team.personal ? null : task.team.id;
  const hasSourceField = useHasSourceField(sourceTeamId);
  const [sourceDraft, setSourceDraft] = useState(() =>
    taskSourceDraftOf(
      task.sources.map((source) => ({ id: source.id, fileId: source.file.id })),
      null,
      task.group && { id: task.group.id, fileIds: task.group.files.map((file) => file.id) },
      task.file,
    ),
  );
  // Đoạn trích đã lưu của việc: tải xong thì thành đoạn trích nháp của form (chưa tải xong thì không gửi, để không xóa nhầm)
  const savedCites = useTaskCites(task.id, hasSourceField).data;
  if (savedCites && !sourceDraft.cites) setSourceDraft({ ...sourceDraft, cites: savedCites.cites });
  const [errors, setErrors] = useState<TaskFormErrors>({});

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
   * Bấm Lưu: kiểm các ô như máy chủ, đóng hộp, hẹn gửi sau 10 giây. Chỉ đổi được tag: chỉ lưu Tag cá nhân (không đổi gì thì chỉ đóng hộp).
   * @param event  sự kiện gửi form
   */
  function submit(event: FormEvent) {
    event.preventDefault();
    const personalTagsOf = (sentKey: string | null) => changedTagLayers(tagLayers, tagValues, sentKey).find((change) => change.teamId === null)?.tags ?? null;
    if (!canEdit) {
      const personalTags = personalTagsOf(null);
      if (personalTags) scheduleEdit(task, null, null, personalTags);
      onClose();
      return;
    }
    const tags: TagInput[] = tagValues[ownerKey] ?? [];
    const { followerId, doerIds, timeKind, due, start, end, allDay, repeat } = taskPlanOf(plan);
    const taskInput: EditTaskRequest = {
      title,
      content: content ?? task.content,
      tags,
      timeKind,
      due,
      start,
      end,
      allDay,
      repeat,
      people: withPeople ? { followerId, doerIds } : null,
      sourceIds: null,
      groupId: null,
      file: null,
    };
    const found = taskEditErrors(taskInput);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    scheduleEdit(task, taskInput, hasSourceField ? sourceDraft : null, personalTagsOf(ownerKey));
    onClose();
  }

  return (
    <Form className={styles.form} onSubmit={submit}>
      {!canEdit && <p className={styles.note}>{TAG_MESSAGES.onlyTags}</p>}
      <TaskTextFields
        title={title}
        content={content}
        errors={errors}
        locked={!canEdit}
        onTitleChange={(nextTitle) => {
          setTitle(nextTitle);
          clearError('title');
        }}
        onContentChange={(nextContent) => {
          setContent(nextContent);
          clearError('content');
        }}
      >
        <EditedOwnerTeamField team={task.team} />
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
        <FieldGroup title="Phân công">
          <TaskPeopleFields draft={plan} onChange={changePlan} errors={errors} people={assignees.data ?? []} peopleRequired modeSwitch={false} />
        </FieldGroup>
      )}

      <FieldGroup title="Thời gian" required locked={!canEdit}>
        <TaskTimeField draft={plan} onChange={changePlan} error={errors.when} hideLabel />
      </FieldGroup>

      <TaskSourceField teamId={sourceTeamId} taskTitle={title} taskId={task.id} current={task.sources} currentGroup={task.group} draft={sourceDraft} onChange={setSourceDraft} locked={!canEdit} />

      <div className={styles.actions}>
        <Button variant="ghost" onClick={onClose}>
          Hủy
        </Button>
        <Button variant="primary" type="submit">
          Lưu
        </Button>
      </div>
    </Form>
  );
}
