/* Khung Phân công của việc Chờ duyệt (khung Duyệt và giao của bản mẫu): người thêm việc và người duyệt thấy giống nhau.
   Chưa chốt nên đổi được người, cách chọn người thực hiện (giao cho người / cho tự đăng kí), thời gian rồi bấm Lưu; chưa ai phải tiếp nhận.
   Người có quyền Duyệt và giao việc bấm Duyệt và giao: lúc đó mới giao cho người, hoặc mới mở đăng kí.
   Người chỉ thấy việc nhờ quyền Xem mọi việc: xem, không đổi được.
   Việc đang chờ giao lại (có người rời nhóm): như Chờ duyệt thường, điền sẵn người còn lại; duyệt thì mọi người, kể cả người cũ được giữ lại, tiếp nhận lại. */
import { useState, type FormEvent } from 'react';
import { TASK_MESSAGES, canEditTaskPlan, taskPlanErrors, vietnamNow, type Person, type TaskDetail, type TaskFormErrors } from '@qlcv/shared';
import { useApproveTask, useSaveTaskPlan, useTaskAssignees } from '../../api/tasks';
import { Button } from '../../components/Button';
import { FieldGroup } from '../../components/FieldGroup';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../features/auth/useAuth';
import { TaskPeopleFields, TaskTimeField, type TaskPlanChange } from '../../features/tasks/TaskPlanFields';
import { taskPlanDraftOf, taskPlanOf } from '../../features/tasks/taskPlanDraft';
import styles from './TaskPage.module.css';
import { Form } from '../../components/Form';

/**
 * Câu gợi ý dưới tên khung.
 * @param task     việc đang Chờ duyệt
 * @param canEdit  người đang xem đổi được phân công
 * @returns        câu gợi ý
 */
function planHint(task: TaskDetail, canEdit: boolean): string {
  if (task.regive && canEdit) return 'Duyệt xong thì mọi người được chọn, kể cả người cũ, phải tiếp nhận lại.';
  return canEdit
    ? 'Người theo dõi, người thực hiện và thời gian dự kiến, đổi được tới khi duyệt. Người được chọn chỉ nhận việc sau khi việc được duyệt.'
    : 'Người thêm việc hoặc người có quyền Duyệt và giao việc đổi được phân công.';
}

/**
 * Khung Phân công.
 * @param task  việc đang Chờ duyệt
 * @returns     <section>
 */
export function TaskPlanSection({ task }: { task: TaskDetail }) {
  const { user } = useAuth();
  const toast = useToast();
  const canEdit = canEditTaskPlan(task.canApprove, task, user.id);
  const assignees = useTaskAssignees(task.team.id, canEdit);
  const saveTaskPlan = useSaveTaskPlan();
  const approveTask = useApproveTask();
  const [plan, setPlan] = useState(() => taskPlanDraftOf(task));
  const [errors, setErrors] = useState<TaskFormErrors>({});
  const pending = saveTaskPlan.isPending || approveTask.isPending;

  // Người chọn được: thành viên nhóm; không đổi được thì chỉ cần người đã chọn
  const chosenPeople: Person[] = [...(task.follower ? [task.follower] : []), ...task.doers.map((doer) => doer.user)];
  const people = canEdit ? (assignees.data ?? []) : chosenPeople.filter((person, index) => chosenPeople.findIndex((other) => other.id === person.id) === index);

  /** Đổi ô phân công, thời gian; bỏ câu lỗi của ô vừa sửa. */
  const changePlan: TaskPlanChange = (changes, field) => {
    setPlan((current) => ({ ...current, ...changes }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  /**
   * Lưu, hoặc Duyệt và giao: kiểm như máy chủ (duyệt thì phải đủ người), gửi, báo.
   * @param approve  true: Duyệt và giao · false: Lưu
   */
  async function send(approve: boolean) {
    const taskPlan = taskPlanOf(plan);
    const found = taskPlanErrors(taskPlan, approve, vietnamNow());
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    try {
      if (approve) {
        const approved = await approveTask.mutateAsync({ taskId: task.id, plan: taskPlan });
        toast(TASK_MESSAGES.approved[approved.status === 'signup' ? 'signup' : 'assigned'], 'success');
      } else {
        await saveTaskPlan.mutateAsync({ taskId: task.id, plan: taskPlan });
        toast(TASK_MESSAGES.planSaved, 'success');
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : TASK_MESSAGES[422], 'error');
    }
  }

  /**
   * Enter trong form: như bấm nút chính (Duyệt và giao nếu có, không thì Lưu).
   * @param event  sự kiện gửi form
   */
  function submit(event: FormEvent) {
    event.preventDefault();
    void send(task.canApprove);
  }

  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2>Dự kiến giao việc</h2>
        <p className={styles.hint}>{planHint(task, canEdit)}</p>
      </div>
      <Form className={styles.planForm} onSubmit={submit}>
        <fieldset className={styles.planFields} disabled={!canEdit || pending}>
          <FieldGroup title="Phân công">
            <TaskPeopleFields draft={plan} onChange={changePlan} errors={errors} people={people} peopleRequired={false} />
          </FieldGroup>
          <FieldGroup title="Thời gian" required>
            <TaskTimeField draft={plan} onChange={changePlan} error={errors.when} hideLabel />
          </FieldGroup>
        </fieldset>
        {canEdit && (
          <div className={styles.planActions}>
            <Button variant={task.canApprove ? 'default' : 'primary'} onClick={() => void send(false)} disabled={pending}>
              {saveTaskPlan.isPending ? 'Đang lưu…' : 'Lưu'}
            </Button>
            {task.canApprove && (
              <Button variant="ok" type="submit" disabled={pending}>
                {approveTask.isPending ? 'Đang duyệt…' : plan.assignMode === 'signup' ? 'Duyệt và mở đăng kí' : 'Duyệt và giao'}
              </Button>
            )}
          </div>
        )}
      </Form>
    </section>
  );
}
