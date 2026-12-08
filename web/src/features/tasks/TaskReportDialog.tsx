/* Hộp Thêm báo cáo tiến độ (openReportForm của bản mẫu): tên việc, ô Nội dung báo cáo (văn bản có định dạng), nút Gửi báo cáo.
   Bấm Gửi báo cáo thì đóng hộp, chờ 10 giây hoàn tác rồi mới gửi (docs 04, mục Báo cáo tiến độ). Tệp đính kèm thêm ở bước 7. */
import { useState, type FormEvent } from 'react';
import { EMPTY_RICH_TEXT_DOC, taskReportError, type RichTextDoc, type TaskDetail } from '@qlcv/shared';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { RichTextEditor } from '../../components/rich-text/RichTextEditor';
import { useTaskActions } from './useTaskActions';
import styles from './TaskFormDialog.module.css';
import { Form } from '../../components/Form';

interface TaskReportDialogProps {
  /** việc cần báo cáo; đóng: null */
  task: TaskDetail | null;
  onClose: () => void;
}

/**
 * Hộp Thêm báo cáo tiến độ.
 * @param props  xem TaskReportDialogProps
 * @returns      hộp thoại
 */
export function TaskReportDialog({ task, onClose }: TaskReportDialogProps) {
  return (
    <Modal open={!!task} onClose={onClose} title="Thêm báo cáo tiến độ">
      {task && <TaskReportForm task={task} onClose={onClose} />}
    </Modal>
  );
}

/**
 * Form trong hộp Thêm báo cáo tiến độ.
 * @param task     việc cần báo cáo
 * @param onClose  đóng hộp
 * @returns        form
 */
function TaskReportForm({ task, onClose }: { task: TaskDetail; onClose: () => void }) {
  const { scheduleReport } = useTaskActions();
  const [content, setContent] = useState<RichTextDoc | null>(null);
  const [error, setError] = useState<string>();

  /**
   * Bấm Gửi báo cáo: kiểm như máy chủ, đóng hộp, hẹn gửi sau 10 giây.
   * @param event  sự kiện gửi form
   */
  function submit(event: FormEvent) {
    event.preventDefault();
    const reportInput = { content: content ?? EMPTY_RICH_TEXT_DOC };
    const found = taskReportError(reportInput);
    setError(found);
    if (found) return;
    scheduleReport(task, reportInput);
    onClose();
  }

  return (
    <Form className={styles.form} onSubmit={submit}>
      <b>{task.title}</b>
      <Field label="Nội dung báo cáo" error={error} tag="div">
        <RichTextEditor
          label="Nội dung báo cáo"
          placeholder="Đã làm được gì, còn vướng gì, cần hỗ trợ gì…"
          value={content}
          invalid={!!error}
          tall
          onChange={(nextContent) => {
            setContent(nextContent);
            setError(undefined);
          }}
        />
      </Field>

      <div className={styles.actions}>
        <Button variant="ghost" onClick={onClose}>
          Hủy
        </Button>
        <Button variant="primary" type="submit">
          Gửi báo cáo
        </Button>
      </div>
    </Form>
  );
}
