/* Thẻ Dung lượng nguồn và khung Danh sách nguồn (sources() của bản mẫu, docs 06): dùng ở trang Nguồn của tôi và thẻ Kho nguồn của nhóm.
   Hàng thống kê: thẻ Dung lượng nguồn, khung Tag nguồn (SourceStatsRow).
   Bảng: Tên nguồn · Loại (nhãn loại, dòng phụ đuôi tệp) · Tệp gốc (nơi lưu, nhãn Mất tệp / Tệp đã sửa) ·
   Ban hành (chủ thể, ngày) · Trích việc · Tạo (người, ngày) · nút xóa (người sửa được; khóa khi còn việc gắn), Chi tiết ›; tìm (cả trong tóm tắt) / Sắp xếp / Lọc / phân trang ở máy chủ, mặc định ngày ban hành mới trước.
   Dòng nguồn hai tầng: tầng dưới trải hết bề ngang, mỗi thông tin phụ một dòng: nhóm (Nguồn của tôi: nhóm sở hữu, nhóm được chia sẻ; Kho nguồn: "Nhóm A chia sẻ"
   ở nguồn nhóm khác chia sẻ) · Tag (Kho nguồn tag của nhóm, Nguồn của tôi tag cá nhân) · bảng Nguồn trong tổ hợp: tên tệp gốc.
   Bấm dòng mở trang nguồn; bấm một loại ở thẻ Dung lượng nguồn thì lọc bảng theo loại đó (phần Tổ hợp: sang thẻ Tổ hợp nguồn, lọc Có tệp riêng).
   Hàng thẻ Nguồn · Tổ hợp nguồn trên cùng khung. Dòng nguồn (SourceRow) dùng lại ở bảng Nguồn trong tổ hợp của trang tổ hợp (không có nút xóa).
   Xóa chờ 10 giây hoàn tác: dòng mờ đi, cuối dòng ghi "Đang chờ xóa". */
import type { KeyboardEvent, ReactNode } from 'react';
import { useNavigate } from 'react-router';
import {
  SOURCE_EXTRACT_LABEL,
  SOURCE_MESSAGES,
  SOURCE_STORE_OPTIONS,
  SOURCE_TYPE_LABEL,
  fileExtLabel,
  formatDateTime,
  listTagsOf,
  sourceListFields,
  sourceOwnerLines,
  type SourceSummary,
} from '@qlcv/shared';
import { useTags } from '../../api/tags';
import { sourcePagePath } from '../../app/paths';
import { PendingDeleteLabel, RowDeleteButton } from '../../components/DeleteButton';
import { ListCard } from '../../components/ListCard';
import { LoadError } from '../../components/LoadError';
import { RefreshButton } from '../../components/RefreshButton';
import { HeaderCell } from '../../components/table/HeaderCell';
import { Highlight } from '../../components/table/Highlight';
import { Pager } from '../../components/table/Pager';
import { TableToolbar } from '../../components/table/TableToolbar';
import { quickFilterValue, toggleQuickFilter } from '../../components/table/tableTools';
import { useServerTable } from '../../components/table/useServerTable';
import { EMPTY_TEXT } from '../../lib/format';
import { DriveFileTag } from '../drive/DriveFileTag';
import { FileStateBadge } from '../files/FileRow';
import { TagLine } from '../tags/TagLine';
import tableStyles from '../../components/table/table.module.css';
import { SourceExtractPill } from './SourceExtractPill';
import { SourceLibraryTabs, useOpenOtherTab, type SourceLibrary } from './SourceLibraryTabs';
import { SourceStatsRow } from './SourceStatsRow';
import { selectedSourcePart, sourceFilterOfPart, type StoragePart } from './SourceStorageCard';
import { SourceTypePill } from './SourceTypePill';
import { useItemDelete, useItemDeleting } from './useItemDelete';
import styles from './SourceListCard.module.css';

/** Số nguồn mỗi trang. */
const PAGE_SIZE = 10;

/** Số cột của bảng: Tên nguồn, Loại, Tệp gốc, Ban hành, Trích việc, Tạo, Chi tiết. */
const COLUMN_COUNT = 7;

interface SourceListCardProps {
  /** Kho nguồn của nhóm (lọc Thuộc), hoặc Nguồn của tôi (lọc theo nhóm) */
  library: SourceLibrary;
  /** nút + Thêm nguồn (không thêm được: không có) */
  addButton: ReactNode;
}

/**
 * Thẻ Dung lượng nguồn và khung Danh sách nguồn.
 * @param props  xem SourceListCardProps
 * @returns      hai khung
 */
