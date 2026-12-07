/* Gọi API danh sách phân trang ở máy chủ (docs 09): mỗi lần lấy đúng một trang, xem xong trang nào thì tải trước trang sau.
   Mỗi danh sách khai báo một ListSource (khóa lưu tạm + cách lấy một trang). Hai kiểu giao diện dùng chung phần tải trang ở đây:
   bảng có nút chuyển trang (useServerTable) và danh sách cuộn tới đâu tải tới đó (useScrollList). */
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { listQueryParams, type FieldOption, type ListPageMeta, type ListQuery } from '@qlcv/shared';

/** Một trang đã tải: các dòng, tổng số dòng khớp, trang thật sự, lựa chọn lọc. */
export interface ListPage<Row> {
  rows: Row[];
  /** Số dòng khớp tìm kiếm và bộ lọc (tất cả các trang) */
  total: number;
  /** Trang máy chủ thật sự trả về, đếm từ 1 */
  page: number;
  /** Lựa chọn lọc của các cột select không có lựa chọn cố định */
  filterOptions: Record<string, FieldOption[]>;
}

/** Nguồn của một bảng danh sách. */
export interface ListSource<Row> {
  /** Khóa gốc trong TanStack Query, vd ['forms', 'mine']. Làm mới khóa này (invalidateQueries) là làm mới mọi trang */
  queryKey: readonly unknown[];
  /** Lấy một trang */
  fetchPage: (listQuery: ListQuery) => Promise<ListPage<Row>>;
}

/**
 * Ghép đường dẫn API danh sách với các tham số của một trang.
 * @param path       đường dẫn sau /api, vd '/forms/mine'
 * @param listQuery  trang, số dòng, chữ tìm, sắp xếp, lọc
 * @returns          vd '/forms/mine?page=2&pageSize=8'
 */
export function listPath(path: string, listQuery: ListQuery): string {
  return `${path}?${new URLSearchParams(listQueryParams(listQuery))}`;
}

/**
 * Đổi trang máy chủ trả (mảng dòng mang tên riêng của nhóm, vd forms) sang ListPage.
 * @param rows      mảng dòng của trang, vd response.forms
 * @param pageMeta  phần chung: total, page, filterOptions
 * @returns         trang theo ListPage
 */
export function toListPage<Row>(rows: Row[], { total, page, filterOptions }: ListPageMeta): ListPage<Row> {
  return { rows, total, page, filterOptions };
}

/** Một trang đã tải được coi là còn mới trong khoảng này: quay lại trang đó thì hiện ngay, không tải lại. */
const PAGE_STALE_TIME_MS = 30_000;

/**
 * Cách tải một trang cho useQuery / useQueries / prefetchQuery: khóa lưu tạm là khóa gốc của nguồn rồi các tham số của trang.
 * @param source     nguồn của danh sách
 * @param listQuery  trang, số dòng, chữ tìm, sắp xếp, lọc
 * @returns          queryKey (vd ['forms', 'mine', 'page', { page: '2', pageSize: '8' }]), queryFn, staleTime
 */
export function pageQueryOptions<Row>(source: ListSource<Row>, listQuery: ListQuery) {
  return {
    queryKey: [...source.queryKey, 'page', listQueryParams(listQuery)] as const,
    queryFn: () => source.fetchPage(listQuery),
    staleTime: PAGE_STALE_TIME_MS,
  };
}

/**
 * Trang đang xem đã tải xong mà còn trang sau thì tải trước trang sau (lưu tạm, chưa hiện).
 * @param source     nguồn của danh sách
 * @param listQuery  lần hỏi trang đang xem
 * @param shownPage  trang đang xem đã tải; chưa có thì không tải trước
 * @param enabled    được tải trước không (vd không tải lúc đang gõ tìm kiếm)
 */
export function usePrefetchNextPage<Row>(source: ListSource<Row>, listQuery: ListQuery, shownPage: ListPage<Row> | undefined, enabled: boolean) {
  const queryClient = useQueryClient();
  const hasNext = !!shownPage && shownPage.page * listQuery.pageSize < shownPage.total;
  const nextQuery: ListQuery = { ...listQuery, page: (shownPage?.page ?? listQuery.page) + 1 };
  const nextKey = JSON.stringify(listQueryParams(nextQuery));
  useEffect(() => {
    if (enabled && hasNext) void queryClient.prefetchQuery(pageQueryOptions(source, nextQuery));
    // nextQuery dựng lại mỗi lần vẽ nên không đưa vào danh sách theo dõi; nextKey đại diện cho nó
  }, [enabled, hasNext, nextKey, queryClient, source]);
}
