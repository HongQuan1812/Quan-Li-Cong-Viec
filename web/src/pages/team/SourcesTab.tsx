/* Thẻ Kho nguồn của trang nhóm (sources(), groups() của bản mẫu, docs 06): nguồn, tổ hợp của nhóm và nhóm khác chia sẻ cho.
   Hai thẻ Nguồn · Tổ hợp nguồn (#/nhom/<id>/nguon, #/nhom/<id>/nguon/to-hop) trên khung danh sách, chung thẻ Dung lượng nguồn.
   + Thêm nguồn / + Thêm tổ hợp khi có quyền Thêm, sửa nguồn: Thuộc nhóm chọn sẵn nhóm đang xem. */
import { useMemo, useState } from 'react';
import { canEditSources } from '@qlcv/shared';
import { Button } from '../../components/Button';
import { SourceGroupFormDialog, type SourceGroupFormTarget } from '../../features/source-groups/SourceGroupFormDialog';
import { SourceGroupListCard } from '../../features/source-groups/SourceGroupListCard';
import { useSourceGroupActions } from '../../features/source-groups/useSourceGroupActions';
import { teamLibrary } from '../../features/sources/SourceLibraryTabs';
import { SourceFormDialog, type SourceFormTarget } from '../../features/sources/SourceFormDialog';
import { SourceListCard } from '../../features/sources/SourceListCard';
import { useSourceActions } from '../../features/sources/useSourceActions';
import { useTeamOutlet } from './teamOutlet';
import { uploadOf } from '../../features/sources/newSourceFile';

/**
 * Thẻ Kho nguồn.
 * @param tab  thẻ đang mở: Nguồn / Tổ hợp nguồn
 * @returns    thẻ Dung lượng nguồn, khung danh sách, hộp Thêm nguồn / Thêm tổ hợp
 */
export function SourcesTab({ tab }: { tab: 'sources' | 'groups' }) {
  const { team, access } = useTeamOutlet();
  const library = useMemo(() => teamLibrary(team.id), [team.id]);
  const [sourceForm, setSourceForm] = useState<SourceFormTarget | null>(null);
  const [groupForm, setGroupForm] = useState<SourceGroupFormTarget | null>(null);
  const sourceActions = useSourceActions();
  const groupActions = useSourceGroupActions();
  const canAdd = canEditSources(access);
  return (
    <>
      {tab === 'sources' ? (
        <SourceListCard
          key={team.id}
          library={library}
          addButton={
            canAdd && (
              <Button variant="primary" onClick={() => setSourceForm({ kind: 'add', teamId: team.id })}>
                + Thêm nguồn
              </Button>
            )
          }
        />
      ) : (
        <SourceGroupListCard
          key={team.id}
          library={library}
          addButton={
            canAdd && (
              <Button variant="primary" onClick={() => setGroupForm({ kind: 'add', teamId: team.id })}>
                + Thêm tổ hợp
              </Button>
            )
          }
        />
      )}
      <SourceFormDialog
        target={sourceForm}
        onClose={() => setSourceForm(null)}
        onSubmit={(sourceInput, placement, file) => sourceActions.scheduleCreate({ ...sourceInput, ...placement }, uploadOf(file))}
      />
      <SourceGroupFormDialog target={groupForm} onClose={() => setGroupForm(null)} onSubmit={groupActions.scheduleCreate} />
    </>
  );
}
