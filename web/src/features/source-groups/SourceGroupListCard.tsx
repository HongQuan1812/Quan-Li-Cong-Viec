/* Thẻ Dung lượng nguồn và khung Danh sách tổ hợp (groups() của bản mẫu, docs 06): thẻ Tổ hợp nguồn của Kho nguồn, Nguồn của tôi.
   Hàng thống kê: thẻ Dung lượng nguồn, khung Tag nguồn đếm tổ hợp (SourceStatsRow).
   Lưới thẻ tổ hợp; tìm (tên tổ hợp, mô tả, tên nguồn, tag, người tạo) / Sắp xếp / Lọc / phân trang ở máy chủ, mặc định mới tạo trước.
   Bấm phần Tổ hợp ở thẻ Dung lượng thì lọc Có tệp riêng, bấm lại thì bỏ; bấm một loại nguồn thì sang thẻ Nguồn, lọc sẵn loại đó. */
import type { ReactNode } from 'react';
import { SOURCE_GROUP_PAGE_SIZE, sourceGroupListFields } from '@qlcv/shared';
import { ListCard } from '../../components/ListCard';
import { LoadError } from '../../components/LoadError';
import { RefreshButton } from '../../components/RefreshButton';
import { Pager } from '../../components/table/Pager';
import { TableToolbar } from '../../components/table/TableToolbar';
import { quickFilterValue, toggleQuickFilter } from '../../components/table/tableTools';
import { useServerTable } from '../../components/table/useServerTable';
import tableStyles from '../../components/table/table.module.css';
import { SourceLibraryTabs, useOpenOtherTab, type SourceLibrary } from '../sources/SourceLibraryTabs';
import { useTags } from '../../api/tags';
import { SourceStatsRow } from '../sources/SourceStatsRow';
import type { StoragePart } from '../sources/SourceStorageCard';
import { useItemDelete } from '../sources/useItemDelete';
import { SourceGroupCard } from './SourceGroupCard';
import styles from './SourceGroupCard.module.css';

interface SourceGroupListCardProps {
  /** Kho nguồn của nhóm (lọc Thuộc), hoặc Nguồn của tôi (lọc theo nhóm) */
  library: SourceLibrary;
  /** nút + Thêm tổ hợp (không thêm được: không có) */
  addButton: ReactNode;
}

/**
 * Thẻ Dung lượng nguồn và khung Danh sách tổ hợp.
 * @param props  xem SourceGroupListCardProps
 * @returns      hai khung
 */
export function SourceGroupListCard({ library, addButton }: SourceGroupListCardProps) {
  const { viewTeamId } = library;
  const { tableId, source, backTo } = library.groups;
  const groupsTable = useServerTable({ tableId, source, pageSize: SOURCE_GROUP_PAGE_SIZE });
  const { searchText: query, filters, hasCriteria, isPageLoading, errorMessage } = groupsTable;
  const openOtherTab = useOpenOtherTab(library);
  const scheduleDelete = useItemDelete();
  const tagOptions = useTags('source', viewTeamId === null ? 'mine' : { teamId: viewTeamId }, 'groups').data?.tags.map((tag) => ({ value: tag.id, label: tag.name }));

  /**
   * Bấm một phần của thẻ Dung lượng: Tổ hợp lọc Có tệp riêng; loại nguồn sang thẻ Nguồn.
   * @param part  phần vừa bấm
   */
  const togglePart = (part: StoragePart) => (part === 'group' ? groupsTable.setFilters(toggleQuickFilter(filters, 'files', 'has')) : openOtherTab(part));

  return (
    <>
      <SourceStatsRow
        library={library}
        items="groups"
        storageSelected={quickFilterValue(filters, 'files') === 'has' ? 'group' : null}
        onStorageToggle={togglePart}
        filters={filters}
        onFiltersChange={groupsTable.setFilters}
      />
      <ListCard
        tabs={<SourceLibraryTabs library={library} />}
        title="Danh sách tổ hợp"
        refresh={<RefreshButton query={groupsTable.pageQuery} label="danh sách tổ hợp" size="small" />}
        actions={addButton}
      >
        <TableToolbar
          fields={sourceGroupListFields(viewTeamId, tagOptions)}
          filterOptions={groupsTable.filterOptions}
          query={groupsTable.query}
          onQueryChange={groupsTable.setQuery}
          searchPlaceholder="Tìm theo tên tổ hợp, mô tả, tên nguồn, tag, người tạo"
          searchLabel="Tìm tổ hợp"
          sorting={groupsTable.sorting}
          onSortingChange={groupsTable.setSorting}
          defaultSortNote="Danh sách đang xếp theo ngày tạo mới trước."
          filters={filters}
          onFiltersChange={groupsTable.setFilters}
          defaultFilterKey="extract"
        />

        {/* Đang chờ trang mới: trang cũ mờ đi, không bấm được */}
        <div className={isPageLoading ? `${tableStyles.pageLoading} ${styles.loading}` : undefined} aria-busy={isPageLoading}>
          {groupsTable.isFirstLoad ? (
            <p className={styles.empty}>Đang tải danh sách tổ hợp…</p>
          ) : errorMessage ? (
            <div className={styles.empty}>
              <LoadError message={errorMessage} />
            </div>
          ) : groupsTable.rows.length === 0 ? (
            <p className={styles.empty}>{hasCriteria ? 'Không có tổ hợp nào khớp tìm kiếm hoặc bộ lọc.' : 'Chưa có tổ hợp nào.'}</p>
          ) : (
            <div className={styles.grid}>
              {groupsTable.rows.map((group) => (
                <SourceGroupCard key={group.id} group={group} query={query} viewTeamId={viewTeamId} backTo={backTo} onDelete={() => scheduleDelete('group', group)} />
              ))}
            </div>
          )}
        </div>

        <Pager
          pageIndex={groupsTable.pageIndex}
          pageCount={groupsTable.pageCount}
          pageSize={SOURCE_GROUP_PAGE_SIZE}
          total={groupsTable.total}
          unit="tổ hợp"
          onPageChange={groupsTable.setPageIndex}
          loading={isPageLoading}
        />
      </ListCard>
    </>
  );
}
