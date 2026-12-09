/* Thêm, sửa, chia sẻ tổ hợp chờ 10 giây hoàn tác rồi mới gửi (docs 09). Đặt ở trang (không ở form) vì form đóng ngay khi bấm Lưu tổ hợp.
   Nguồn mới thêm trong form tổ hợp lưu trước, rồi mới lưu tổ hợp (nguồn mới đứng đúng chỗ đã tích). */
import { useNavigate } from 'react-router';
import { SOURCE_GROUP_MESSAGES, SOURCE_MESSAGES } from '@qlcv/shared';
import { useCreateSourceGroup, useShareSourceGroup, useUpdateSourceGroup } from '../../api/sourceGroups';
import { useCreateSource } from '../../api/sources';
import { sourceGroupPagePath } from '../../app/paths';
import { useToast } from '../../components/Toast';
import { useUndoable } from '../undo/UndoProvider';
import type { SourceGroupFormResult } from './SourceGroupFormDialog';

/**
 * Các thao tác ghi tổ hợp.
 * @returns  scheduleCreate, scheduleSave, scheduleShare
 */
export function useSourceGroupActions() {
  const navigate = useNavigate();
  const toast = useToast();
  const undoable = useUndoable();
  const createSource = useCreateSource();
  const createGroup = useCreateSourceGroup();
  const updateGroup = useUpdateSourceGroup();
  const shareGroup = useShareSourceGroup();

  /**
   * Gửi, báo kết quả.
   * @param request  gọi API
   * @param done     câu báo khi xong
   * @returns        kết quả; lỗi: null (đã báo đỏ)
   */
  async function send<Result>(request: () => Promise<Result>, done: string): Promise<Result | null> {
    try {
      const result = await request();
      toast(done, 'success');
      return result;
    } catch (error) {
      toast(error instanceof Error ? error.message : SOURCE_GROUP_MESSAGES[422], 'error');
      return null;
    }
  }

  /**
   * Lưu các nguồn mới thêm trong form, xếp vào đúng chỗ trong danh sách nguồn của tổ hợp.
   * @param result  những gì form gửi
   * @returns       id các nguồn của tổ hợp, theo thứ tự
   */
  async function withNewSources(result: SourceGroupFormResult): Promise<string[]> {
    const sourceIds = [...result.groupInput.sourceIds];
    for (const { draft, position } of result.newSources) {
      const created = await createSource.mutateAsync({ sourceInput: draft.sourceInput, file: draft.file });
      sourceIds.splice(position, 0, created.id);
    }
    return sourceIds;
  }

  /**
   * Thêm tổ hợp; thêm xong thì mở trang tổ hợp (như bản mẫu).
   * @param result  những gì form gửi
   */
  const scheduleCreate = (result: SourceGroupFormResult) =>
    undoable.run({
      key: `them-to-hop:${Date.now()}`,
      message: `Thêm tổ hợp ${result.groupInput.title.trim()}`,
      perform: async () => {
        const created = await send(async () => {
          const sourceIds = await withNewSources(result);
          return createGroup.mutateAsync({ groupInput: { ...result.groupInput, ...result.placement, sourceIds }, files: result.files });
        }, SOURCE_GROUP_MESSAGES.created);
        if (created) navigate(sourceGroupPagePath(created.id));
      },
    });

  /**
   * Sửa tổ hợp.
   * @param groupId  id tổ hợp
   * @param result   những gì form gửi
   */
  const scheduleSave = (groupId: string, result: SourceGroupFormResult) =>
    undoable.run({
      key: `sua-to-hop:${groupId}`,
      message: `Lưu tổ hợp ${result.groupInput.title.trim()}`,
      perform: async () => {
        await send(async () => {
          const sourceIds = await withNewSources(result);
          return updateGroup.mutateAsync({ groupId, groupInput: { ...result.groupInput, sourceIds }, files: result.files });
        }, SOURCE_GROUP_MESSAGES.saved);
      },
    });

  /**
   * Lưu danh sách nhóm được chia sẻ.
   * @param groupId  id tổ hợp
   * @param title    tên tổ hợp, cho dòng hoàn tác
   * @param teamIds  các nhóm tích
   */
  const scheduleShare = (groupId: string, title: string, teamIds: string[]) =>
    undoable.run({
      key: `chia-se-to-hop:${groupId}`,
      message: `Lưu chia sẻ ${title}`,
      perform: async () => {
        await send(() => shareGroup.mutateAsync({ groupId, teamIds }), SOURCE_MESSAGES.sharesSaved);
      },
    });

  return { scheduleCreate, scheduleSave, scheduleShare };
}
