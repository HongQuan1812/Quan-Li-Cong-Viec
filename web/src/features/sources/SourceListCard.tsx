/* Khung Danh sách nguồn (sources() của bản mẫu, docs 06): dùng ở trang Nguồn của tôi và thẻ Kho nguồn của nhóm.
   Bảng: Tên nguồn (Nguồn của tôi: dòng phụ ghi nhóm sở hữu) · Loại (nhãn loại, dòng phụ đuôi tệp) · Ban hành (chủ thể, ngày) · Tạo (người, ngày) · Chi tiết ›;
   tìm (cả trong tóm tắt) / Sắp xếp / Lọc / phân trang ở máy chủ, mặc định ngày ban hành mới trước. Bấm dòng mở trang nguồn.
   Chưa có ở đây: cột Tệp gốc, thẻ Dung lượng (6b), Trích việc (6e), nút xóa (6h), thẻ Tổ hợp nguồn (6g). */
import type { KeyboardEvent, ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { SOURCE_TYPE_LABEL, fileExtLabel, formatDateTime, sourceListFields, type SourceSummary } from '@qlcv/shared';
import type { ListSource } from '../../api/lists';
import { sourcePagePath } from '../../app/paths';
import { ListCard } from '../../components/ListCard';
import { LoadError } from '../../components/LoadError';
import { RefreshButton } from '../../components/RefreshButton';
import { HeaderCell } from '../../components/table/HeaderCell';
import { Highlight } from '../../components/table/Highlight';
import { Pager } from '../../components/table/Pager';
import { TableToolbar } from '../../components/table/TableToolbar';
import { useServerTable } from '../../components/table/useServerTable';
import { EMPTY_TEXT } from '../../lib/format';
import type { BackTarget } from '../tasks/taskBack';
import tableStyles from '../../components/table/table.module.css';
import { SourceTypePill } from './SourceTypePill';

/** Số nguồn mỗi trang. */
const PAGE_SIZE = 10;

/** Số cột của bảng: Tên nguồn, Loại, Ban hành, Tạo, Chi tiết. */
const COLUMN_COUNT = 5;

interface SourceListCardProps {
  /** tên bảng, để nhớ cách xem khi đi qua trang khác rồi quay lại */
  tableId: string;
  source: ListSource<SourceSummary>;
  /** Nguồn của tôi: dòng phụ ghi nhóm sở hữu, lọc theo nhóm */
  mine: boolean;
  /** nút + Thêm nguồn (không thêm được: không có) */
  addButton: ReactNode;
  /** trang này, cho nút ‹ Quay lại của trang nguồn */
  backTo: BackTarget;
}

/**
 * Khung Danh sách nguồn.
 * @param props  xem SourceListCardProps
 * @returns      khung (ListCard)
 */
export function SourceListCard({ tableId, source, mine, addButton, backTo }: SourceListCardProps) {
  const navigate = useNavigate();
  const sourcesTable = useServerTable({ tableId, source, pageSize: PAGE_SIZE });
  const { searchText: query, sorting, filters, hasCriteria, isPageLoading, errorMessage } = sourcesTable;
  const fields = sourceListFields(mine);
  const field = (key: string) => fields.find((one) => one.key === key)!;

  return (
    <ListCard title="Danh sách nguồn" refresh={<RefreshButton query={sourcesTable.pageQuery} label="danh sách nguồn" size="small" />} actions={addButton}>
      <TableToolbar
        fields={fields}
        filterOptions={sourcesTable.filterOptions}
        query={sourcesTable.query}
        onQueryChange={sourcesTable.setQuery}
        searchPlaceholder="Tìm theo tên nguồn, nội dung, loại, đuôi tệp, chủ thể ban hành, người tạo"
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
              <HeaderCell field={field('title')} extra={mine ? [field('team')] : []} sorting={sorting} filters={filters} />
              <HeaderCell field={field('type')} extra={[field('extension')]} sorting={sorting} filters={filters} />
              <HeaderCell field={field('date')} extra={[field('issuer')]} label="Ban hành" sorting={sorting} filters={filters} />
              <HeaderCell field={field('createdAt')} extra={[field('createdBy')]} label="Tạo" sorting={sorting} filters={filters} />
              <th>
                <span className="sr-only">Mở</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sourcesTable.isFirstLoad ? (
              <MessageRow>Đang tải danh sách nguồn…</MessageRow>
            ) : errorMessage ? (
              <MessageRow>
                <LoadError message={errorMessage} />
              </MessageRow>
            ) : sourcesTable.rows.length === 0 ? (
              <MessageRow>{hasCriteria ? 'Không có nguồn nào khớp tìm kiếm hoặc bộ lọc.' : 'Chưa có nguồn nào.'}</MessageRow>
            ) : (
              sourcesTable.rows.map((row) => <SourceRow key={row.id} source={row} query={query} mine={mine} onOpen={() => navigate(sourcePagePath(row.id), { state: { backTo } })} />)
            )}
          </tbody>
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
  );
}

/**
 * Một dòng nguồn (sourceRow của bản mẫu); bấm hoặc Enter để mở trang nguồn.
 * @param source  nguồn
 * @param query   chữ đang tìm, để tô sáng
 * @param mine    Nguồn của tôi: dòng phụ ghi nhóm sở hữu
 * @param onOpen  mở trang nguồn
 * @returns       <tr>
 */
function SourceRow({ source, query, mine, onOpen }: { source: SourceSummary; query: string; mine: boolean; onOpen: () => void }) {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') onOpen();
  };
  return (
    <tr className={tableStyles.rowLink} tabIndex={0} onClick={onOpen} onKeyDown={onKeyDown}>
      <td className={tableStyles.nameCell}>
        <span className={tableStyles.wrapText}>
          <Highlight text={source.title} query={query} />
        </span>
        {mine && (
          <span className={tableStyles.subLine}>
            <Highlight text={source.team.name} query={query} />
          </span>
        )}
      </td>
      <td>
        <SourceTypePill type={source.type}>
          <Highlight text={SOURCE_TYPE_LABEL[source.type]} query={query} />
        </SourceTypePill>
        <span className={tableStyles.subLine}>
          <Highlight text={fileExtLabel(source.file.name)} query={query} />
        </span>
      </td>
      <td className={tableStyles.nameCell}>
        <Highlight text={source.issuer} query={query} />
        <span className={tableStyles.subLine}>{formatDateTime(source.date)}</span>
      </td>
      <td className={tableStyles.nameCell}>
        {source.createdBy ? <Highlight text={source.createdBy.name} query={query} /> : <span className={tableStyles.dash}>{EMPTY_TEXT}</span>}
        <span className={tableStyles.subLine}>{formatDateTime(source.createdAt)}</span>
      </td>
      <td className={tableStyles.goCell}>
        <span className={tableStyles.goLabel}>Chi tiết ›</span>
      </td>
    </tr>
  );
}

/**
 * Một dòng chữ chiếm cả bề ngang bảng: đang tải, lỗi, hoặc không có nguồn.
 * @param children  nội dung
 * @returns         <tr>
 */
function MessageRow({ children }: { children: ReactNode }) {
  return (
    <tr>
      <td colSpan={COLUMN_COUNT} className={tableStyles.messageCell}>
        {children}
      </td>
    </tr>
  );
}
