/* Cuối danh sách cuộn tới đâu tải tới đó (useScrollList): cuộn tới gần đây thì hiện thêm một trang; đang chờ trang sau thì ghi "Đang tải thêm…".
   Dùng được cả khi danh sách cuộn trong khung riêng (nhóm việc) lẫn khi cả trang cuộn (điện thoại, khung Chờ xử lí). */
import { useEffect, useRef } from 'react';
import styles from './LoadMore.module.css';

/** Còn cách cuối danh sách bấy nhiêu thì tải thêm, để người dùng ít phải chờ. */
const LOAD_AHEAD_MARGIN = '0px 0px 240px 0px';

interface LoadMoreProps {
  /** Còn trang chưa hiện */
  hasMore: boolean;
  /** Đang tải trang vừa thêm */
  loading: boolean;
  /** Hiện thêm một trang */
  onLoadMore: () => void;
  /** Số dòng đang hiện: đổi thì kiểm lại (vẫn còn thấy cuối danh sách thì tải tiếp) */
  shownCount: number;
}

/**
 * Điểm cuối danh sách.
 * @param props  xem LoadMoreProps
 * @returns      <div> (không còn trang nào thì không có gì)
 */
export function LoadMore({ hasMore, loading, onLoadMore, shownCount }: LoadMoreProps) {
  const markerRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef(onLoadMore);
  useEffect(() => {
    loadMoreRef.current = onLoadMore;
  });

  // Thấy điểm cuối thì tải thêm; đặt lại mỗi lần số dòng đổi, để danh sách vẫn ngắn hơn khung thì tải tiếp
  useEffect(() => {
    const marker = markerRef.current;
    if (!marker || !hasMore) return;
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && loadMoreRef.current(), { rootMargin: LOAD_AHEAD_MARGIN });
    observer.observe(marker);
    return () => observer.disconnect();
  }, [hasMore, shownCount]);

  if (!hasMore) return null;
  return (
    <div ref={markerRef} className={styles.more} aria-live="polite">
      {loading ? 'Đang tải thêm…' : null}
    </div>
  );
}
