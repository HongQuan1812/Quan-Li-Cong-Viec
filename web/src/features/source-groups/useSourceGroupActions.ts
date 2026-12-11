/* Thêm, sửa, chia sẻ tổ hợp chờ 10 giây hoàn tác rồi mới gửi (docs 09). Đặt ở trang (không ở form) vì form đóng ngay khi bấm Lưu tổ hợp.
   Nguồn mới thêm trong form tổ hợp lưu trước, rồi mới lưu tổ hợp (nguồn mới đứng đúng chỗ đã tích). */
import { useNavigate } from 'react-router';
import { SOURCE_GROUP_MESSAGES, SOURCE_MESSAGES } from '@qlcv/shared';
import { useCreateSourceGroup, useShareSourceGroup, useUpdateSourceGroup } from '../../api/sourceGroups';
import { useCreateSource } from '../../api/sources';
import { sourceGroupPagePath } from '../../app/paths';
import { useToast } from '../../components/Toast';
import { useUndoable } from '../undo/UndoProvider';
import type { NewSourceDraft } from '../sources/SourceFormDialog';
import { createSourceInputOf } from '../sources/newSourceFile';
import type { SourceGroupFormResult } from './SourceGroupFormDialog';

/**
 * Lưu tổ hợp mới từ form (form Thêm tổ hợp, + Tạo tổ hợp ở form việc): lưu các nguồn mới trước, xếp vào đúng chỗ đã tích, rồi lưu tổ hợp.
 * @returns  create: nhận những gì form gửi, trả về tổ hợp vừa thêm · isPending: đang lưu
 */
export function useCreateGroupFromForm() {
  const createSource = useCreateSource();
  const createGroup = useCreateSourceGroup();
  const create = async (result: SourceGroupFormResult) => {
    const sourceIds = await withNewSources(result, (draft) => createSource.mutateAsync(createSourceInputOf(draft)));
    return createGroup.mutateAsync({ groupInput: { ...result.groupInput, ...result.placement, sourceIds }, files: result.files });
  };
  return { create, isPending: createSource.isPending || createGroup.isPending };
}

/**
 * Lưu các nguồn mới thêm trong form, xếp vào đúng chỗ trong danh sách nguồn của tổ hợp.
 * @param result        những gì form gửi
 * @param createSource  lưu một nguồn mới, trả về nguồn vừa lưu
 * @returns             id các nguồn của tổ hợp, theo thứ tự
 */
async function withNewSources(result: SourceGroupFormResult, createSource: (draft: NewSourceDraft) => Promise<{ id: string }>): Promise<string[]> {
  const sourceIds = [...result.groupInput.sourceIds];
  for (const { draft, position } of result.newSources) sourceIds.splice(position, 0, (await createSource(draft)).id);
  return sourceIds;
}

/**
 * Các thao tác ghi tổ hợp.
 * @returns  scheduleCreate, scheduleSave, scheduleShare
 */
export function useSourceGroupActions() {
  const navigate = useNavigate();
  const toast = useToast();
  const undoable = useUndoable();
  const createSource = useCreateSource();
  const createFromForm = useCreateGroupFromForm().create;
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
   * Thêm tổ hợp; thêm xong thì mở trang tổ hợp (như bản mẫu).
   * @param result  những gì form gửi
   */
  const scheduleCreate = (result: SourceGroupFormResult) =>
    undoable.run({
      key: `them-to-hop:${Date.now()}`,
      message: `Thêm tổ hợp ${result.groupInput.title.trim()}`,
      perform: async () => {
        const created = await send(() => createFromForm(result), SOURCE_GROUP_MESSAGES.created);
        if (created) navigate(sourceGroupPagePath(created.id));
      },
    });

  /**
   * Sửa tổ hợp; đổi ô Chia sẻ cho thì lưu xong bản sửa mới lưu chia sẻ.
   * @param groupId       id tổ hợp
   * @param result        những gì form gửi
   * @param shareTeamIds  các nhóm được chia sẻ mới; không đổi: null
   */
  const scheduleSave = (groupId: string, result: SourceGroupFormResult, shareTeamIds: string[] | null) =>
    undoable.run({
      key: `sua-to-hop:${groupId}`,
      message: `Lưu tổ hợp ${result.groupInput.title.trim()}`,
      perform: async () => {
        const saved = await send(async () => {
          const sourceIds = await withNewSources(result, (draft) => createSource.mutateAsync(createSourceInputOf(draft)));
          return updateGroup.mutateAsync({ groupId, groupInput: { ...result.groupInput, sourceIds }, files: result.files });
        }, SOURCE_GROUP_MESSAGES.saved);
        if (saved && shareTeamIds) await send(() => shareGroup.mutateAsync({ groupId, teamIds: shareTeamIds }), SOURCE_MESSAGES.sharesSaved);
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
