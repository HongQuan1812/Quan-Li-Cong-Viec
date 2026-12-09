/* Kho nguồn của nhóm, Nguồn của tôi (docs 06): hai thẻ Nguồn · Tổ hợp nguồn (srcTabs của bản mẫu) dùng chung thẻ Dung lượng nguồn;
   mỗi thẻ một bảng (tên bảng để nhớ cách xem), một đường dẫn. Bấm một phần của thẻ Dung lượng ở thẻ này mà phần đó lọc bảng của thẻ kia
   thì sang thẻ kia, lọc sẵn (bấm loại nguồn ở Tổ hợp nguồn: sang Nguồn; bấm Tổ hợp ở Nguồn: sang Tổ hợp nguồn, Có tệp riêng). */
import { useNavigate } from 'react-router';
import { ENDPOINTS, teamSourcesStoragePath, type SourceGroupSummary, type SourceSummary } from '@qlcv/shared';
import type { ListSource } from '../../api/lists';
import { MY_SOURCE_GROUPS_SOURCE, teamSourceGroupsSource } from '../../api/sourceGroups';
import { MY_SOURCES_SOURCE, teamSourcesSource, useSourceStorage } from '../../api/sources';
import { MY_SOURCE_GROUPS_PATH, PAGE_LABEL, PAGE_PATH, teamPagePath, teamSourceGroupsPagePath } from '../../app/paths';
import { TabBar } from '../../components/TabBar';
import { presetQuickFilter } from '../../components/table/tableStateStore';
import type { BackTarget } from '../tasks/taskBack';
import { sourceFilterOfPart, type StoragePart } from './SourceStorageCard';

/** Một thẻ của kho: bảng, đường dẫn, nút ‹ Quay lại của trang mở từ đây. */
interface LibraryTab<Row> {
  tableId: string;
  path: string;
  source: ListSource<Row>;
  backTo: BackTarget;
}

/** Kho nguồn của một nhóm, hoặc Nguồn của tôi. */
export interface SourceLibrary {
  /** Kho nguồn đang xem; Nguồn của tôi: null */
  viewTeamId: string | null;
  /** đường dẫn API thẻ Dung lượng nguồn */
  storagePath: string;
  sources: LibraryTab<SourceSummary>;
  groups: LibraryTab<SourceGroupSummary>;
}

/** Nguồn của tôi. */
export const MY_LIBRARY: SourceLibrary = {
  viewTeamId: null,
  storagePath: ENDPOINTS.sources.mineStorage,
  sources: { tableId: 'sources.mine', path: PAGE_PATH.mySources, source: MY_SOURCES_SOURCE, backTo: { label: PAGE_LABEL.mySources, path: PAGE_PATH.mySources } },
  groups: { tableId: 'sourceGroups.mine', path: MY_SOURCE_GROUPS_PATH, source: MY_SOURCE_GROUPS_SOURCE, backTo: { label: PAGE_LABEL.mySources, path: MY_SOURCE_GROUPS_PATH } },
};

/**
 * Kho nguồn của một nhóm (dùng useMemo theo id nhóm: nguồn của bảng phải giữ nguyên tham chiếu).
 * @param teamId  id nhóm
 * @returns       kho
 */
export function teamLibrary(teamId: string): SourceLibrary {
  return {
    viewTeamId: teamId,
    storagePath: teamSourcesStoragePath(teamId),
    sources: { tableId: `team.${teamId}.sources`, path: teamPagePath(teamId, 'sources'), source: teamSourcesSource(teamId), backTo: { label: 'Kho nguồn', path: teamPagePath(teamId, 'sources') } },
    groups: {
      tableId: `team.${teamId}.sourceGroups`,
      path: teamSourceGroupsPagePath(teamId),
      source: teamSourceGroupsSource(teamId),
      backTo: { label: 'Kho nguồn', path: teamSourceGroupsPagePath(teamId) },
    },
  };
}

/**
 * Bấm một phần của thẻ Dung lượng mà phần đó lọc bảng của thẻ kia: đặt sẵn bộ lọc rồi sang thẻ kia.
 * @param library  kho đang xem
 * @returns        hàm nhận phần vừa bấm
 */
export function useOpenOtherTab(library: SourceLibrary) {
  const navigate = useNavigate();
  return (part: StoragePart) => {
    if (part === 'group') {
      presetQuickFilter(library.groups.tableId, 'files', 'has');
      navigate(library.groups.path);
    } else {
      const { fieldKey, value } = sourceFilterOfPart(part);
      presetQuickFilter(library.sources.tableId, fieldKey, value);
      navigate(library.sources.path);
    }
  };
}

/**
 * Hàng thẻ Nguồn · Tổ hợp nguồn trên cùng khung danh sách, kèm số nguồn, số tổ hợp (đếm ở thẻ Dung lượng nguồn).
 * @param library  kho đang xem
 * @returns        TabBar
 */
export function SourceLibraryTabs({ library }: { library: SourceLibrary }) {
  const storage = useSourceStorage(library.storagePath).data;
  return (
    <TabBar
      label="Kho nguồn"
      inCard
      items={[
        { key: 'sources', label: 'Nguồn', to: library.sources.path, count: storage?.sourceCount },
        { key: 'groups', label: 'Tổ hợp nguồn', to: library.groups.path, count: storage?.groupCount },
      ]}
    />
  );
}
