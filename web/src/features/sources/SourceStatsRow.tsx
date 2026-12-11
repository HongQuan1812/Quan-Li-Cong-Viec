/* Hàng thống kê đầu thẻ Nguồn / Tổ hợp nguồn của Kho nguồn, Nguồn của tôi (docs 06): thẻ Dung lượng nguồn, khung Tag nguồn
   (Kho nguồn: tag của nhóm; Nguồn của tôi: tag cá nhân; thẻ Nguồn đếm nguồn, thẻ Tổ hợp nguồn đếm tổ hợp). Bấm một dòng tag thì lọc bảng của thẻ đang mở. */
import { quickFilterValue, toggleQuickFilter, type FilterGroup } from '../../components/table/tableTools';
import { TagCard } from '../tags/TagCard';
import type { SourceLibrary } from './SourceLibraryTabs';
import { SourceStorageCard, type StoragePart } from './SourceStorageCard';
import styles from './SourceStatsRow.module.css';

interface SourceStatsRowProps {
  library: SourceLibrary;
  /** thẻ đang mở: Nguồn / Tổ hợp nguồn */
  items: 'sources' | 'groups';
  /** phần đang chọn ở thẻ Dung lượng */
  storageSelected: StoragePart | null;
  onStorageToggle: (part: StoragePart) => void;
  /** bộ lọc của bảng đang mở */
  filters: FilterGroup;
  onFiltersChange: (filters: FilterGroup) => void;
}

/**
 * Hàng thống kê: Dung lượng nguồn, Tag nguồn.
 * @param props  xem SourceStatsRowProps
 * @returns      hai khung
 */
export function SourceStatsRow({ library, items, storageSelected, onStorageToggle, filters, onFiltersChange }: SourceStatsRowProps) {
  const view = {
    quickFilter: (fieldKey: string) => quickFilterValue(filters, fieldKey),
    toggleQuick: (fieldKey: string, value: string | null) => onFiltersChange(toggleQuickFilter(filters, fieldKey, value)),
  };
  return (
    <div className={styles.row}>
      <SourceStorageCard path={library.storagePath} selected={storageSelected} onToggle={onStorageToggle} />
      <TagCard
        kind="source"
        scope={library.viewTeamId === null ? 'mine' : { teamId: library.viewTeamId }}
        items={items}
        view={view}
        unit={items === 'groups' ? 'tổ hợp' : 'nguồn'}
        className={styles.tags}
      />
    </div>
  );
}
