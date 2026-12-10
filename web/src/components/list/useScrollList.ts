/* Danh sách cuộn tới đâu tải tới đó (docs 09): danh sách việc, khung Chờ xử lí, kết quả tìm nhóm công khai, bảng tin.
   Gọi API y như bảng phân trang (ListSource, mỗi lần một trang, lưu tạm theo trang, xem xong trang nào thì tải trước trang sau: api/lists.ts);
   chỉ khác cách hiện: các trang đã tải nối liền nhau, cuộn gần hết (LoadMore) thì hiện thêm một trang.
   Đổi chữ tìm, lọc, sắp xếp thì về trang 1; trong lúc chờ vẫn hiện kết quả cũ cho khỏi nháy. */
import { useState } from 'react';
import { keepPreviousData, useQueries } from '@tanstack/react-query';
import type { FieldOption, ListQuery } from '@qlcv/shared';
import { pageQueryOptions, usePrefetchNextPage, type ListPage, type ListSource } from '../../api/lists';
import type { LoadResult } from '../LoadError';

/** Tìm, sắp xếp, lọc của danh sách (không tính trang). */
export type ScrollListCriteria = Pick<ListQuery, 'search' | 'sort' | 'filters'>;

/** Không tìm, không sắp xếp (thứ tự mặc định của danh sách), không lọc. */
export const NO_LIST_CRITERIA: ScrollListCriteria = { search: '', sort: [], filters: { join: 'and', children: [] } };

interface ScrollListOptions<Row> {
  /** Nguồn của danh sách. Phải giữ nguyên tham chiếu (hằng số, hoặc useMemo) */
  source: ListSource<Row>;
  /** Tìm, sắp xếp, lọc */
  criteria: ScrollListCriteria;
  /** Số dòng mỗi lần tải (SCROLL_PAGE_SIZE) */
  pageSize: number;
  /** id của dòng: một dòng chuyển trang giữa hai lần tải (vd vừa có dòng mới) thì chỉ hiện một lần */
  getRowId: (row: Row) => string | number;
  /** false: chưa tải (vd nhóm việc đang đóng, ô tìm chưa đủ chữ) */
  enabled?: boolean;
}

/** Dữ liệu và trạng thái của một danh sách cuộn. */
export interface ScrollList<Row> {
  /** Các dòng của mọi trang đã hiện, nối liền */
  rows: Row[];
  /** Số dòng khớp (tất cả các trang); chưa tải: undefined */
  total: number | undefined;
  /** Lựa chọn lọc của các cột select không có lựa chọn cố định (theo trang 1); chưa tải: undefined */
  filterOptions: Record<string, FieldOption[]> | undefined;
  /** Còn trang chưa hiện */
  hasMore: boolean;
  /** Hiện thêm một trang (LoadMore gọi khi cuộn gần hết); trang cuối đang hiện chưa tải xong thì chưa thêm */
  loadMore: () => void;
  /** Đang tải trang vừa thêm */
  isLoadingMore: boolean;
  /** Kết quả gộp các trang, cho nút ↻ (tải lại mọi trang đã hiện) và câu báo lỗi */
  query: LoadResult & { isFetching: boolean; refetch: () => Promise<LoadResult> };
}

/**
 * Danh sách cuộn tới đâu tải tới đó.
 * @param options  nguồn, tìm / sắp xếp / lọc, số dòng mỗi lần, id của dòng, có tải chưa
 * @returns        xem ScrollList
 */
export function useScrollList<Row>({ source, criteria, pageSize, getRowId, enabled = true }: ScrollListOptions<Row>): ScrollList<Row> {
  // Số trang đang hiện, kèm điều kiện lúc chọn: điều kiện đổi thì về 1 trang
  const criteriaKey = JSON.stringify(criteria);
  const [shown, setShown] = useState({ pageCount: 1, criteriaKey });
  const pageCount = shown.criteriaKey === criteriaKey ? shown.pageCount : 1;
  const queryOf = (page: number): ListQuery => ({ ...criteria, page, pageSize });

  // Tải mọi trang đang hiện (trang đã tải trước thì có ngay); đổi điều kiện thì giữ kết quả cũ trong lúc chờ
  const pages = useQueries({
    queries: Array.from({ length: pageCount }, (_, index) => ({ ...pageQueryOptions(source, queryOf(index + 1)), placeholderData: keepPreviousData, enabled })),
  });
  // Chỉ nối các trang liền nhau đã có từ trang 1, để thứ tự không lẫn
  const loadedPages: ListPage<Row>[] = [];
  for (const page of pages) {
    if (!page.data) break;
    loadedPages.push(page.data);
  }
  const lastPage = loadedPages.at(-1);
  const lastQuery = pages.at(-1);
  const isLastLoaded = loadedPages.length === pageCount && !lastQuery?.isPlaceholderData;
  const hasMore = !!lastPage && lastPage.page * pageSize < lastPage.total;

  // Trang cuối đang hiện tải xong thì tải trước trang sau
  usePrefetchNextPage(source, queryOf(pageCount), isLastLoaded ? lastPage : undefined, enabled);

  // Bỏ dòng trùng (dòng chuyển trang giữa hai lần tải)
  const seen = new Set<string | number>();
  const rows: Row[] = [];
  for (const row of loadedPages.flatMap((page) => page.rows)) {
    if (seen.has(getRowId(row))) continue;
    seen.add(getRowId(row));
    rows.push(row);
  }

  const firstPage = pages[0];
  return {
    rows,
    total: lastPage?.total,
    filterOptions: loadedPages[0]?.filterOptions,
    hasMore,
    loadMore: () => {
      if (hasMore && isLastLoaded) setShown({ pageCount: pageCount + 1, criteriaKey });
    },
    isLoadingMore: pageCount > 1 && !isLastLoaded,
    query: {
      isError: pages.some((page) => page.isError),
      data: firstPage?.data,
      error: pages.find((page) => page.error)?.error ?? null,
      isFetching: pages.some((page) => page.isFetching),
      refetch: async () => {
        const results = await Promise.all(pages.map((page) => page.refetch()));
        const failed = results.find((result) => result.isError);
        return { isError: !!failed, data: results[0]?.data, error: failed?.error ?? null };
      },
    },
  };
}
