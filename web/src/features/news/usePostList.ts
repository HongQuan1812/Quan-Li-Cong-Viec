/* Tìm, lọc và các trang tin của một bảng tin (bảng tin chính, ngăn Tin đã ghim): nhớ cách xem, tải theo tìm / lọc ở máy chủ, cuộn gần hết thì tải thêm. */
import { useEffect, useState } from 'react';
import { POST_MESSAGES, POST_PAGE_SIZE, postListFields, type FieldOption, type Post } from '@qlcv/shared';
import type { ListSource } from '../../api/lists';
import { useScrollList } from '../../components/list/useScrollList';
import { readTableState, saveTableState } from '../../components/table/tableStateStore';
import { createFilterGroup, isFilterActive, toListFilters, type FilterGroup } from '../../components/table/tableTools';
import { useSearchText } from '../../components/table/useSearchText';

/** Giá trị rỗng dùng chung khi chưa tải xong, để thanh Lọc không bị tính lại mỗi lần vẽ. */
const NO_FILTER_OPTIONS: Record<string, FieldOption[]> = {};

/**
 * Một bảng tin có tìm, lọc.
 * @param tableId     tên bảng để nhớ tìm, lọc
 * @param source      nguồn tin (giữ nguyên tham chiếu)
 * @param viewTeamId  thẻ Tin tức của nhóm đang xem; Tin của tôi: null (thêm cột lọc Nhóm)
 * @returns           thuộc tính cho TableToolbar (trừ extraButtons), chữ tìm (tô trong tin), có đang tìm / lọc không, các tin
 */
export function usePostList(tableId: string, source: ListSource<Post>, viewTeamId: string | null) {
  // Tìm, lọc: bắt đầu từ cách xem đã nhớ, đổi thì nhớ lại (không có trang: luôn từ tin mới nhất)
  const [saved] = useState(() => readTableState(tableId));
  const { query, setQuery, searchText } = useSearchText(saved?.query ?? '');
  const [filters, setFilters] = useState<FilterGroup>(() => saved?.filters ?? createFilterGroup());
  useEffect(() => {
    saveTableState(tableId, { query, sorting: [], filters, pageIndex: 0 });
  }, [tableId, query, filters]);
  const hasCriteria = searchText.trim() !== '' || isFilterActive(filters);

  // Tải tin theo tìm, lọc, cuộn gần hết thì tải thêm
  const postsList = useScrollList({
    source,
    criteria: { search: searchText.trim(), sort: [], filters: toListFilters(filters) },
    pageSize: POST_PAGE_SIZE,
    getRowId: (post) => post.id,
  });

  const toolbarProps = {
    fields: postListFields(viewTeamId),
    filterOptions: postsList.filterOptions ?? NO_FILTER_OPTIONS,
    query,
    onQueryChange: setQuery,
    searchPlaceholder: POST_MESSAGES.searchPlaceholder,
    searchLabel: 'Tìm tin',
    filters,
    onFiltersChange: setFilters,
    defaultFilterKey: viewTeamId === null ? 'team' : 'by',
  };

  return { toolbarProps, searchText, hasCriteria, postsList };
}
