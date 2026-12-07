/* Nhóm ô Công việc (tên, nội dung, rồi ô Nhóm công việc) của hộp Thêm việc mới và hộp Sửa công việc (openForm của bản mẫu). */
import type { ReactNode } from 'react';
import type { RichTextDoc, TaskFormErrors } from '@qlcv/shared';
import { Field } from '../../components/Field';
import { FieldGroup } from '../../components/FieldGroup';
import { RichTextEditor } from '../../components/rich-text/RichTextEditor';

interface TaskTextFieldsProps {
  title: string;
  /** nội dung; chưa gõ gì: null */
  content: RichTextDoc | null;
  errors: TaskFormErrors;
  onTitleChange: (title: string) => void;
  onContentChange: (content: RichTextDoc) => void;
  /** ô thêm sau Nội dung (ô Nhóm công việc) */
  children?: ReactNode;
}

/**
 * Nhóm ô Công việc: Tên công việc, Nội dung, các ô thêm.
 * @param props  xem TaskTextFieldsProps
 * @returns      nhóm ô
 */
export function TaskTextFields({ title, content, errors, onTitleChange, onContentChange, children }: TaskTextFieldsProps) {
  return (
    <FieldGroup title="Công việc">
      <Field label="Tên công việc" required error={errors.title}>
        <input
          autoComplete="off"
          placeholder="VD: Rà soát danh sách sinh viên dự thi"
          value={title}
          aria-invalid={!!errors.title}
          autoFocus
          onChange={(event) => onTitleChange(event.target.value)}
        />
      </Field>
      <Field label="Nội dung" required error={errors.content} tag="div">
        <RichTextEditor
          label="Nội dung"
          placeholder="Mô tả cần làm gì, kết quả cần có. Gõ - để gạch đầu dòng, Ctrl+B để in đậm…"
          value={content}
          invalid={!!errors.content}
          tall
          onChange={onContentChange}
        />
      </Field>
      {children}
    </FieldGroup>
  );
}
