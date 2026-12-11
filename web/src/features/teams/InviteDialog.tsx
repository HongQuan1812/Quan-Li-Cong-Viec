/* Hộp "Mời vào nhóm" (theo openInviteForm của bản mẫu, docs 08): gõ email tài khoản của người được mời; người có quyền Quản lí nhóm chọn luôn vai trò.
   Gửi lời mời lưu ngay (như bản mẫu), để báo lỗi ngay dưới ô Email: chưa có tài khoản, đã ở nhóm, đã được mời, đang xin vào. */
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import {
  InviteRequestSchema,
  MEMBERSHIP_MESSAGES,
  canApproveMembers,
  canManageTeam,
  defaultJoinRoleId,
  needsJoinReview,
  type InviteRequest,
  type Team,
  type TeamAccess,
} from '@qlcv/shared';
import { useInviteToTeam } from '../../api/memberships';
import { Button } from '../../components/Button';
import { ChoiceList, ChoiceOption } from '../../components/ChoiceList';
import { Field } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import styles from './TeamDialog.module.css';
import { Form } from '../../components/Form';

interface InviteDialogProps {
  open: boolean;
  team: Team;
  /** quyền của mình ở nhóm (chọn vai trò, câu ghi chú có chờ duyệt không) */
  access: TeamAccess;
  onClose: () => void;
}

/**
 * Hộp mời vào nhóm.
 * @param props  xem InviteDialogProps
 * @returns      hộp thoại
 */
export function InviteDialog({ open, team, access, onClose }: InviteDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title="Mời vào nhóm">
      {open && <InviteForm team={team} access={access} onClose={onClose} />}
    </Modal>
  );
}

/**
 * Form mời: email, vai trò (Quản lí nhóm), câu ghi chú, Gửi lời mời.
 * @param team     nhóm
 * @param access   quyền của mình
 * @param onClose  đóng hộp (bấm Hủy, gửi xong)
 * @returns        form
 */
function InviteForm({ team, access, onClose }: { team: Team; access: TeamAccess; onClose: () => void }) {
  const toast = useToast();
  const inviteToTeam = useInviteToTeam();
  const pickRole = canManageTeam(access);
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<InviteRequest>({
    resolver: zodResolver(InviteRequestSchema),
    defaultValues: { email: '', roleId: pickRole ? defaultJoinRoleId(team.roles) : undefined },
  });

  // Mở hộp thì con trỏ vào ô Email
  useEffect(() => setFocus('email'), [setFocus]);

  /**
   * Gửi lời mời: xong thì báo, đóng hộp; lỗi thì hiện dưới ô Email.
   * @param inviteInput  email (đã kiểm dạng), vai trò
   */
  const sendInvite = async (inviteInput: InviteRequest) => {
    try {
      const invite = await inviteToTeam.mutateAsync({ teamId: team.id, inviteInput });
      toast(MEMBERSHIP_MESSAGES.invited(invite.user.name, invite.user.email), 'success');
      onClose();
    } catch (error) {
      setError('email', { message: error instanceof Error ? error.message : MEMBERSHIP_MESSAGES[422] });
    }
  };

  return (
    <Form className={styles.form} onSubmit={handleSubmit(sendInvite)}>
      <Field label="Email" required error={errors.email?.message}>
        <input type="email" autoComplete="off" spellCheck={false} placeholder="ten@gmail.com, ten@truong.edu.vn" aria-required="true" aria-invalid={!!errors.email} {...register('email')} />
      </Field>

      {pickRole && (
        <ChoiceList label="Vai trò">
          {team.roles.map((role) => (
            <ChoiceOption key={role.id} type="radio" value={role.id} title={role.name} {...register('roleId')} />
          ))}
        </ChoiceList>
      )}

      <p className={styles.note}>
        {needsJoinReview(team.approveIn, canApproveMembers(access)) ? 'Người được mời nhận lời rồi chờ duyệt.' : 'Người được mời nhận lời là vào nhóm.'}
      </p>

      <div className={styles.actions}>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="primary" type="submit" disabled={inviteToTeam.isPending}>
          Gửi lời mời
        </Button>
      </div>
    </Form>
  );
}
