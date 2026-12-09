/* Tạo, sửa, xóa nhóm: chờ 10 giây hoàn tác rồi mới gửi (docs 09). Trang Nhóm của tôi (tạo) và trang nhóm (sửa, xóa) cùng dùng.
   Tạo xong thì mở trang nhóm mới; xóa xong mà còn đang ở trang nhóm đó thì về Nhóm của tôi (như bản mẫu). */
import { useNavigate } from 'react-router';
import { TEAM_MESSAGES, type Team, type TeamDeleteSources, type TeamRequest } from '@qlcv/shared';
import { useCreateTeam, useDeleteTeam, useUpdateTeam } from '../../api/teams';
import { PAGE_PATH, teamPagePath } from '../../app/paths';
import { useToast } from '../../components/Toast';
import { flash } from '../../lib/flash';
import { useUndoable } from '../undo/UndoProvider';

/**
 * Khóa chờ / chớp sáng của một nhóm.
 * @param teamId  id nhóm
 * @returns       vd 'nhom:t1'
 */
export const teamUndoKey = (teamId: string) => `nhom:${teamId}`;

/**
 * Lệnh tạo, sửa, xóa nhóm có hẹn giờ 10 giây.
 * @returns  scheduleCreate, scheduleUpdate, scheduleDelete
 */
export function useTeamActions() {
  const toast = useToast();
  const undoable = useUndoable();
  const navigate = useNavigate();
  const createTeam = useCreateTeam();
  const updateTeam = useUpdateTeam();
  const deleteTeam = useDeleteTeam();

  /**
   * Báo lỗi từ máy chủ (vd trùng tên + mã).
   * @param error  lỗi bắt được
   */
  const toastError = (error: unknown) => toast(error instanceof Error ? error.message : TEAM_MESSAGES[422], 'error');

  /**
   * Tạo nhóm: xong thì báo, mở trang nhóm mới.
   * @param teamInput  dữ liệu đã kiểm tra
   */
  function scheduleCreate(teamInput: TeamRequest) {
    undoable.run({
      key: teamUndoKey(`moi:${teamInput.name}#${teamInput.tag}`),
      message: `Tạo nhóm ${teamInput.name}#${teamInput.tag}`,
      perform: async () => {
        try {
          const created = await createTeam.mutateAsync(teamInput);
          toast(TEAM_MESSAGES.created(created.name, created.tag), 'success');
          navigate(teamPagePath(created.id));
        } catch (error) {
          toastError(error);
        }
      },
    });
  }

  /**
   * Sửa nhóm: xong thì báo, đầu trang nhóm chớp sáng; hoàn tác cũng chớp (vẫn như cũ).
   * @param team       nhóm đang sửa
   * @param teamInput  dữ liệu đã kiểm tra
   */
  function scheduleUpdate(team: Team, teamInput: TeamRequest) {
    undoable.run({
      key: teamUndoKey(team.id),
      message: `Sửa nhóm ${team.name}`,
      perform: async () => {
        try {
          await updateTeam.mutateAsync({ teamId: team.id, teamInput });
          toast(TEAM_MESSAGES.saved, 'success');
          flash([teamUndoKey(team.id)]);
        } catch (error) {
          toastError(error);
        }
      },
      onUndo: () => flash([teamUndoKey(team.id)]),
    });
  }

  /**
   * Xóa nhóm: xong thì báo; còn đang ở trang của nhóm đó thì về Nhóm của tôi.
   * @param team     nhóm cần xóa
   * @param sources  nguồn, tổ hợp của nhóm: chuyển về cá nhân hay xóa cùng nhóm
   */
  function scheduleDelete(team: Team, sources: TeamDeleteSources) {
    undoable.run({
      key: teamUndoKey(team.id),
      message: `Xóa nhóm ${team.name}`,
      perform: async () => {
        try {
          await deleteTeam.mutateAsync({ teamId: team.id, sources });
          toast(TEAM_MESSAGES.deleted(team.name), 'success');
          const teamPage = teamPagePath(team.id);
          const currentPath = window.location.hash.slice(1);
          if (currentPath === teamPage || currentPath.startsWith(`${teamPage}/`)) navigate(PAGE_PATH.myTeams);
        } catch (error) {
          toastError(error);
        }
      },
      onUndo: () => flash([teamUndoKey(team.id)]),
    });
  }

  return { scheduleCreate, scheduleUpdate, scheduleDelete };
}
