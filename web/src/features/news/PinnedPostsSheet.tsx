/* Ngăn Tin đã ghim (docs 11, mục Ghim tin): ngăn trượt từ mép phải, thanh tìm / lọc như bảng tin, các tin ghim (ghim sau ở trên), cuộn gần hết thì tải thêm. */
import type { ReactNode } from 'react';
import { POST_MESSAGES, type Post } from '@qlcv/shared';
import type { ListSource } from '../../api/lists';
import { LoadMore } from '../../components/list/LoadMore';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { Sheet } from '../../components/Sheet';
import { TableToolbar } from '../../components/table/TableToolbar';
import { usePostList } from './usePostList';
import styles from './PinnedPostsSheet.module.css';

interface PinnedPostsSheetProps {
  open: boolean;
  onClose: () => void;
  /** tên bảng tin chính; ngăn nhớ tìm, lọc riêng ở `<tableId>.pinned` */
  tableId: string;
  /** nguồn tin ghim (pinnedPostsSource, giữ nguyên tham chiếu) */
  source: ListSource<Post>;
  /** thẻ Tin tức của nhóm đang xem; Tin của tôi: null */
  viewTeamId: string | null;
  /** vẽ một tin (như trên bảng tin), kèm chữ tìm để tô */
  renderPost: (post: Post, searchText: string) => ReactNode;
}

/**
 * Ngăn Tin đã ghim.
 * @param props  xem PinnedPostsSheetProps
 * @returns      Sheet rộng; chỉ tải tin khi đang mở
 */
export function PinnedPostsSheet({ open, onClose, tableId, source, viewTeamId, renderPost }: PinnedPostsSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={POST_MESSAGES.pinnedTitle} wide>
      {open && <PinnedPosts tableId={tableId} source={source} viewTeamId={viewTeamId} renderPost={renderPost} />}
    </Sheet>
  );
}

/**
 * Thân ngăn: dòng giới thiệu, thanh tìm / lọc, các tin.
 * @param props  như PinnedPostsSheetProps (trừ open, onClose)
 * @returns      phần thân
 */
function PinnedPosts({ tableId, source, viewTeamId, renderPost }: Omit<PinnedPostsSheetProps, 'open' | 'onClose'>) {
  const { toolbarProps, searchText, hasCriteria, postsList } = usePostList(`${tableId}.pinned`, source, viewTeamId);
  const errorMessage = loadErrorMessage(postsList.query);

  return (
    <div className={styles.body}>
      <p className={styles.hint}>{viewTeamId === null ? POST_MESSAGES.pinnedMineHint : POST_MESSAGES.pinnedTeamHint}</p>
      <div className={styles.tools}>
        <TableToolbar {...toolbarProps} />
      </div>
      {errorMessage ? (
        <div className={styles.empty}>
          <LoadError message={errorMessage} />
        </div>
      ) : !postsList.query.data ? (
        <p className={styles.empty}>Đang tải tin…</p>
      ) : postsList.rows.length === 0 ? (
        <p className={styles.empty}>{hasCriteria ? POST_MESSAGES.noMatch : POST_MESSAGES.pinnedEmpty}</p>
      ) : (
        postsList.rows.map((post) => renderPost(post, searchText))
      )}
      <LoadMore hasMore={postsList.hasMore} loading={postsList.isLoadingMore} onLoadMore={postsList.loadMore} shownCount={postsList.rows.length} />
    </div>
  );
}
