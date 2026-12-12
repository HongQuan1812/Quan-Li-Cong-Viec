/* Cách xem Danh sách công việc của một trang (thẻ Phân công, Việc của tôi): chữ tìm, các dòng sắp xếp, cây lọc; xem Danh sách hay Lịch, kì đang xem của Lịch.
   Trang giữ (không phải khung danh sách) vì các khung thống kê cũng đọc, đổi bộ lọc: bấm ô thống kê là thêm điều kiện ở tầng ngoài của bảng Lọc.
   Nhớ lại khi đi qua trang khác rồi quay lại (tableStateStore), như các bảng. */
import { useEffect, useState } from 'react';
import { vietnamNow } from '@qlcv/shared';
import type { Period } from '../../components/PeriodNav';
import { readTableState, saveTableState } from '../../components/table/tableStateStore';
import { createFilterGroup, quickFilterValue, setQuickFilter, toggleQuickFilter, toListFilters, type FilterGroup, type SortRules } from '../../components/table/tableTools';
import { useSearchText } from '../../components/table/useSearchText';

/** Các cột có ô thống kê bấm để lọc (Theo trạng thái, Tag công việc, Theo nhóm): đang lọc theo một cột này thì nút Thống kê có chấm xanh. */
const STATS_FILTER_KEYS = ['status', 'tag', 'team'];

/** Hai cách xem danh sách việc: Danh sách (các nhóm trạng thái), Lịch (Năm / Tháng / Tuần). */
export const TASK_LIST_MODES = [
  ['list', 'Danh sách'],
  ['calendar', 'Lịch'],
] as const;
export type TaskListMode = (typeof TASK_LIST_MODES)[number][0];

/** Cách xem, kì, có ghi thêm ngày âm không của Lịch đã chọn ở từng danh sách (nhớ tới khi tải lại trang); chưa chọn: Danh sách, lịch tháng này, không ghi ngày âm. */
const savedModes = new Map<string, { mode: TaskListMode; period: Period; lunar: boolean }>();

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
  const [mode, setMode] = useState<TaskListMode>(() => savedModes.get(tableId)?.mode ?? 'list');
  const [period, setPeriod] = useState<Period>(() => savedModes.get(tableId)?.period ?? { view: 'month', date: vietnamNow().slice(0, 10) });
  const [lunar, setLunar] = useState(() => savedModes.get(tableId)?.lunar ?? false);

  // Nhớ lại mỗi khi cách xem thay đổi (danh sách cuộn, không có trang)
  useEffect(() => {
    saveTableState(tableId, { query, sorting, filters, pageIndex: 0 });
  }, [tableId, query, sorting, filters]);
  useEffect(() => {
    savedModes.set(tableId, { mode, period, lunar });
  }, [tableId, mode, period, lunar]);

  return {
    query,
    setQuery,
    searchText: searchText.trim(),
    sorting,
    setSorting,
    filters,
    setFilters,
    /** Danh sách hay Lịch */
    mode,
    setMode,
    /** kì đang xem của Lịch */
    period,
    setPeriod,
    /** Lịch ghi thêm ngày âm */
    lunar,
    setLunar,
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