export function SourceListCard({ library, addButton }: SourceListCardProps) {
  const navigate = useNavigate();
  const scheduleDelete = useItemDelete();
  const { viewTeamId } = library;
  const { tableId, source, backTo } = library.sources;
  const sourcesTable = useServerTable({ tableId, source, pageSize: PAGE_SIZE });
  const { searchText: query, sorting, filters, hasCriteria, isPageLoading, errorMessage } = sourcesTable;
  const tagOptions = useTags('source', viewTeamId === null ? 'mine' : { teamId: viewTeamId }).data?.tags.map((tag) => ({ value: tag.id, label: tag.name }));
  const fields = sourceListFields(viewTeamId, tagOptions);
  const field = (key: string) => fields.find((one) => one.key === key)!;
  const openOtherTab = useOpenOtherTab(library);

  /**
   * Bấm một phần của thẻ Dung lượng: loại nguồn lọc bảng này; Tổ hợp sang thẻ Tổ hợp nguồn.
   * @param part  phần vừa bấm
   */
  const togglePart = (part: StoragePart) => {
    if (part === 'group') return openOtherTab(part);
    const { fieldKey, value } = sourceFilterOfPart(part);
    sourcesTable.setFilters(toggleQuickFilter(filters, fieldKey, value));
  };

  return (
    <>
      <SourceStatsRow
        library={library}
        items="sources"
        storageSelected={selectedSourcePart((fieldKey) => quickFilterValue(filters, fieldKey))}
        onStorageToggle={togglePart}
        filters={filters}
        onFiltersChange={sourcesTable.setFilters}
      />
      <ListCard
        tabs={<SourceLibraryTabs library={library} />}
        title="Danh sách nguồn"
        refresh={<RefreshButton query={sourcesTable.pageQuery} label="danh sách nguồn" size="small" />}
        actions={addButton}
      >
        <TableToolbar
          fields={fields}
          filterOptions={sourcesTable.filterOptions}
          query={sourcesTable.query}
          onQueryChange={sourcesTable.setQuery}
          searchPlaceholder="Tìm theo tên nguồn, nội dung, loại, đuôi tệp, chủ thể ban hành, tổ hợp, tag, người tạo"
          searchLabel="Tìm nguồn"
          sorting={sorting}
          onSortingChange={sourcesTable.setSorting}
          defaultSortNote="Bảng đang xếp theo ngày ban hành mới trước."
          filters={filters}
          onFiltersChange={sourcesTable.setFilters}
          defaultFilterKey="type"
        />

        {/* Đang chờ trang mới: trang cũ mờ đi, không bấm được, có vạch tải ở mép trên bảng */}
        <div className={`${tableStyles.tableWrap} ${isPageLoading ? tableStyles.pageLoading : ''}`}>
          <table className={tableStyles.table} aria-busy={isPageLoading}>
            <thead>
              <tr>
                <HeaderCell field={field('title')} extra={[field(viewTeamId === null ? 'team' : 'owner')]} sorting={sorting} filters={filters} />
                <HeaderCell field={field('type')} extra={[field('extension')]} sorting={sorting} filters={filters} />
                <HeaderCell field={field('store')} sorting={sorting} filters={filters} />
                <HeaderCell field={field('date')} extra={[field('issuer')]} label="Ban hành" sorting={sorting} filters={filters} />
                <HeaderCell field={field('extract')} sorting={sorting} filters={filters} />
                <HeaderCell field={field('createdAt')} extra={[field('createdBy')]} label="Tạo" sorting={sorting} filters={filters} />
                <th>
                  <span className="sr-only">Mở</span>
                </th>
              </tr>
            </thead>
            {sourcesTable.isFirstLoad ? (
              <MessageRow>Đang tải danh sách nguồn…</MessageRow>
            ) : errorMessage ? (
              <MessageRow>
                <LoadError message={errorMessage} />
              </MessageRow>
            ) : sourcesTable.rows.length === 0 ? (
              <MessageRow>{hasCriteria ? 'Không có nguồn nào khớp tìm kiếm hoặc bộ lọc.' : 'Chưa có nguồn nào.'}</MessageRow>
            ) : (
              sourcesTable.rows.map((row) => (
                <SourceRow
                  key={row.id}
                  source={row}
                  query={query}
                  viewTeamId={viewTeamId}
                  onOpen={() => navigate(sourcePagePath(row.id), { state: { backTo } })}
                  onDelete={() => scheduleDelete('source', row)}
                />
              ))
            )}
          </table>
        </div>

        <Pager
          pageIndex={sourcesTable.pageIndex}
          pageCount={sourcesTable.pageCount}
          pageSize={PAGE_SIZE}
          total={sourcesTable.total}
          unit="nguồn"
          onPageChange={sourcesTable.setPageIndex}
          loading={isPageLoading}
        />
      </ListCard>
    </>
  );
}

