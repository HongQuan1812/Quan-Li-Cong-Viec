/* Thẻ Kho nguồn của trang nhóm (sources() của bản mẫu, docs 06): nguồn của nhóm (nguồn nhóm khác chia sẻ: 6c).
   + Thêm nguồn khi có quyền Thêm, sửa nguồn: Thuộc nhóm chọn sẵn nhóm đang xem. Thẻ Tổ hợp nguồn: 6g; thẻ Dung lượng nguồn ở SourceListCard. */
import { useMemo, useState } from 'react';
import { canEditSources, teamSourcesStoragePath } from '@qlcv/shared';
import { teamSourcesSource } from '../../api/sources';
import { teamPagePath } from '../../app/paths';
import { Button } from '../../components/Button';
import { SourceFormDialog, type SourceFormTarget } from '../../features/sources/SourceFormDialog';
import { SourceListCard } from '../../features/sources/SourceListCard';
import { useSourceActions } from '../../features/sources/useSourceActions';
import { useTeamOutlet } from './teamOutlet';

/**
 * Thẻ Kho nguồn.
 * @returns  khung Danh sách nguồn, hộp Thêm nguồn
 */
export function SourcesTab() {
  const { team, access } = useTeamOutlet();
  const source = useMemo(() => teamSourcesSource(team.id), [team.id]);
  const [form, setForm] = useState<SourceFormTarget | null>(null);
  const { scheduleCreate } = useSourceActions();
  return (
    <>
      <SourceListCard
        key={team.id}
        tableId={`team.${team.id}.sources`}
        source={source}
        storagePath={teamSourcesStoragePath(team.id)}
        viewTeamId={team.id}
        backTo={{ label: 'Kho nguồn', path: teamPagePath(team.id, 'sources') }}
        addButton={
          canEditSources(access) && (
            <Button variant="primary" onClick={() => setForm({ kind: 'add', teamId: team.id })}>
              + Thêm nguồn
            </Button>
          )
        }
      />
      <SourceFormDialog target={form} onClose={() => setForm(null)} onSubmit={(sourceInput, placement, file) => scheduleCreate({ ...sourceInput, ...placement }, file!)} />
    </>
  );
}
