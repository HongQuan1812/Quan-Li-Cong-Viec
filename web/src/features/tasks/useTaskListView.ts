/* Cách xem Danh sách công việc của một trang (thẻ Phân công, Việc của tôi): chữ tìm, các dòng sắp xếp, cây lọc.
   Trang giữ (không phải khung danh sách) vì các khung thống kê cũng đọc, đổi bộ lọc: bấm ô thống kê là thêm điều kiện ở tầng ngoài của bảng Lọc.
   Nhớ lại khi đi qua trang khác rồi quay lại (tableStateStore), như các bảng. */
import { useEffect, useState } from 'react';
import { readTableState, saveTableState } from '../../components/table/tableStateStore';
import { createFilterGroup, quickFilterValue, setQuickFilter, toggleQuickFilter, toListFilters, type FilterGroup, type SortRules } from '../../components/table/tableTools';
import { useSearchText } from '../../components/table/useSearchText';

/** Các cột có ô thống kê bấm để lọc (Theo trạng thái, Theo nhóm công việc, Theo nhóm): đang lọc theo một cột này thì nút Thống kê có chấm xanh. */
const STATS_FILTER_KEYS = ['status', 'workGroup', 'team'];

/**
 * Tên riêng của Danh sách công việc ở thẻ Phân công của một nhóm (nhớ cách xem).
 * @param teamId  id nhóm
 * @returns       vd 'team.t1.tasks'
 */
export const teamTasksTableId = (teamId: string) => `team.${teamId}.tasks`;

/**
 * Đặt sẵn một điều kiện lọc cho danh sách trước khi sang trang đó (bấm tên một người ở khung Công việc theo thành viên → Phân công lọc việc người đó).
 * Cách xem khác (chữ tìm, sắp xếp, điều kiện cột khác) giữ nguyên.
 * @param tableId   tên riêng của danh sách
 * @param fieldKey  cột, vd 'person'
 * @param value     giá trị
 */
export function presetTaskListFilter(tableId: string, fieldKey: string, value: string): void {
  const saved = readTableState(tableId);
  saveTableState(tableId, {
    query: saved?.query ?? '',
    sorting: saved?.sorting ?? [],
    filters: setQuickFilter(saved?.filters ?? createFilterGroup(), fieldKey, value),
    pageIndex: 0,
  });
}

/**
 * Cách xem Danh sách công việc.
 * @param tableId  tên riêng để nhớ, vd 'team.t1.tasks'
 * @returns        chữ trong ô tìm / chữ đã gửi, sắp xếp, lọc và hàm đổi; quickFilter / toggleQuick cho ô thống kê; criteria gửi lên máy chủ
 */
export function useTaskListView(tableId: string) {
  // Bắt đầu từ cách xem đã nhớ (nếu có)
  const [saved] = useState(() => readTableState(tableId));
  const { query, setQuery, searchText } = useSearchText(saved?.query ?? '');
  const [sorting, setSorting] = useState<SortRules>(saved?.sorting ?? []);
  const [filters, setFilters] = useState<FilterGroup>(() => saved?.filters ?? createFilterGroup());

  // Nhớ lại mỗi khi cách xem thay đổi (danh sách cuộn, không có trang)
  useEffect(() => {
    saveTableState(tableId, { query, sorting, filters, pageIndex: 0 });
  }, [tableId, query, sorting, filters]);

  return {
    query,
    setQuery,
    searchText: searchText.trim(),
    sorting,
    setSorting,
    filters,
    setFilters,
    /** Giá trị đang lọc bằng ô thống kê ở một cột (quickFilterValue) */
    quickFilter: (fieldKey: string) => quickFilterValue(filters, fieldKey),
    /** Bấm ô thống kê: lọc theo giá trị đó, bấm lại thì bỏ (null = ô trống) */
    toggleQuick: (fieldKey: string, value: string | null) => setFilters((current) => toggleQuickFilter(current, fieldKey, value)),
    /** Đang lọc theo một ô thống kê (chấm xanh ở nút Thống kê) */
    statsFiltered: STATS_FILTER_KEYS.some((fieldKey) => quickFilterValue(filters, fieldKey) !== undefined),
    /** Tìm, lọc gửi lên máy chủ */
    criteria: { search: searchText.trim(), filters: toListFilters(filters) },
  };
}

/** Cách xem Danh sách công việc (useTaskListView). */
export type TaskListView = ReturnType<typeof useTaskListView>;
