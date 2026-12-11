/* Danh sách tích các nhóm được chia sẻ (shareField, openShareForm của bản mẫu): ô Chia sẻ cho ở hộp Thêm nguồn, hộp Chia sẻ cho nhóm khác, hộp Đăng tin; form Sửa nguồn, tổ hợp: chỉ xem. */
import { SOURCE_MESSAGES, type SourceShareTeam } from '@qlcv/shared';
import { ChoiceList, ChoiceOption } from '../../components/ChoiceList';
import { Field } from '../../components/Field';

interface ShareTeamChoicesProps {
  /** tên ô, vd "Chia sẻ cho" */
  label: string;
  /** các nhóm chia sẻ được */
  teams: readonly SourceShareTeam[];
  /** id các nhóm đang tích */
  checked: readonly string[];
  onChange: (checked: string[]) => void;
  /** gợi ý dưới khung; mặc định câu của nguồn */
  hint?: string;
  /** chỉ xem (form Sửa nguồn, tổ hợp): khóa các ô tích */
  readOnly?: boolean;
}

/**
 * Các ô tích nhóm (nhiều nhóm thì cuộn bên trong khung), gợi ý dưới khung.
 * @param props  xem ShareTeamChoicesProps
 * @returns      khung lựa chọn
 */
export function ShareTeamChoices({ label, teams, checked, onChange, hint = SOURCE_MESSAGES.shareHint, readOnly = false }: ShareTeamChoicesProps) {
  /**
   * Tích / bỏ tích một nhóm.
   * @param teamId  nhóm
   * @param on      true = tích
   */
  const toggle = (teamId: string, on: boolean) => onChange(on ? [...checked, teamId] : checked.filter((id) => id !== teamId));
  return (
    <ChoiceList label={label} hint={hint} readOnly={readOnly} scroll>
      {teams.map((team) => (
        <ChoiceOption
          key={team.id}
          type="checkbox"
          value={team.id}
          title={team.name}
          checked={checked.includes(team.id)}
          onChange={(event) => toggle(team.id, event.target.checked)}
        />
      ))}
    </ChoiceList>
  );
}

/**
 * Ô Chia sẻ cho của form Sửa nguồn, tổ hợp khi không có quyền Chia sẻ nguồn: các nhóm đang được chia sẻ (đã tích), khóa (docs 06).
 * @param teams  các nhóm đang được chia sẻ
 * @returns      khung chỉ xem; chưa chia sẻ: ô khóa ghi "Chưa chia sẻ cho nhóm nào."
 */
export function EditedShareTeams({ teams }: { teams: readonly SourceShareTeam[] }) {
  if (!teams.length) {
    return (
      <Field label="Chia sẻ cho" hint={SOURCE_MESSAGES.shareLocked}>
        <input value={SOURCE_MESSAGES.notShared} disabled readOnly />
      </Field>
    );
  }
  return <ShareTeamChoices label="Chia sẻ cho" teams={teams} checked={teams.map((team) => team.id)} onChange={() => {}} hint={SOURCE_MESSAGES.shareLocked} readOnly />;
}

/**
 * Các nhóm chia sẻ ở form Sửa nguồn, tổ hợp có khác lúc mở form không (đổi thì gửi thêm PUT chia sẻ sau bản sửa).
 * @param before  các nhóm đang được chia sẻ
 * @param after   các nhóm tích lúc bấm Lưu
 * @returns       các nhóm mới; không đổi: null
 */
export function changedShares(before: readonly { id: string }[], after: readonly string[]): string[] | null {
  const same = before.length === after.length && before.every((team) => after.includes(team.id));
  return same ? null : [...after];
}
