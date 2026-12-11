/* Ô Tag của form nguồn, tổ hợp (docs 06, mục Tag nguồn): tag nguồn của nhóm ở Thuộc nhóm (Cá nhân: tag của tôi), dùng chung cho nguồn và tổ hợp. */
import type { TagInput } from '@qlcv/shared';
import { TagsField } from './TagsField';

interface SourceTagsFieldProps {
  /** nhóm sở hữu (Thuộc nhóm); Cá nhân: null */
  ownerTeamId: string | null;
  value: readonly TagInput[];
  onChange: (value: TagInput[]) => void;
  error?: string;
}

/**
 * Ô Tag của form nguồn, tổ hợp.
 * @param props  xem SourceTagsFieldProps
 * @returns      ô có nhãn
 */
export function SourceTagsField({ ownerTeamId, value, onChange, error }: SourceTagsFieldProps) {
  return (
    <TagsField
      kind="source"
      scope={ownerTeamId === null ? 'mine' : { teamId: ownerTeamId }}
      value={value}
      onChange={onChange}
      hint={ownerTeamId === null ? 'Tag của tôi: chỉ mình bạn thấy.' : 'Tag nguồn của nhóm, dùng chung cho nguồn và tổ hợp.'}
      error={error}
    />
  );
}
