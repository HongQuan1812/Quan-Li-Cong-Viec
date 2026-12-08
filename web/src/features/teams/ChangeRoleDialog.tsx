/* Hộp "Đổi vai trò" (theo openMemberForm của bản mẫu): tên thành viên, chọn một vai trò của nhóm, Lưu.
   Người quản lí cuối cùng đổi sang vai trò không có quyền Quản lí nhóm thì báo ngay dưới ô (máy chủ kiểm lại). Lưu xong thì chờ 10 giây hoàn tác. */
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { ChangeRoleRequestSchema, MEMBER_MESSAGES, roleChangeLeavesNoManager, type ChangeRoleRequest, type Team, type TeamMember } from '@qlcv/shared';
import { Button } from '../../components/Button';
import { ChoiceList, ChoiceOption } from '../../components/ChoiceList';
import { Modal } from '../../components/Modal';
import styles from './TeamDialog.module.css';
import { Form } from '../../components/Form';

interface ChangeRoleDialogProps {
  team: Team;
  /** thành viên đang đổi; null = đang đóng */
  member: TeamMember | null;
  onClose: () => void;
  /** bấm Lưu, vai trò đã kiểm */
  onSubmit: (member: TeamMember, roleId: string) => void;
}

/**
 * Hộp đổi vai trò.
 * @param props  xem ChangeRoleDialogProps
 * @returns      hộp thoại
 */
export function ChangeRoleDialog({ team, member, onClose, onSubmit }: ChangeRoleDialogProps) {
  return (
    <Modal open={member !== null} onClose={onClose} title="Đổi vai trò">
      {member && <ChangeRoleForm key={member.id} team={team} member={member} onClose={onClose} onSubmit={onSubmit} />}
    </Modal>
  );
}

/**
 * Form đổi vai trò: tên, các vai trò (chọn sẵn vai trò hiện tại), Hủy · Lưu.
 * @param props  xem ChangeRoleDialogProps (member đã có)
 * @returns      form
 */
function ChangeRoleForm({ team, member, onClose, onSubmit }: ChangeRoleDialogProps & { member: TeamMember }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ChangeRoleRequest>({ resolver: zodResolver(ChangeRoleRequestSchema), defaultValues: { roleId: member.role.id } });

  /**
   * Bấm Lưu: không đổi gì thì chỉ đóng; làm nhóm hết người quản lí thì báo dưới ô.
   * @param roleInput  vai trò đã chọn
   */
  const save = ({ roleId }: ChangeRoleRequest) => {
    if (roleId === member.role.id) return onClose();
    const newRoleIsManager = team.roles.find((role) => role.id === roleId)?.permissions.includes('manage') ?? false;
    if (roleChangeLeavesNoManager(member, newRoleIsManager, team.managerCount)) return setError('roleId', { message: MEMBER_MESSAGES.lastManager });
    onSubmit(member, roleId);
  };

  return (
    <Form className={styles.form} onSubmit={handleSubmit(save)}>
      <b>{member.name}</b>
      <ChoiceList label="Vai trò" error={errors.roleId?.message}>
        {team.roles.map((role) => (
          <ChoiceOption key={role.id} type="radio" value={role.id} title={role.name} {...register('roleId')} />
        ))}
      </ChoiceList>
      <div className={styles.actions}>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="primary" type="submit">
          Lưu
        </Button>
      </div>
    </Form>
  );
}
