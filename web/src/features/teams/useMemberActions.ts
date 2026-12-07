/* Thao tác với một thành viên ở bảng Thành viên (nút ⋯): đổi vai trò, chuyển chủ nhóm, bỏ khỏi nhóm.
   Cả ba chờ 10 giây hoàn tác rồi mới gửi (như bản mẫu); trong lúc chờ dòng mờ đi, xong hoặc hoàn tác thì dòng chớp sáng. */
import { useNavigate } from 'react-router';
import { MEMBER_MESSAGES, MEMBERSHIP_MESSAGES, TEAM_MESSAGES, type TeamMember } from '@qlcv/shared';
import { useChangeMemberRole, useRemoveMember, useTransferOwner } from '../../api/members';
import { PAGE_PATH } from '../../app/paths';
import { useToast } from '../../components/Toast';
import { flash } from '../../lib/flash';
import { useAuth } from '../auth/useAuth';
import { useUndoable } from '../undo/UndoProvider';

/**
 * Khóa chờ / chớp sáng của một dòng thành viên.
 * @param teamId  id nhóm
 * @param userId  id thành viên
 * @returns       vd 'thanh-vien:t1:u2'
 */
export const memberUndoKey = (teamId: string, userId: string) => `thanh-vien:${teamId}:${userId}`;

/**
 * Lệnh với một thành viên của nhóm.
 * @param teamId  id nhóm
 * @returns       scheduleChangeRole, scheduleTransferOwner, scheduleRemove
 */
export function useMemberActions(teamId: string) {
  const { user } = useAuth();
  const toast = useToast();
  const undoable = useUndoable();
  const navigate = useNavigate();
  const changeRole = useChangeMemberRole();
  const transferOwner = useTransferOwner();
  const removeMember = useRemoveMember();

  /**
   * Hẹn giờ một thao tác với một thành viên: xong thì báo, dòng chớp sáng; lỗi thì báo đỏ; hoàn tác thì dòng chớp sáng.
   * @param member       thành viên
   * @param message      chữ trên thanh đếm ngược
   * @param send         gọi API
   * @param doneMessage  câu báo khi xong
   * @param afterDone    việc làm thêm khi xong (vd tự bỏ mình khỏi nhóm thì về Nhóm của tôi)
   */
  function schedule(member: TeamMember, message: string, send: () => Promise<unknown>, doneMessage: string, afterDone?: () => void) {
    const key = memberUndoKey(teamId, member.id);
    undoable.run({
      key,
      message,
      perform: async () => {
        try {
          await send();
          toast(doneMessage, 'success');
          flash([key]);
          afterDone?.();
        } catch (error) {
          toast(error instanceof Error ? error.message : MEMBERSHIP_MESSAGES[422], 'error');
        }
      },
      onUndo: () => flash([key]),
    });
  }

  /**
   * Đổi vai trò, chờ 10 giây.
   * @param member  thành viên
   * @param roleId  vai trò mới
   */
  const scheduleChangeRole = (member: TeamMember, roleId: string) =>
    schedule(member, `Đổi vai trò của ${member.name}`, () => changeRole.mutateAsync({ teamId, userId: member.id, roleInput: { roleId } }), MEMBER_MESSAGES.roleChanged(member.name));

  /**
   * Chuyển chủ nhóm, chờ 10 giây.
   * @param member  thành viên nhận chủ nhóm
   */
  const scheduleTransferOwner = (member: TeamMember) =>
    schedule(member, `Chuyển chủ nhóm cho ${member.name}`, () => transferOwner.mutateAsync({ teamId, userId: member.id }), TEAM_MESSAGES.ownerTransferred(member.name));

  /**
   * Bỏ khỏi nhóm, chờ 10 giây. Tự bỏ mình thì xong về Nhóm của tôi.
   * @param member  thành viên
   */
  const scheduleRemove = (member: TeamMember) =>
    schedule(
      member,
      `Bỏ ${member.name} khỏi nhóm`,
      () => removeMember.mutateAsync({ teamId, userId: member.id }),
      MEMBERSHIP_MESSAGES.removed(member.name),
      member.id === user.id ? () => navigate(PAGE_PATH.myTeams) : undefined,
    );

  return { scheduleChangeRole, scheduleTransferOwner, scheduleRemove };
}
