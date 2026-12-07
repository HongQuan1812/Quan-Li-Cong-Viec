/* Hộp "Thêm việc mới" (openForm của bản mẫu, docs 04 mục Thêm việc). Việc vào đâu theo quyền (taskCreateMode):
   chỉ Thêm việc → "Thêm, chờ duyệt": chọn trước phân công, thời gian được (người không bắt buộc), duyệt xong mới giao / mở đăng kí ·
   có Duyệt và giao → giao ngay ("Thêm và giao") hoặc mở đăng kí ngay ("Mở đăng kí") · nhóm cá nhân → mình làm, mình theo dõi, không có ô phân công.
   Khung thời gian lặp lại: Tạo thành một việc cho cả đợt, hoặc mỗi buổi một việc riêng. Nhóm công việc (4e), Nguồn (bước Nguồn) thêm sau. */
import { useState, type FormEvent } from 'react';
import { EMPTY_RICH_TEXT_DOC, TASK_MESSAGES, taskCreateErrors, taskCreatedMessage, vietnamNow, type CreateTaskRequest, type RichTextDoc, type TaskFormErrors } from '@qlcv/shared';
import { useCreateTask, useTaskAssignees } from '../../api/tasks';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { FieldGroup } from '../../components/FieldGroup';
import { Modal } from '../../components/Modal';
import { RichTextEditor } from '../../components/rich-text/RichTextEditor';
import { useToast } from '../../components/Toast';
import { flash } from '../../lib/flash';
import { useAuth } from '../auth/useAuth';
import { TaskPeopleFields, TaskTimeField, type TaskPlanChange } from './TaskPlanFields';
import { emptyTaskPlanDraft, taskPlanOf } from './taskPlanDraft';
import { taskFlashKey } from './TaskRow';
import styles from './TaskFormDialog.module.css';

/** Thêm việc vào đâu: nhóm (kèm cách thêm theo quyền) hoặc nhóm cá nhân (Việc của tôi). */
export type TaskFormTarget = { teamId: string; mode: 'assign' | 'propose' } | { teamId: null; mode: 'personal' };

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
  const withPeople = target.mode !== 'personal';
  const peopleRequired = target.mode === 'assign';
  const assignees = useTaskAssignees(target.teamId ?? '', withPeople);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState<RichTextDoc | null>(null);
  // Thêm và giao: người theo dõi chọn sẵn là mình (như bản mẫu); thêm chờ duyệt: để trống
  const [plan, setPlan] = useState(() => emptyTaskPlanDraft(peopleRequired ? user.id : ''));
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
   * Bấm Thêm: kiểm các ô như máy chủ, gửi, báo theo trạng thái (và số việc) vừa thêm, các dòng việc chớp sáng.
   * @param event  sự kiện gửi form
   */
  async function submit(event: FormEvent) {
    event.preventDefault();
    const taskInput: CreateTaskRequest = { title, content: content ?? EMPTY_RICH_TEXT_DOC, ...taskPlanOf(plan), split: plan.split };
    const found = taskCreateErrors(taskInput, peopleRequired, vietnamNow());
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    try {
      const { tasks } = await createTask.mutateAsync({ teamId: target.teamId, taskInput });
      toast(taskCreatedMessage(tasks[0]!.status as keyof typeof TASK_MESSAGES.created, tasks.length), 'success');
      flash(tasks.map((task) => taskFlashKey(task.id)));
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : TASK_MESSAGES[422], 'error');
    }
  }

  // Chữ trên nút Thêm: chờ duyệt · mở đăng kí ngay · giao ngay
  const submitLabel = target.mode === 'propose' ? 'Thêm, chờ duyệt' : withPeople && plan.assignMode === 'signup' ? 'Mở đăng kí' : 'Thêm và giao';

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {target.mode === 'personal' && <p className={styles.note}>Việc cá nhân: chỉ mình bạn thấy, bạn tự làm và tự theo dõi.</p>}
      {target.mode === 'propose' && (
        <p className={styles.note}>Việc bạn thêm nằm ở Chờ duyệt. Phân công bạn chọn chưa có hiệu lực: người có quyền Duyệt và giao việc xem lại, đổi được, duyệt xong mới giao.</p>
      )}

      <FieldGroup title="Công việc">
        <Field label="Tên công việc" required error={errors.title}>
          <input
            autoComplete="off"
            placeholder="VD: Rà soát danh sách sinh viên dự thi"
            value={title}
            aria-invalid={!!errors.title}
            autoFocus
            onChange={(event) => {
              setTitle(event.target.value);
              clearError('title');
            }}
          />
        </Field>
        <Field label="Nội dung" required error={errors.content} tag="div">
          <RichTextEditor
            label="Nội dung"
            placeholder="Mô tả cần làm gì, kết quả cần có. Gõ - để gạch đầu dòng, Ctrl+B để in đậm…"
            value={content}
            invalid={!!errors.content}
            tall
            onChange={(nextContent) => {
              setContent(nextContent);
              clearError('content');
            }}
          />
        </Field>
      </FieldGroup>

      {withPeople && (
        <FieldGroup title="Phân công">
          <TaskPeopleFields draft={plan} onChange={changePlan} errors={errors} people={assignees.data ?? []} peopleRequired={peopleRequired} />
        </FieldGroup>
      )}

      <FieldGroup title="Thời gian" required>
        <TaskTimeField draft={plan} onChange={changePlan} error={errors.when} hideLabel split />
      </FieldGroup>

      <div className={styles.actions}>
        <Button variant="ghost" onClick={onClose} disabled={createTask.isPending}>
          Hủy
        </Button>
        <Button variant="primary" type="submit" disabled={createTask.isPending}>
          {createTask.isPending ? 'Đang lưu…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
