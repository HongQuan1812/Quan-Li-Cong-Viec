/* Mục Tag ở khung bên phải của trang nguồn, trang tổ hợp (docs 06, mục Tag nguồn): các dòng như các ô tag ở form Sửa
   (Tag nhóm <tên> của từng nhóm mình có mục trong Kho nguồn, nhóm sở hữu trước; Tag cá nhân). Chỉ hiện nhãn (chưa có: "—"); đổi ở form Sửa. */
import type { ItemTeamTags, Tag } from '@qlcv/shared';
import { InfoSection } from '../../components/InfoPanel';
import { tagLayerRows } from './tagLayerRows';
import { sourceTagLayers } from './tagLayers';

interface SourceItemTagsSectionProps {
  /** nguồn / tổ hợp đang xem */
  item: { teamTags: readonly ItemTeamTags[]; myTags: readonly Tag[] };
  /** khóa localStorage nhớ thu gọn mục */
  storageKey: string;
}

/**
 * Mục Tag.
 * @param props  xem SourceItemTagsSectionProps
 * @returns      mục thu gọn được
 */
export function SourceItemTagsSection({ item, storageKey }: SourceItemTagsSectionProps) {
  return <InfoSection title="Tag" storageKey={storageKey} rows={tagLayerRows(sourceTagLayers(item))} />;
}
