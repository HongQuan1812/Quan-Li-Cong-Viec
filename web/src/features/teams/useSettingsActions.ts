/* Thao tác ở thẻ Thiết lập chờ 10 giây hoàn tác rồi mới gửi (như change() của bản mẫu): thêm, sửa, xóa vai trò; bỏ trường thông tin.
   Thêm / sửa trường thì lưu ngay (InfoFieldDialog), như bản mẫu. Trong lúc chờ dòng mờ đi; xong hoặc hoàn tác thì dòng chớp sáng. */
import { TEAM_SETTINGS_MESSAGES, type RoleRequest, type TeamInfoField, type TeamRole } from '@qlcv/shared';
import { useCreateRole, useDeleteInfoField, useDeleteRole, useUpdateRole } from '../../api/teamSettings';
import { useToast } from '../../components/Toast';
import { flash } from '../../lib/flash';
import { useUndoable } from '../undo/UndoProvider';

/**
 * Khóa chờ / chớp sáng của một vai trò.
 * @param teamId  id nhóm
 * @param roleId  id vai trò (vai trò đang thêm: 'moi:<tên>')
 * @returns       vd 'vai-tro:t1:t1-r2'
 */
export const roleUndoKey = (teamId: string, roleId: string) => `vai-tro:${teamId}:${roleId}`;

/**
 * Khóa chờ / chớp sáng của một trường thông tin.
 * @param teamId   id nhóm
 * @param fieldId  id trường
 * @returns        vd 'truong-nhom:t1:t1-tf1'
 */
export const infoFieldUndoKey = (teamId: string, fieldId: string) => `truong-nhom:${teamId}:${fieldId}`;

/**
 * Lệnh có hẹn giờ ở thẻ Thiết lập của một nhóm.
 * @param teamId  id nhóm
 * @returns       scheduleSaveRole, scheduleDeleteRole, scheduleRemoveInfoField
 */
export function useSettingsActions(teamId: string) {
  const toast = useToast();
  const undoable = useUndoable();
  const createRole = useCreateRole();
  const updateRole = useUpdateRole();
  const deleteRole = useDeleteRole();
  const deleteInfoField = useDeleteInfoField();

  /**
   * Hẹn giờ một thao tác: xong thì báo, dòng chớp sáng; lỗi thì báo đỏ; hoàn tác thì dòng chớp sáng.
   * @param key          khóa chờ / chớp sáng
   * @param message      chữ trên thanh đếm ngược
   * @param send         gọi API; trả về khóa dòng cần chớp khi xong (vd vai trò vừa thêm), không có thì chớp key
   * @param doneMessage  câu báo khi xong
   */
  function schedule(key: string, message: string, send: () => Promise<string | void>, doneMessage: string) {
    undoable.run({
      key,
      message,
      perform: async () => {
        try {
          const flashKey = await send();
          toast(doneMessage, 'success');
          flash([flashKey ?? key]);
        } catch (error) {
          toast(error instanceof Error ? error.message : TEAM_SETTINGS_MESSAGES[422], 'error');
        }
      },
      onUndo: () => flash([key]),
    });
  }

  /**
   * Thêm (role null) hoặc sửa vai trò, chờ 10 giây.
   * @param role       vai trò đang sửa; null = thêm mới
   * @param roleInput  tên, quyền đã kiểm
   */
  const scheduleSaveRole = (role: TeamRole | null, roleInput: RoleRequest) =>
    role
      ? schedule(
          roleUndoKey(teamId, role.id),
          `Sửa vai trò ${roleInput.name}`,
          async () => void (await updateRole.mutateAsync({ teamId, roleId: role.id, roleInput })),
          TEAM_SETTINGS_MESSAGES.roleSaved(roleInput.name),
        )
      : schedule(
          roleUndoKey(teamId, `moi:${roleInput.name}`),
          `Thêm vai trò ${roleInput.name}`,
          async () => roleUndoKey(teamId, (await createRole.mutateAsync({ teamId, roleInput })).id),
          TEAM_SETTINGS_MESSAGES.roleAdded(roleInput.name),
        );

  /**
   * Xóa vai trò, chờ 10 giây.
   * @param role  vai trò (không còn ai giữ)
   */
  const scheduleDeleteRole = (role: TeamRole) =>
    schedule(
      roleUndoKey(teamId, role.id),
      `Xóa vai trò ${role.name}`,
      async () => void (await deleteRole.mutateAsync({ teamId, roleId: role.id })),
      TEAM_SETTINGS_MESSAGES.roleDeleted(role.name),
    );

  /**
   * Bỏ trường thông tin, chờ 10 giây.
   * @param field  trường
   */
  const scheduleRemoveInfoField = (field: TeamInfoField) =>
    schedule(
      infoFieldUndoKey(teamId, field.id),
      `Bỏ trường ${field.label}`,
      async () => void (await deleteInfoField.mutateAsync({ teamId, fieldId: field.id })),
      TEAM_SETTINGS_MESSAGES.fieldRemoved(field.label),
    );

  return { scheduleSaveRole, scheduleDeleteRole, scheduleRemoveInfoField };
}
