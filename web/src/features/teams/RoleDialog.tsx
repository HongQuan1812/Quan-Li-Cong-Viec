/* Hộp "Thêm vai trò" / "Sửa vai trò" (theo openRoleForm của bản mẫu): tên vai trò, chọn quyền theo từng mục (Nhóm, Công việc, Nguồn, Tin tức),
   mỗi quyền có mô tả. Tên trùng, bỏ Quản lí nhóm ở vai trò quản lí cuối cùng thì báo ngay dưới ô (máy chủ kiểm lại).
   Bấm Thêm vai trò / Lưu thì chờ 10 giây hoàn tác rồi mới gửi. */
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  ROLE_RULE_MESSAGES,
  RoleRequestSchema,
  TEAM_PERMISSION_DESCRIPTION,
  TEAM_PERMISSION_GROUPS,
  TEAM_PERMISSION_LABEL,
  isRoleNameTaken,
  roleEditLeavesNoManager,
  type RoleRequest,
  type Team,
  type TeamRole,
} from '@qlcv/shared';
import { Button } from '../../components/Button';
import { ChoiceList, ChoiceOption } from '../../components/ChoiceList';
import { Field } from '../../components/Field';
import { Modal } from '../../components/Modal';
import styles from './TeamDialog.module.css';
import { Form } from '../../components/Form';

/** Ghi chú dưới các quyền: việc ai trong nhóm cũng làm được (như bản mẫu). */
const EVERYONE_CAN =
  'Ai trong nhóm cũng làm được, kể cả vai trò không chọn quyền nào: xem việc mình làm, mình theo dõi; tiếp nhận, báo tiến độ, báo xong việc của mình; xem thẻ Thiết lập (chỉ xem, sửa cần quyền Sửa thiết lập); điền thông tin của mình cho nhóm; đọc tin, thả cảm xúc ở thẻ Tin tức.';

interface RoleDialogProps {
  open: boolean;
  team: Team;
  /** vai trò đang sửa; null = thêm mới */
  role: TeamRole | null;
  onClose: () => void;
  /** bấm Thêm vai trò / Lưu, dữ liệu đã kiểm */
  onSubmit: (role: TeamRole | null, roleInput: RoleRequest) => void;
}

/**
 * Hộp thêm / sửa vai trò.
 * @param props  xem RoleDialogProps
 * @returns      hộp thoại
 */
export function RoleDialog({ open, team, role, onClose, onSubmit }: RoleDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={role ? 'Sửa vai trò' : 'Thêm vai trò'}>
      {open && <RoleForm key={role?.id ?? 'new'} team={team} role={role} onClose={onClose} onSubmit={onSubmit} />}
    </Modal>
  );
}

/**
 * Form vai trò: tên, các quyền theo mục, Hủy · Thêm vai trò / Lưu.
 * @param props  xem RoleDialogProps
 * @returns      form
 */
function RoleForm({ team, role, onClose, onSubmit }: Omit<RoleDialogProps, 'open'>) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RoleRequest>({
    resolver: zodResolver(RoleRequestSchema),
    defaultValues: { name: role?.name ?? '', permissions: role ? [...role.permissions] : [] },
  });

  /**
   * Bấm Thêm vai trò / Lưu: sửa mà không đổi gì thì chỉ đóng; tên trùng, làm nhóm hết người quản lí thì báo dưới ô.
   * @param roleInput  tên, quyền đã kiểm
   */
  const save = (roleInput: RoleRequest) => {
    const name = roleInput.name.trim();
    const permissions = roleInput.permissions;
    if (role && name === role.name && permissions.length === role.permissions.length && permissions.every((permission) => role.permissions.includes(permission))) {
      return onClose();
    }
    if (isRoleNameTaken(team.roles, name, role?.id)) return setError('name', { message: ROLE_RULE_MESSAGES.nameTaken });
    if (role && roleEditLeavesNoManager(team.roles, role.id, permissions)) return setError('permissions', { message: ROLE_RULE_MESSAGES.lastManager });
    onSubmit(role, { name, permissions });
  };

  return (
    <Form className={styles.form} onSubmit={handleSubmit(save)}>
      <Field label="Tên vai trò" required error={errors.name?.message}>
        <input autoComplete="off" placeholder="VD: Phó nhóm" aria-invalid={!!errors.name} autoFocus {...register('name')} />
      </Field>

      {/* Các quyền theo mục; ghi chú việc ai cũng làm được, lỗi giữ người quản lí ở cuối */}
      <div className={styles.permissions} role="group" aria-label="Quyền">
        <span className={styles.permissionsLabel}>Quyền</span>
        {TEAM_PERMISSION_GROUPS.map(([groupTitle, permissions]) => (
          <ChoiceList key={groupTitle} label={groupTitle}>
            {permissions.map((permission) => (
              <ChoiceOption
                key={permission}
                type="checkbox"
                value={permission}
                title={TEAM_PERMISSION_LABEL[permission]}
                description={TEAM_PERMISSION_DESCRIPTION[permission]}
                {...register('permissions')}
              />
            ))}
          </ChoiceList>
        ))}
        <small className={styles.note}>{EVERYONE_CAN}</small>
        {errors.permissions?.message && (
          <span className={styles.error} role="alert">
            {errors.permissions.message}
          </span>
        )}
      </div>

      <div className={styles.actions}>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="primary" type="submit">
          {role ? 'Lưu' : 'Thêm vai trò'}
        </Button>
      </div>
    </Form>
  );
}
