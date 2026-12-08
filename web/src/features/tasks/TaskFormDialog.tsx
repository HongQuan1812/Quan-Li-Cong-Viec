/* Hộp "Thêm việc mới" (openForm của bản mẫu, docs 04 mục Thêm việc). Việc vào đâu theo quyền (taskCreateMode):
   chỉ Thêm việc → "Thêm, chờ duyệt": chọn trước phân công, thời gian được (người không bắt buộc), duyệt xong mới giao / mở đăng kí ·
   có Duyệt và giao → giao ngay ("Thêm và giao") hoặc mở đăng kí ngay ("Mở đăng kí") · nhóm cá nhân → mình làm, mình theo dõi, không có ô phân công.
   Khung thời gian lặp lại: Tạo thành một việc cho cả đợt, hoặc mỗi buổi một việc riêng. Ô Nhóm công việc: danh sách của nhóm (việc cá nhân: của tôi).
   Ô Nguồn (có quyền xem nguồn ở nhóm): chọn một nguồn, hoặc thêm nguồn mới (lưu nguồn trước, rồi thêm việc); thêm từ trang nguồn thì chọn sẵn nguồn đó. */
import { useState, type FormEvent } from 'react';
import {
  CITE_MESSAGES,
  EMPTY_RICH_TEXT_DOC,
  TASK_MESSAGES,
  taskCreateErrors,
  taskCreatedMessage,
  vietnamNow,
  type CreateTaskRequest,
  type RichTextDoc,
  type TaskFormErrors,
  type TaskWorkGroupInput,
} from '@qlcv/shared';
import { useSaveTaskCites } from '../../api/cites';
import { useCreateSource } from '../../api/sources';
import { useCreateTask, useTaskAssignees } from '../../api/tasks';
import { Button } from '../../components/Button';
import { dateTimeValueOf } from '../../components/DateTimeInput';
import { FieldGroup } from '../../components/FieldGroup';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { flash } from '../../lib/flash';
import { useAuth } from '../auth/useAuth';
import { TaskPeopleFields, TaskTimeField, type TaskPlanChange } from './TaskPlanFields';
import { TaskSourceField } from './TaskSourceField';
import { saveTaskSources, taskCiteInputsOf, taskSourceDraftAfterSave, taskSourceDraftOf } from './taskSourceDraft';
import { emptyTaskPlanDraft, taskPlanOf } from './taskPlanDraft';
import { taskKey } from './taskKey';
import { TaskTextFields } from './TaskTextFields';
import { TaskWorkGroupField } from './TaskWorkGroupField';
import styles from './TaskFormDialog.module.css';

/** Thêm việc vào đâu: nhóm (kèm cách thêm theo quyền) hoặc nhóm cá nhân (Việc của tôi). */
export type TaskFormTarget = ({ teamId: string; mode: 'assign' | 'propose' } | { teamId: null; mode: 'personal' }) & {
  /** bấm + ở một ngày / ô giờ của Lịch: điền sẵn khung thời gian 'YYYY-MM-DDTHH:mm' (openCalDay của bản mẫu) */
  time?: { start: string; end: string };
  /** + Thêm việc ở trang nguồn: chọn sẵn nguồn đó */
  sourceId?: string;
};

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
  return (
    <Modal open={!!target} onClose={onClose} title="Thêm việc mới">
      {target && <TaskForm target={target} onClose={onClose} />}
    </Modal>
  );
}

/**
 * Form trong hộp Thêm việc mới.
 * @param target   thêm vào đâu
 * @param onClose  đóng hộp
 * @returns        form
 */
