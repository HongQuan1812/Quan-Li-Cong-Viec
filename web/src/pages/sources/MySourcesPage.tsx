/* Trang Nguồn của tôi (#/nguon-cua-toi, #/nguon-cua-toi/to-hop; sources(), groups() của bản mẫu khi xem mọi nhóm, docs 06): nguồn, tổ hợp ở mọi nhóm
   mình vào được Kho nguồn, kể cả của cá nhân. Hai thẻ Nguồn · Tổ hợp nguồn trên khung danh sách, chung thẻ Dung lượng nguồn.
   + Thêm nguồn / + Thêm tổ hợp: Thuộc nhóm chọn sẵn Cá nhân. */
import { useState } from 'react';
import { PAGE_LABEL } from '../../app/paths';
import { Button } from '../../components/Button';
import { PageHead } from '../../components/PageHead';
import { SourceGroupFormDialog, type SourceGroupFormTarget } from '../../features/source-groups/SourceGroupFormDialog';
import { SourceGroupListCard } from '../../features/source-groups/SourceGroupListCard';
import { useSourceGroupActions } from '../../features/source-groups/useSourceGroupActions';
import { MY_LIBRARY } from '../../features/sources/SourceLibraryTabs';
import { SourceFormDialog, type SourceFormTarget } from '../../features/sources/SourceFormDialog';
import { SourceListCard } from '../../features/sources/SourceListCard';
import { useSourceActions } from '../../features/sources/useSourceActions';
import pageStyles from '../../styles/page.module.css';
import { uploadOf } from '../../features/sources/newSourceFile';

/** Câu giới thiệu dưới tên trang, theo thẻ đang mở (như bản mẫu). */
const LIBRARY_LEAD = {
  sources: 'Bấm vào một nguồn để xem nội dung và tệp gốc.',
  groups: 'Tổ hợp gom các nguồn cùng một việc, vd các tệp của một buổi họp. Một nguồn có thể nằm trong nhiều tổ hợp.',
} as const;

/**
 * Trang Nguồn của tôi.
 * @param tab  thẻ đang mở: Nguồn / Tổ hợp nguồn
 * @returns    đầu trang, thẻ Dung lượng nguồn, khung danh sách, hộp Thêm nguồn / Thêm tổ hợp
 */
export function MySourcesPage({ tab }: { tab: 'sources' | 'groups' }) {
  const [sourceForm, setSourceForm] = useState<SourceFormTarget | null>(null);
  const [groupForm, setGroupForm] = useState<SourceGroupFormTarget | null>(null);
  const sourceActions = useSourceActions();
  const groupActions = useSourceGroupActions();
  return (
    <div className={pageStyles.page}>
      <PageHead title={PAGE_LABEL.mySources} lead={tab === 'sources' ? `Nguồn ở các nhóm bạn được xem Kho nguồn. ${LIBRARY_LEAD.sources}` : LIBRARY_LEAD.groups} />
      {tab === 'sources' ? (
        <SourceListCard
          library={MY_LIBRARY}
          addButton={
            <Button variant="primary" onClick={() => setSourceForm({ kind: 'add', teamId: null })}>
              + Thêm nguồn
            </Button>
          }
        />
      ) : (
        <SourceGroupListCard
          library={MY_LIBRARY}
          addButton={
            <Button variant="primary" onClick={() => setGroupForm({ kind: 'add', teamId: null })}>
              + Thêm tổ hợp
            </Button>
          }
        />
      )}
      <SourceFormDialog
        target={sourceForm}
        onClose={() => setSourceForm(null)}
        onSubmit={(sourceInput, placement, file) => sourceActions.scheduleCreate({ ...sourceInput, ...placement }, uploadOf(file))}
      />
      <SourceGroupFormDialog target={groupForm} onClose={() => setGroupForm(null)} onSubmit={groupActions.scheduleCreate} />
    </div>
  );
}
