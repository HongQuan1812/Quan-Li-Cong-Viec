/* Hộp Thêm báo cáo tiến độ (openReportForm của bản mẫu): tên việc, ô Nội dung báo cáo (văn bản có định dạng), Tệp đính kèm (tải lên từ máy), nút Gửi báo cáo.
   Có nội dung, tệp, hoặc cả hai. Bấm Gửi báo cáo thì đóng hộp, chờ 10 giây hoàn tác rồi mới gửi (docs 04, mục Báo cáo tiến độ). */
import { useState, type FormEvent } from 'react';
import {
  EMPTY_RICH_TEXT_DOC,
  SOURCE_FILE_ACCEPT,
  SOURCE_FILE_HINT,
  TASK_REPORT_MESSAGES,
  sourceFileError,
  taskReportErrors,
  type RichTextDoc,
  type TaskDetail,
  type TaskReportFormErrors,
} from '@qlcv/shared';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { FileDropZone } from '../../components/FileDropZone';
import { Form } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { RichTextEditor } from '../../components/rich-text/RichTextEditor';
import { FilePreview, type PreviewFile } from '../file-preview/FilePreview';
import { FileList, FileRow } from '../files/FileRow';
import { useTaskActions } from './useTaskActions';
import styles from './TaskFormDialog.module.css';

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
 * Tệp vừa chọn để hiện ở dòng tệp, mở trình xem (xem thẳng trong trình duyệt).
 * @param file  tệp
 * @returns     PreviewFile
 */
const chosenPreview = (file: File): PreviewFile => ({ name: file.name, size: file.size, content: file });

/**
 * Form trong hộp Thêm báo cáo tiến độ.
 * @param task     việc cần báo cáo
 * @param onClose  đóng hộp
 * @returns        form
 */
function TaskReportForm({ task, onClose }: { task: TaskDetail; onClose: () => void }) {
  const { scheduleReport } = useTaskActions();
  const [content, setContent] = useState<RichTextDoc | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [previewing, setPreviewing] = useState<PreviewFile | null>(null);
  const [errors, setErrors] = useState<TaskReportFormErrors>({});

  /**
   * Chọn tệp: thêm vào cuối danh sách; tệp sai định dạng, quá cỡ thì báo, không thêm.
   * @param chosen  các tệp vừa chọn / kéo thả
   */
  function pickFiles(chosen: File[]) {
    setErrors({ files: chosen.map(sourceFileError).find(Boolean) });
    setFiles((list) => [...list, ...chosen.filter((file) => !sourceFileError(file))]);
  }

  /**
   * Bấm Gửi báo cáo: kiểm như máy chủ, đóng hộp, hẹn gửi sau 10 giây.
   * @param event  sự kiện gửi form
   */
  function submit(event: FormEvent) {
    event.preventDefault();
    const reportInput = { content: content ?? EMPTY_RICH_TEXT_DOC };
    const found = taskReportErrors(reportInput, files);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    scheduleReport(task, reportInput, files);
    onClose();
  }

  return (
    <Form className={styles.form} onSubmit={submit}>
      <b>{task.title}</b>
      <p className={styles.note}>{TASK_REPORT_MESSAGES.formNote}</p>
      <Field label="Nội dung báo cáo" error={errors.content} tag="div">
        <RichTextEditor
          label="Nội dung báo cáo"
          placeholder="Đã làm được gì, còn vướng gì, cần hỗ trợ gì…"
          value={content}
          invalid={!!errors.content}
          tall
          onChange={(nextContent) => {
            setContent(nextContent);
            setErrors((now) => ({ ...now, content: undefined }));
          }}
        />
      </Field>
      <Field label="Tệp đính kèm" error={errors.files} tag="div">
        <FileDropZone accept={SOURCE_FILE_ACCEPT} hint={SOURCE_FILE_HINT} invalid={!!errors.files} onFiles={(chosenFiles) => pickFiles([...chosenFiles])} />
        {files.length > 0 && (
          <FileList label="Các tệp đã chọn">
            {files.map((file, index) => (
              <FileRow
                key={`${file.name}:${index}`}
                file={file}
                onOpen={() => setPreviewing(chosenPreview(file))}
                onRemove={() => {
                  setFiles((list) => list.filter((one) => one !== file));
                  setErrors((now) => ({ ...now, files: undefined }));
                }}
              />
            ))}
          </FileList>
        )}
      </Field>
      <FilePreview file={previewing} onClose={() => setPreviewing(null)} />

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
