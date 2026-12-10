/* Số tin chưa đọc của mọi nhóm trên mục Tin của tôi ở menu (docs 11, mục Tin chưa đọc). Không có tin chưa đọc thì không hiện. */
import { useUnreadPosts } from '../../api/posts';

/**
 * Số tin chưa đọc.
 * @param className  kiểu của số theo chỗ đặt (menu ngang, menu trượt, icon trên thanh trên cùng)
 * @returns          <span>; không có tin chưa đọc: null
 */
export function UnreadPostsCount({ className }: { className?: string }) {
  const total = useUnreadPosts().data?.total ?? 0;
  if (!total) return null;
  return (
    <span className={className} aria-label={`${total} tin chưa đọc`}>
      {total > 99 ? '99+' : total}
    </span>
  );
}
