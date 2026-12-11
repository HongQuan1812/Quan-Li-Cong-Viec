/* Thêm, sửa, chia sẻ nguồn chờ 10 giây hoàn tác rồi mới gửi (docs 09). Đặt ở trang (không ở form) vì form đóng ngay khi bấm Lưu nguồn.
   Các ô tag khác ô của nhóm sở hữu lưu sau nguồn (docs 06, mục Tag nguồn). */
import { useNavigate } from 'react-router';
import { SOURCE_MESSAGES, TAG_MESSAGES, type EditSourceRequest, type SetItemTagsRequest, type SourceSummary } from '@qlcv/shared';
import { useShareSource, useUpdateSource } from '../../api/sources';
import { useSaveItemTagChanges } from '../../api/tags';
import { sourcePagePath } from '../../app/paths';
import { useToast } from '../../components/Toast';
import { useUndoable } from '../undo/UndoProvider';
import type { NewSourceDraft } from './SourceFormDialog';
import { useCreateSourceFromForm } from './useCreateSourceFromForm';

/**
 * Các thao tác ghi nguồn.
 * @returns  scheduleCreate, scheduleSave, scheduleShare
 */
export function useSourceActions() {
  const navigate = useNavigate();
  const toast = useToast();
  const undoable = useUndoable();
  const createSource = useCreateSourceFromForm().create;
  const updateSource = useUpdateSource();
  const shareSource = useShareSource();
  const saveTagChanges = useSaveItemTagChanges('source');

  /**
   * Gửi, báo kết quả.
   * @param request  gọi API
   * @param done     câu báo khi xong
   * @returns        nguồn vừa ghi; lỗi: null (đã báo đỏ)
   */
  async function send<Result>(request: () => Promise<Result>, done: string): Promise<Result | null> {
    try {
      const result = await request();
      toast(done, 'success');
      return result;
    } catch (error) {
      toast(error instanceof Error ? error.message : SOURCE_MESSAGES[422], 'error');
      return null;
    }
  }

  /**
   * Thêm nguồn; thêm xong thì mở trang nguồn (như tạo nhóm).
   * @param draft  các ô, nhóm ở Thuộc nhóm, tệp gốc, các ô tag lưu sau
   */
  const scheduleCreate = (draft: NewSourceDraft) =>
    undoable.run({
      key: `them-nguon:${Date.now()}`,
      message: `Thêm nguồn ${draft.sourceInput.title.trim()}`,
      perform: async () => {
        const created = await send(() => createSource(draft), SOURCE_MESSAGES.created);
        if (created) navigate(sourcePagePath(created.id));
      },
    });

  /**
   * Sửa nguồn: lưu bản sửa rồi các ô tag có đổi (không có Thêm, sửa nguồn: chỉ các ô tag), rồi chia sẻ (đổi ô Chia sẻ cho).
   * @param source        nguồn đang sửa
   * @param sourceInput   các ô
   * @param file          tệp gốc mới; giữ tệp cũ: null
   * @param shareTeamIds  các nhóm được chia sẻ mới; không đổi: null
   * @param tagChanges    các ô tag có đổi (trừ ô gửi cùng bản sửa)
   */
  const scheduleSave = (
    source: Pick<SourceSummary, 'id' | 'title' | 'canEdit'>,
    sourceInput: EditSourceRequest,
    file: File | null,
    shareTeamIds: string[] | null,
    tagChanges: readonly SetItemTagsRequest[],
  ) =>
    undoable.run({
      key: `sua-nguon:${source.id}`,
      message: `Lưu nguồn ${source.title}`,
      perform: async () => {
        const sourceId = source.id;
        const saveTags = () => saveTagChanges(sourceId, tagChanges).then(() => true);
        const saved = source.canEdit
          ? await send(async () => (await updateSource.mutateAsync({ sourceId, sourceInput, file })) && saveTags(), SOURCE_MESSAGES.saved)
          : tagChanges.length
            ? await send(saveTags, TAG_MESSAGES.saved)
            : true;
        if (saved && shareTeamIds) await send(() => shareSource.mutateAsync({ sourceId, teamIds: shareTeamIds }), SOURCE_MESSAGES.sharesSaved);
      },
    });

  /**
   * Lưu danh sách nhóm được chia sẻ.
   * @param sourceId  id nguồn
   * @param title     tên nguồn, cho dòng hoàn tác
   * @param teamIds   các nhóm tích
   */
  const scheduleShare = (sourceId: string, title: string, teamIds: string[]) =>
    undoable.run({
      key: `chia-se-nguon:${sourceId}`,
      message: `Lưu chia sẻ ${title}`,
      perform: async () => {
        await send(() => shareSource.mutateAsync({ sourceId, teamIds }), SOURCE_MESSAGES.sharesSaved);
      },
    });

  return { scheduleCreate, scheduleSave, scheduleShare };
}
