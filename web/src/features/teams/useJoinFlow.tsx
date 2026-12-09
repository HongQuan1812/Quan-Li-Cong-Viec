/* Vào một nhóm (startJoin của bản mẫu; docs 08, mục Vào nhóm): nhận lời mời, hoặc tham gia nhóm công khai.
   Nhóm yêu cầu thông tin thì mở hộp điền trước (đóng hộp là không vào), gửi kèm lệnh tham gia; không thì tham gia luôn.
   Vào luôn thì mở trang nhóm; nhóm duyệt lúc vào thì báo đã gửi yêu cầu. Lưu ngay (docs 09). */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { MEMBERSHIP_MESSAGES, type PublicTeam } from '@qlcv/shared';
import { fetchMyMemberInfo, myMemberInfoKey, type MemberInfoSubmit } from '../../api/memberInfo';
import { useJoinTeam } from '../../api/memberships';
import { teamPagePath } from '../../app/paths';
import { useToast } from '../../components/Toast';
import { MyInfoDialog } from './MyInfoDialog';

/** Nhóm đang điền thông tin để vào, và có phải chờ duyệt không. */
interface JoinTarget {
  team: PublicTeam;
  needsReview: boolean;
}

/**
 * Luồng vào nhóm.
 * @returns  startJoin(team, needsReview) · joinDialog (hộp điền thông tin, đặt vào trang) · joining (đang kiểm / gửi)
 */
export function useJoinFlow() {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const joinTeam = useJoinTeam();
  const [target, setTarget] = useState<JoinTarget | null>(null);
  const [checking, setChecking] = useState(false);

  /**
   * Gửi lệnh tham gia kèm thông tin: vào luôn thì mở trang nhóm, phải chờ duyệt thì báo. Lỗi thì ném ra.
   * @param team       nhóm muốn vào
   * @param submit  thông tin nhóm yêu cầu, tệp tự điền mới
   */
  async function sendJoin(team: PublicTeam, submit: MemberInfoSubmit) {
    const { status } = await joinTeam.mutateAsync({ teamId: team.id, submit });
    if (status === 'pending') return toast(MEMBERSHIP_MESSAGES.joinRequested(team.name), 'success');
    toast(MEMBERSHIP_MESSAGES.joined(team.name), 'success');
    navigate(teamPagePath(team.id));
  }

  /**
   * Bấm Nhận lời / Tham gia: đọc các trường nhóm yêu cầu; có thì mở hộp điền, không thì tham gia luôn.
   * @param team         nhóm muốn vào
   * @param needsReview  vào xong phải chờ duyệt (lời mời: theo người mời; nhóm công khai: nhóm duyệt lúc vào)
   */
  async function startJoin(team: PublicTeam, needsReview: boolean) {
    setChecking(true);
    try {
      const sheet = await queryClient.fetchQuery({ queryKey: myMemberInfoKey(team.id), queryFn: () => fetchMyMemberInfo(team.id), staleTime: 0 });
      if (sheet.fields.length) setTarget({ team, needsReview });
      else await sendJoin(team, { infoInput: { answers: {} }, files: new Map() });
    } catch (error) {
      toast(error instanceof Error ? error.message : MEMBERSHIP_MESSAGES[422], 'error');
    } finally {
      setChecking(false);
    }
  }

  const joinDialog = (
    <MyInfoDialog
      team={target?.team ?? null}
      purpose={{ kind: 'join', needsReview: target?.needsReview ?? false }}
      onClose={() => setTarget(null)}
      onJoin={async (submit) => {
        if (!target) return;
        await sendJoin(target.team, submit);
        setTarget(null);
      }}
    />
  );

  return { startJoin, joinDialog, joining: checking || joinTeam.isPending };
}
