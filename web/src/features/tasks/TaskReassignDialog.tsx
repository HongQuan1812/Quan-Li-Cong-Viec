/* Hộp Đổi người (openForm 'reassign' của bản mẫu): nút Đổi người ở mục Người liên quan, việc đã giao chưa xong, người có quyền Duyệt và giao việc.
   Tên việc, câu nhắc người mới phải tiếp nhận, ô Theo dõi, Thực hiện. Người còn giữ giữ mốc tiếp nhận, xong phần việc; chưa đủ người tiếp nhận thì việc về Đã giao.
   Bấm Lưu thì đóng hộp, chờ 10 giây hoàn tác rồi mới gửi. */
import { useState, type FormEvent } from 'react';
import { taskPeopleErrors, type TaskDetail, type TaskFormErrors } from '@qlcv/shared';
import { useTaskAssignees } from '../../api/tasks';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { TaskPeopleFields, type TaskPlanChange } from './TaskPlanFields';
import { taskPlanDraftOf } from './taskPlanDraft';
import { useTaskActions } from './useTaskActions';
import styles from './TaskFormDialog.module.css';
import { Form } from '../../components/Form';

/**
 * Hộp Đổi người.
 * @param task     việc đang đổi người; đóng: null
 * @param onClose  đóng hộp
 * @returns        hộp thoại
 */
export function TaskReassignDialog({ task, onClose }: { task: TaskDetail | null; onClose: () => void }) {
  return (
    <Modal open={!!task} onClose={onClose} title="Đổi người">
      {task && <TaskReassignForm task={task} onClose={onClose} />}
    </Modal>
  );
}

/**
 * Form trong hộp Đổi người.
 * @param task     việc đang đổi người
 * @param onClose  đóng hộp
 * @returns        form
 */
function TaskReassignForm({ task, onClose }: { task: TaskDetail; onClose: () => void }) {
  const { scheduleReassign } = useTaskActions();
  const assignees = useTaskAssignees(task.team.id, true);
  const [plan, setPlan] = useState(() => taskPlanDraftOf(task));
  const [errors, setErrors] = useState<TaskFormErrors>({});

  /** Đổi ô người; bỏ câu lỗi của ô vừa sửa. */
  const changePlan: TaskPlanChange = (changes, field) => {
    setPlan((current) => ({ ...current, ...changes }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  /**
   * Bấm Lưu: phải đủ người, đóng hộp, hẹn gửi sau 10 giây.
   * @param event  sự kiện gửi form
   */
  function submit(event: FormEvent) {
    event.preventDefault();
    const people = { followerId: plan.followerId, doerIds: plan.doerIds };
    const found = taskPeopleErrors(people);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    scheduleReassign(task, people);
    onClose();
  }

  return (
    <Form className={styles.form} onSubmit={submit}>
      <div>
        <b>{task.title}</b>
        <p className={styles.note}>Người mới được thêm vào phải tiếp nhận công việc.</p>
      </div>
      <TaskPeopleFields draft={plan} onChange={changePlan} errors={errors} people={assignees.data ?? []} peopleRequired modeSwitch={false} />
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
