/* Hộp thoại "Tạo nhóm mới" / "Sửa nhóm" (theo team-form.js của bản mẫu, docs 08):
   Tên nhóm + Mã # (gợi ý sẵn 4 số), Hiển thị (Riêng tư / Công khai), Duyệt vào, ra nhóm (Lúc vào / Lúc ra).
   Bấm Tạo nhóm / Lưu thì hộp đóng ngay, việc lưu chờ 10 giây hoàn tác (nơi mở hộp hẹn giờ qua onSubmit). */
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { TeamRequestSchema, suggestTeamTag, type Team, type TeamRequest } from '@qlcv/shared';
import { Button } from '../../components/Button';
import { ChoiceList, ChoiceOption } from '../../components/ChoiceList';
import { Field } from '../../components/Field';
import { Modal } from '../../components/Modal';
import styles from './TeamDialog.module.css';
import { Form } from '../../components/Form';

interface TeamDialogProps {
  open: boolean;
  /** Nhóm cần sửa; null = tạo nhóm mới */
  team: Team | null;
  /** Gọi khi đóng (bấm Đóng, Esc, nền mờ) */
  onClose: () => void;
  /** Gọi khi bấm Tạo nhóm / Lưu, với dữ liệu đã kiểm tra; nơi mở hộp lo việc gửi */
  onSubmit: (teamInput: TeamRequest) => void;
}

/**
 * Hộp thoại tạo / sửa nhóm.
 * @param props  xem TeamDialogProps
 * @returns      hộp thoại
 */
export function TeamDialog({ open, team, onClose, onSubmit }: TeamDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={team ? 'Sửa nhóm' : 'Tạo nhóm mới'}>
      {open && <TeamForm key={team?.id ?? 'new'} team={team} onClose={onClose} onSubmit={onSubmit} />}
    </Modal>
  );
}

/**
 * Form nhóm.
 * @param team      nhóm cần sửa; null = tạo mới
 * @param onClose   gọi khi bấm Đóng
 * @param onSubmit  gọi với dữ liệu đã kiểm tra
 * @returns         form
 */
function TeamForm({ team, onClose, onSubmit }: { team: Team | null; onClose: () => void; onSubmit: (teamInput: TeamRequest) => void }) {
  const {
    register,
    handleSubmit,
    reset,
    setFocus,
    formState: { errors, isDirty },
  } = useForm<TeamRequest>({
    resolver: zodResolver(TeamRequestSchema),
    defaultValues: {
      name: team?.name ?? '',
      tag: team?.tag ?? suggestTeamTag(),
      visibility: team?.visibility ?? 'private',
      approveIn: team?.approveIn ?? false,
      approveOut: team?.approveOut ?? false,
    },
  });

  // Mở hộp thì con trỏ vào ô Tên nhóm
  useEffect(() => setFocus('name'), [setFocus]);

  /** Bỏ thay đổi: các ô về như lúc mở hộp, con trỏ về ô Tên nhóm. */
  const discardChanges = () => {
    reset();
    setFocus('name');
  };

  return (
    <Form className={styles.form} onSubmit={handleSubmit((teamInput) => onSubmit(teamInput))}>
      {!team && <p className={styles.note}>Nhóm mới có sẵn hai vai trò Trưởng nhóm (bạn, đủ mọi quyền) và Thành viên.</p>}

      {/* Tên nhóm và mã đứng cạnh nhau; điện thoại thì mỗi ô một dòng */}
      <div className={styles.nameRow}>
        <Field label="Tên nhóm" required error={errors.name?.message}>
          <input autoComplete="off" placeholder="VD: Cộng tác viên tuyển sinh" aria-required="true" aria-invalid={!!errors.name} {...register('name')} />
        </Field>
        <Field label="Mã" required hint="3–10 chữ cái hoặc số, có dấu được." error={errors.tag?.message}>
          <span className={styles.tagInput}>
            <input autoComplete="off" maxLength={10} aria-required="true" aria-invalid={!!errors.tag} {...register('tag')} />
          </span>
        </Field>
      </div>

      <ChoiceList label="Hiển thị">
        <ChoiceOption type="radio" value="private" title="Riêng tư" description="Chỉ vào được khi có lời mời." {...register('visibility')} />
        <ChoiceOption type="radio" value="public" title="Công khai" description="Ai cũng thấy nhóm và vào được." {...register('visibility')} />
      </ChoiceList>

      <ChoiceList label="Duyệt vào, ra nhóm" hint="Không chọn: vào, ra tự do.">
        <ChoiceOption type="checkbox" title="Lúc vào" description="Tham gia, nhận lời mời phải chờ duyệt." {...register('approveIn')} />
        <ChoiceOption type="checkbox" title="Lúc ra" description="Rời nhóm phải chờ duyệt." {...register('approveOut')} />
      </ChoiceList>

      {/* Góc dưới bên phải: chưa sửa gì thì Đóng (tạo mới thì luôn có Tạo nhóm, vì mã đã điền sẵn); đã sửa thì Bỏ thay đổi · Lưu */}
      <div className={styles.actions}>
        {isDirty && (
          <Button variant="ghost" onClick={discardChanges}>
            Bỏ thay đổi
          </Button>
        )}
        {!isDirty && <Button onClick={onClose}>Đóng</Button>}
        {(isDirty || !team) && (
          <Button variant="primary" type="submit">
            {team ? 'Lưu' : 'Tạo nhóm'}
          </Button>
        )}
      </div>
    </Form>
  );
}
