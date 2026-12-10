/* Danh sách tích các nhóm được chia sẻ (shareField, openShareForm của bản mẫu): ô Chia sẻ cho ở hộp Thêm nguồn, hộp Chia sẻ cho nhóm khác, hộp Đăng tin. */
import { SOURCE_MESSAGES, type SourceShareTeam } from '@qlcv/shared';
import { ChoiceList, ChoiceOption } from '../../components/ChoiceList';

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
}

/**
 * Các ô tích nhóm (nhiều nhóm thì cuộn bên trong khung), gợi ý dưới khung.
 * @param props  xem ShareTeamChoicesProps
 * @returns      khung lựa chọn
 */
export function ShareTeamChoices({ label, teams, checked, onChange, hint = SOURCE_MESSAGES.shareHint }: ShareTeamChoicesProps) {
  /**
   * Tích / bỏ tích một nhóm.
   * @param teamId  nhóm
   * @param on      true = tích
   */
  const toggle = (teamId: string, on: boolean) => onChange(on ? [...checked, teamId] : checked.filter((id) => id !== teamId));
  return (
    <ChoiceList label={label} hint={hint} scroll>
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