/**
 * Một dòng nguồn (sourceRow của bản mẫu), hai tầng trong một <tbody>: các cột, rồi thông tin phụ trải hết bề ngang (mỗi thông tin một dòng); bấm hoặc Enter để mở trang nguồn.
 * Bảng Nguồn trong tổ hợp (inGroup): thông tin phụ là tên tệp gốc, không có cột Tạo.
 * @param source      nguồn
 * @param query       chữ đang tìm, để tô sáng
 * @param viewTeamId  Kho nguồn đang xem; Nguồn của tôi: null (dòng phụ nhóm, sourceOwnerLines)
 * @param inGroup     dòng ở bảng Nguồn trong tổ hợp
 * @param onOpen      mở trang nguồn
 * @param onDelete    xóa nguồn (người sửa được mới thấy nút); bảng Nguồn trong tổ hợp: không có
 * @returns           <tbody>
 */
export function SourceRow({
  source,
  query = '',
  viewTeamId,
  inGroup = false,
  onOpen,
  onDelete,
}: {
  source: SourceSummary;
  query?: string;
  viewTeamId: string | null;
  inGroup?: boolean;
  onOpen: () => void;
  onDelete?: () => void;
}) {
  const deleting = useItemDeleting('source', source.id);
  const tags = inGroup ? [] : listTagsOf(source, viewTeamId);
  const ownerLines = inGroup ? [] : sourceOwnerLines(source, viewTeamId);
  const hasMeta = inGroup || tags.length > 0 || ownerLines.length > 0;
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') onOpen();
  };
  return (
    <tbody
      className={`${tableStyles.rowLink} ${hasMeta ? tableStyles.hasMeta : ''} ${deleting ? tableStyles.pendingRow : ''}`}
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={onKeyDown}
    >
      <tr>
        <td className={tableStyles.nameCell}>
          <span className={tableStyles.wrapText}>
            <Highlight text={source.title} query={query} />
          </span>
        </td>
        <td>
          <SourceTypePill type={source.type}>
            <Highlight text={SOURCE_TYPE_LABEL[source.type]} query={query} />
          </SourceTypePill>
          <span className={tableStyles.subLine}>
            <Highlight text={fileExtLabel(source.file.name)} query={query} />
          </span>
        </td>
        <td>
          <span className={styles.storeCell}>
            {source.file.drive ? <DriveFileTag drive={source.file.drive} /> : <span className={styles.where}>{SOURCE_STORE_OPTIONS[0].label}</span>}
            <FileStateBadge file={source.file} />
          </span>
        </td>
        <td className={tableStyles.nameCell}>
          <Highlight text={source.issuer} query={query} />
          <span className={tableStyles.subLine}>{formatDateTime(source.date)}</span>
        </td>
        <td>
          <SourceExtractPill status={source.extract}>
            <Highlight text={SOURCE_EXTRACT_LABEL[source.extract]} query={query} />
          </SourceExtractPill>
        </td>
        {!inGroup && (
          <td className={tableStyles.nameCell}>
            {source.createdBy ? <Highlight text={source.createdBy.name} query={query} /> : <span className={tableStyles.dash}>{EMPTY_TEXT}</span>}
            <span className={tableStyles.subLine}>{formatDateTime(source.createdAt)}</span>
          </td>
        )}
        <td className={tableStyles.goCell}>
          {deleting ? (
            <PendingDeleteLabel />
          ) : (
            <span className={tableStyles.goWrap}>
              {onDelete && source.canEdit && (
                <RowDeleteButton what="nguồn" name={source.title} blocked={source.inUse ? SOURCE_MESSAGES.inUse : null} onDelete={onDelete} />
              )}
              <span className={tableStyles.goLabel}>Chi tiết ›</span>
            </span>
          )}
        </td>
      </tr>
      {hasMeta && (
        <tr>
          <td colSpan={inGroup ? COLUMN_COUNT - 1 : COLUMN_COUNT} className={tableStyles.metaCell}>
            {ownerLines.map((line) => (
              <span key={line} className={viewTeamId === null ? '' : styles.sharedTag}>
                <Highlight text={line} query={query} />
              </span>
            ))}
            {tags.length > 0 && <TagLine kind="source" scope={viewTeamId === null ? 'mine' : { teamId: viewTeamId }} tags={tags} search={query} />}
            {inGroup && <span>{source.file.name}</span>}
          </td>
        </tr>
      )}
    </tbody>
  );
}

/**
 * Một dòng chữ chiếm cả bề ngang bảng: đang tải, lỗi, hoặc không có nguồn.
 * @param children  nội dung
 * @returns         <tr>
 */
function MessageRow({ children }: { children: ReactNode }) {
  return (
    <tbody>
      <tr>
        <td colSpan={COLUMN_COUNT} className={tableStyles.messageCell}>
          {children}
        </td>
      </tr>
    </tbody>
  );
}
