/* Trang Nguồn của tôi (#/nguon-cua-toi; sources() của bản mẫu khi xem mọi nhóm, docs 06): nguồn ở mọi nhóm mình vào được Kho nguồn, kể cả nguồn cá nhân.
   + Thêm nguồn: Thuộc nhóm chọn sẵn Cá nhân. Thẻ Dung lượng nguồn ở SourceListCard. */
import { useState } from 'react';
import { ENDPOINTS } from '@qlcv/shared';
import { MY_SOURCES_SOURCE } from '../../api/sources';
import { PAGE_LABEL, PAGE_PATH } from '../../app/paths';
import { Button } from '../../components/Button';
import { PageHead } from '../../components/PageHead';
import { SourceFormDialog, type SourceFormTarget } from '../../features/sources/SourceFormDialog';
import { SourceListCard } from '../../features/sources/SourceListCard';
import { useSourceActions } from '../../features/sources/useSourceActions';
import pageStyles from '../../styles/page.module.css';

/**
 * Trang Nguồn của tôi.
 * @returns  đầu trang, khung Danh sách nguồn, hộp Thêm nguồn
 */
export function MySourcesPage() {
  const [form, setForm] = useState<SourceFormTarget | null>(null);
  const { scheduleCreate } = useSourceActions();
  return (
    <div className={pageStyles.page}>
      <PageHead title={PAGE_LABEL.mySources} lead="Nguồn ở các nhóm bạn được xem Kho nguồn. Bấm vào một nguồn để xem nội dung và tệp gốc." />
      <SourceListCard
        tableId="sources.mine"
        source={MY_SOURCES_SOURCE}
        storagePath={ENDPOINTS.sources.mineStorage}
        viewTeamId={null}
        backTo={{ label: PAGE_LABEL.mySources, path: PAGE_PATH.mySources }}
        addButton={
          <Button variant="primary" onClick={() => setForm({ kind: 'add', teamId: null })}>
            + Thêm nguồn
          </Button>
        }
      />
      <SourceFormDialog target={form} onClose={() => setForm(null)} onSubmit={(sourceInput, placement, file) => scheduleCreate({ ...sourceInput, ...placement }, file!)} />
    </div>
  );
}
