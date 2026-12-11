/* Lưu một nguồn mới từ form (hộp Thêm nguồn; nguồn mới thêm trong form việc, form tổ hợp): lưu nguồn, rồi các ô tag lưu riêng (Tag cá nhân; docs 06, mục Tag nguồn). */
import { useCreateSource } from '../../api/sources';
import { useSaveItemTagChanges } from '../../api/tags';
import type { NewSourceDraft } from './SourceFormDialog';
import { createSourceInputOf } from './newSourceFile';

/**
 * Lưu nguồn mới từ form.
 * @returns  create(draft): nguồn vừa thêm · isPending: đang lưu nguồn
 */
export function useCreateSourceFromForm() {
  const createSource = useCreateSource();
  const saveTagChanges = useSaveItemTagChanges('source');
  const create = async (draft: NewSourceDraft) => {
    const created = await createSource.mutateAsync(createSourceInputOf(draft));
    await saveTagChanges(created.id, draft.tagChanges);
    return created;
  };
  return { create, isPending: createSource.isPending };
}
