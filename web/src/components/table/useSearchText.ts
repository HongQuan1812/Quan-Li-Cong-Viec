/* Ô tìm của danh sách phân trang ở máy chủ: chữ đang gõ hiện ngay trong ô, chờ người dùng ngừng gõ một chút mới đổi chữ gửi lên máy chủ.
   Dùng ở bảng có nút chuyển trang (useServerTable) và danh sách việc (useTaskListView). */
import { useEffect, useState } from 'react';

/** Thời gian chờ sau lần gõ cuối rồi mới tìm trên máy chủ. */
const SEARCH_DEBOUNCE_MS = 300;

/**
 * Chữ trong ô tìm và chữ đã gửi.
 * @param initialQuery  chữ lúc đầu (cách xem đã nhớ)
 * @returns             query: chữ trong ô · setQuery · searchText: chữ gửi lên máy chủ (ứng với các dòng đang hiện, để tô sáng)
 */
export function useSearchText(initialQuery: string) {
  const [query, setQuery] = useState(initialQuery);
  const [searchText, setSearchText] = useState(initialQuery);

  // Ngừng gõ một lúc thì mới tìm trên máy chủ
  useEffect(() => {
    if (query === searchText) return;
    const timer = setTimeout(() => setSearchText(query), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, searchText]);

  return { query, setQuery, searchText };
}