function TaskForm({ target, onClose }: { target: TaskFormTarget; onClose: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const createTask = useCreateTask();
  const createSource = useCreateSource();
  const saveTaskCites = useSaveTaskCites();
  const withPeople = target.mode !== 'personal';
  const peopleRequired = target.mode === 'assign';
  const assignees = useTaskAssignees(target.teamId ?? '', withPeople);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState<RichTextDoc | null>(null);
  const [workGroup, setWorkGroup] = useState<TaskWorkGroupInput>(null);
  const [sourceDraft, setSourceDraft] = useState(() => taskSourceDraftOf(target.sourceId ? [{ id: target.sourceId, fileId: null }] : [], []));
  // Thêm và giao: người theo dõi chọn sẵn là mình (như bản mẫu); thêm chờ duyệt: để trống
  const [plan, setPlan] = useState(() => {
    const empty = emptyTaskPlanDraft(peopleRequired ? user.id : '');
    return target.time ? { ...empty, timeKind: 'span' as const, start: dateTimeValueOf(target.time.start), end: dateTimeValueOf(target.time.end) } : empty;
  });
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
   * Bấm Thêm: kiểm các ô như máy chủ, lưu nguồn mới (nếu có), gửi, báo theo trạng thái (và số việc) vừa thêm, các dòng việc chớp sáng.
   * Lưu được nguồn mà thêm việc lỗi: ô Nguồn chọn sẵn nguồn vừa lưu, bấm Thêm lại không lưu nguồn lần nữa.
   * @param event  sự kiện gửi form
   */
  async function submit(event: FormEvent) {
    event.preventDefault();
    const taskInput: CreateTaskRequest = { title, content: content ?? EMPTY_RICH_TEXT_DOC, workGroup, ...taskPlanOf(plan), split: plan.split, sourceIds: [] };
    const found = taskCreateErrors(taskInput, peopleRequired, vietnamNow());
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    try {
      const saved = await saveTaskSources(sourceDraft, (newSource) => createSource.mutateAsync(newSource));
      const cites = taskCiteInputsOf(sourceDraft, saved);
      taskInput.sourceIds = saved.sourceIds;
      setSourceDraft(taskSourceDraftAfterSave(sourceDraft, saved));
      const { tasks } = await createTask.mutateAsync({ teamId: target.teamId, taskInput });
      toast(taskCreatedMessage(tasks[0]!.status as keyof typeof TASK_MESSAGES.created, tasks.length), 'success');
      // Đoạn trích nháp: lưu vào từng việc vừa thêm; lỗi thì báo, việc vẫn đã thêm (không thêm lại khi bấm lần nữa)
      if (cites?.length) {
        await Promise.all(tasks.map((task) => saveTaskCites.mutateAsync({ taskId: task.id, body: { cites } }))).catch((error: unknown) =>
          toast(error instanceof Error ? error.message : CITE_MESSAGES[422], 'error'),
        );
      }
      flash(tasks.map((task) => taskKey(task.id)));
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : TASK_MESSAGES[422], 'error');
    }
  }

  const saving = createTask.isPending || createSource.isPending || saveTaskCites.isPending;
  // Chữ trên nút Thêm: chờ duyệt · mở đăng kí ngay · giao ngay
  const submitLabel = target.mode === 'propose' ? 'Thêm, chờ duyệt' : withPeople && plan.assignMode === 'signup' ? 'Mở đăng kí' : 'Thêm và giao';

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {target.mode === 'personal' && <p className={styles.note}>Việc cá nhân: chỉ mình bạn thấy, bạn tự làm và tự theo dõi.</p>}
      {target.mode === 'propose' && (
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
        <TaskWorkGroupField
          scope={target.teamId ? { teamId: target.teamId } : 'mine'}
          value={workGroup}
          error={errors.workGroup}
          onChange={(nextWorkGroup) => {
            setWorkGroup(nextWorkGroup);
            clearError('workGroup');
          }}
        />
      </TaskTextFields>

      {withPeople && (
        <FieldGroup title="Phân công">
          <TaskPeopleFields draft={plan} onChange={changePlan} errors={errors} people={assignees.data ?? []} peopleRequired={peopleRequired} />
        </FieldGroup>
      )}

      <FieldGroup title="Thời gian" required>
        <TaskTimeField draft={plan} onChange={changePlan} error={errors.when} hideLabel split />
      </FieldGroup>

      <TaskSourceField teamId={target.teamId} taskTitle={title} draft={sourceDraft} onChange={setSourceDraft} />

      <div className={styles.actions}>
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          Hủy
        </Button>
        <Button variant="primary" type="submit" disabled={saving}>
          {saving ? 'Đang lưu…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
