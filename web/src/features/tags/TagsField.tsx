/* Ô Tag của form (wgField của bản mẫu, nay chọn nhiều; docs 04, mục Tag công việc): danh sách tag của nhóm của mục (mục cá nhân: tag của tôi).
   Người tạo được tag gõ tên mới ngay trong ô; tag mới chỉ lưu khi bấm Thêm / Lưu của form (máy chủ tạo). */
import type { TagInput, TagKind } from '@qlcv/shared';
import { useTags, type TagScope } from '../../api/tags';
import { Field } from '../../components/Field';
import { TagPicker } from '../../components/TagPicker';

interface TagsFieldProps {
  kind: TagKind;
  /** danh sách của nhóm nào; 'mine' = tag của tôi (mục cá nhân) */
  scope: TagScope;
  value: readonly TagInput[];
  onChange: (value: TagInput[]) => void;
  /** dòng gợi ý dưới ô */
  hint: string;
  error?: string;
}

/**
 * Ô Tag có nhãn.
 * @param props  xem TagsFieldProps
 * @returns      ô có nhãn
 */
export function TagsField({ kind, scope, value, onChange, hint, error }: TagsFieldProps) {
  const list = useTags(kind, scope).data;
  return (
    <Field label="Tag theo nhóm" tag="div" hint={hint} error={error}>
      <TagPicker label="Tag theo nhóm" tags={list?.tags ?? []} value={value} onChange={onChange} canCreate={!!list?.canEdit} invalid={!!error} />
    </Field>
  );
}
