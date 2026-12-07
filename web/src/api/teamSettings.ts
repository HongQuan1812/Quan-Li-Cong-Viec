/* Hook gọi API Thiết lập: thêm, sửa, xóa vai trò; thêm, sửa, bỏ trường thông tin. Đọc đi cùng nhóm (useTeam: roles, infoFields).
   Xong thì tải lại mọi dữ liệu nhóm (useTeamMutation). */
import { teamSettingsPath, type RoleRequest, type SaveInfoFieldResponse, type TeamInfoFieldRequest, type TeamRole } from '@qlcv/shared';
import { apiFetch } from './client';
import { useTeamMutation } from './teams';

/** Thêm vai trò: mutateAsync({ teamId, roleInput }) → vai trò vừa thêm. */
export const useCreateRole = () =>
  useTeamMutation(({ teamId, roleInput }: { teamId: string; roleInput: RoleRequest }) =>
    apiFetch<TeamRole>(teamSettingsPath('roles', { teamId }), { method: 'POST', body: JSON.stringify(roleInput) }),
  );

/** Sửa vai trò: mutateAsync({ teamId, roleId, roleInput }) → vai trò sau khi sửa. */
export const useUpdateRole = () =>
  useTeamMutation(({ teamId, roleId, roleInput }: { teamId: string; roleId: string; roleInput: RoleRequest }) =>
    apiFetch<TeamRole>(teamSettingsPath('role', { teamId, roleId }), { method: 'PUT', body: JSON.stringify(roleInput) }),
  );

/** Xóa vai trò: mutateAsync({ teamId, roleId }). */
export const useDeleteRole = () =>
  useTeamMutation(({ teamId, roleId }: { teamId: string; roleId: string }) => apiFetch<void>(teamSettingsPath('role', { teamId, roleId }), { method: 'DELETE' }));

/** Thêm trường: mutateAsync({ teamId, fieldInput }) → trường vừa thêm. */
export const useCreateInfoField = () =>
  useTeamMutation(({ teamId, fieldInput }: { teamId: string; fieldInput: TeamInfoFieldRequest }) =>
    apiFetch<SaveInfoFieldResponse>(teamSettingsPath('infoFields', { teamId }), { method: 'POST', body: JSON.stringify(fieldInput) }),
  );

/** Sửa trường: mutateAsync({ teamId, fieldId, fieldInput }) → trường sau khi sửa. */
export const useUpdateInfoField = () =>
  useTeamMutation(({ teamId, fieldId, fieldInput }: { teamId: string; fieldId: string; fieldInput: TeamInfoFieldRequest }) =>
    apiFetch<SaveInfoFieldResponse>(teamSettingsPath('infoField', { teamId, fieldId }), { method: 'PUT', body: JSON.stringify(fieldInput) }),
  );

/** Bỏ trường: mutateAsync({ teamId, fieldId }). */
export const useDeleteInfoField = () =>
  useTeamMutation(({ teamId, fieldId }: { teamId: string; fieldId: string }) =>
    apiFetch<void>(teamSettingsPath('infoField', { teamId, fieldId }), { method: 'DELETE' }),
  );
