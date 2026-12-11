/* Ô Thuộc nhóm của form Thêm nguồn, Thêm việc (docs 06, 04): Cá nhân trước, rồi các nhóm; giá trị Cá nhân là null. Form Sửa: EditedOwnerTeamField (khóa). */
import { SOURCE_MESSAGES } from '@qlcv/shared';
import { Field } from '../../components/Field';

/** Giá trị của Cá nhân trong thẻ <select> (đổi ra null). */
const PERSONAL = '';

interface OwnerTeamFieldProps {
  /** nhóm đang chọn; Cá nhân: null */
  value: string | null;
  /** các nhóm chọn được (sau dòng Cá nhân) */
  teams: readonly { id: string; name: string }[];
  hint?: string;
  error?: string;
  /** khóa: chỉ hiện nhóm đang chọn, tên lấy từ lockedName (vd thêm nguồn từ form việc) */
  lockedName?: string;
  onChange?: (teamId: string | null) => void;
}

/**
 * Ô Thuộc nhóm.
 * @param props  xem OwnerTeamFieldProps
 * @returns      Field có thẻ <select>
 */
export function OwnerTeamField({ value, teams, hint, error, lockedName, onChange }: OwnerTeamFieldProps) {
  if (lockedName !== undefined) {
    return (
      <Field label="Thuộc nhóm" required hint={hint}>
        <select value={value ?? PERSONAL} disabled>
          <option value={value ?? PERSONAL}>{lockedName}</option>
        </select>
      </Field>
    );
  }
  return (
    <Field label="Thuộc nhóm" required hint={hint} error={error}>
      <select value={value ?? PERSONAL} aria-invalid={!!error} onChange={(event) => onChange?.(event.target.value || null)}>
        <option value={PERSONAL}>{SOURCE_MESSAGES.personalTeam}</option>
        {teams.map((team) => (
          <option key={team.id} value={team.id}>
            {team.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

/**
 * Ô Thuộc nhóm của form Sửa (việc, nguồn, tổ hợp, tin): hiện nhóm của mục, khóa, kèm lí do (docs 09, mục Form).
 * @param team  nhóm của mục (nhóm cá nhân: hiện "Cá nhân")
 * @returns     ô khóa
 */
export function EditedOwnerTeamField({ team }: { team: { id: string; name: string; personal: boolean } }) {
  return (
    <OwnerTeamField
      value={team.personal ? null : team.id}
      teams={[]}
      hint={SOURCE_MESSAGES.ownerLocked}
      lockedName={team.personal ? SOURCE_MESSAGES.personalTeam : team.name}
    />
  );
}
