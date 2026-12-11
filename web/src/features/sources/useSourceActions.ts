/* Thêm, sửa, chia sẻ nguồn chờ 10 giây hoàn tác rồi mới gửi (docs 09). Đặt ở trang (không ở form) vì form đóng ngay khi bấm Lưu nguồn. */
import { useNavigate } from 'react-router';
import { SOURCE_MESSAGES, type CreateSourceRequest, type EditSourceRequest } from '@qlcv/shared';
import { useCreateSource, useShareSource, useUpdateSource } from '../../api/sources';
import { sourcePagePath } from '../../app/paths';
import { useToast } from '../../components/Toast';
import { useUndoable } from '../undo/UndoProvider';

/**
 * Các thao tác ghi nguồn.
 * @returns  scheduleCreate, scheduleSave, scheduleShare
 */
export function useSourceActions() {
  const navigate = useNavigate();
  const toast = useToast();
  const undoable = useUndoable();
  const createSource = useCreateSource();
  const updateSource = useUpdateSource();
  const shareSource = useShareSource();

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
   * @param sourceInput  các ô, nhóm ở Thuộc nhóm
   * @param file         tệp gốc tải lên; tệp từ Drive (sourceInput.drive): null
   */
  const scheduleCreate = (sourceInput: CreateSourceRequest, file: File | null) =>
    undoable.run({
      key: `them-nguon:${Date.now()}`,
      message: `Thêm nguồn ${sourceInput.title.trim()}`,
      perform: async () => {
        const created = await send(() => createSource.mutateAsync({ sourceInput, file }), SOURCE_MESSAGES.created);
        if (created) navigate(sourcePagePath(created.id));
      },
    });

  /**
   * Sửa nguồn; đổi ô Chia sẻ cho thì lưu xong bản sửa mới lưu chia sẻ.
   * @param sourceId      id nguồn
   * @param sourceInput   các ô
   * @param file          tệp gốc mới; giữ tệp cũ: null
   * @param shareTeamIds  các nhóm được chia sẻ mới; không đổi: null
   */
  const scheduleSave = (sourceId: string, sourceInput: EditSourceRequest, file: File | null, shareTeamIds: string[] | null) =>
    undoable.run({
      key: `sua-nguon:${sourceId}`,
      message: `Lưu nguồn ${sourceInput.title.trim()}`,
      perform: async () => {
        const saved = await send(() => updateSource.mutateAsync({ sourceId, sourceInput, file }), SOURCE_MESSAGES.saved);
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
