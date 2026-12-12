/* Bảng tin (newsPage của bản mẫu, docs 11): thẻ Tin tức của nhóm, trang Tin của tôi.
   Thanh trên cùng dùng lại thanh công cụ của bảng, không có Sắp xếp (luôn mới nhất ở trên): ô tìm, Lọc, + Đăng tin (khi đăng được).
   Thanh dính trên cùng khi cuộn: cuộn xuống thì ẩn, cuộn lên là hiện lại ngay (useHideOnScrollDown).
   Tìm, lọc ở máy chủ, nhớ theo bảng (mỗi nhóm một bảng: đổi nhóm thì tìm, lọc về ban đầu). Tin đang chờ đăng luôn ở đầu, không theo tìm / lọc.
   Cuộn tới đâu tải tới đó, mỗi lần POST_PAGE_SIZE tin (useScrollList, docs 09, 11). Tin mình chưa xem hiện trên màn hình thì đánh dấu đã đọc, ghi lượt xem (useMarkReadOnView).
   Bấm ảnh, Phóng to: trình xem tệp toàn màn hình. Sửa, xóa, gỡ tin: chờ 10 giây hoàn tác (usePostActions).
   Nút tròn Tin đã ghim (kèm số tin) ở góc phải dưới mở ngăn trượt từ phải: tin ghim vào nhóm (thẻ Tin tức) / tin mình ghim riêng (Tin của tôi), ghim sau ở trên,
   có tìm / lọc riêng; bảng tin giữ dòng thời gian (docs 11, mục Ghim tin). */
import { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { POST_MESSAGES, POST_PAGE_SIZE, type Post, type SourceFile } from '@qlcv/shared';
import { pageQueryOptions, type ListSource } from '../../api/lists';
import { pinnedPostsSource } from '../../api/posts';
import { useMyTeams } from '../../api/teams';
import { Button } from '../../components/Button';
import { LoadMore } from '../../components/list/LoadMore';
import { NO_LIST_CRITERIA } from '../../components/list/useScrollList';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { TableToolbar } from '../../components/table/TableToolbar';
import { useHideOnScrollDown } from '../../lib/useHideOnScrollDown';
import { FilePreview, type PreviewFile } from '../file-preview/FilePreview';
import { newFilePreview } from '../sources/newSourceFile';
import { PostCard } from './PostCard';
import { PostFormDialog, type PostFormTarget } from './PostFormDialog';
import { PinnedPostsButton } from './PinnedPostsButton';
import { PinnedPostsSheet } from './PinnedPostsSheet';
import { useMarkReadOnView } from './useMarkReadOnView';
import { usePostActions, useWaitingPosts } from './usePostActions';
import { usePostList } from './usePostList';
import styles from './NewsFeed.module.css';

interface NewsFeedProps {
  /** thẻ Tin tức của nhóm đang xem; Tin của tôi: null (thêm cột lọc Nhóm, mỗi tin ghi nhóm sở hữu) */
  viewTeamId: string | null;
  /** tên bảng để nhớ tìm, lọc */
  tableId: string;
  source: ListSource<Post>;
  /** hiện + Đăng tin: Tin của tôi luôn có; thẻ Tin tức khi có Đăng tin ở nhóm */
  canPost: boolean;
  /** thẻ Tin tức: tên nhóm đang xem (Gỡ khỏi nhóm này) */
  viewTeamName?: string;
}

/**
 * Bảng tin.
 * @param props  xem NewsFeedProps
 * @returns      thanh tìm / lọc, các tin
 */
export function NewsFeed({ viewTeamId, tableId, source, canPost, viewTeamName = '' }: NewsFeedProps) {
  const { toolbarProps, searchText, hasCriteria, postsList } = usePostList(tableId, source, viewTeamId);
  const errorMessage = loadErrorMessage(postsList.query);
  const postsRef = useRef<HTMLDivElement>(null);
  useMarkReadOnView(
    postsRef,
    postsList.rows
      .filter((post) => !post.viewed)
      .map((post) => post.id)
      .join(' '),
  );
  const myTeamsQuery = useMyTeams();
  const myTeamIds = useMemo(() => new Set((myTeamsQuery.data ?? []).map((team) => team.id)), [myTeamsQuery.data]);
  // Tệp đang xem và các tệp của tin chứa nó (tin nhiều tệp: dải tab tệp; tin chờ đăng: tệp vừa chọn, không có dải tab)
  const [previewing, setPreviewing] = useState<{ file: PreviewFile; postFiles: SourceFile[] } | null>(null);
  const [formTarget, setFormTarget] = useState<PostFormTarget | null>(null);
  const actions = usePostActions();
  const waitingPosts = useWaitingPosts(viewTeamId);
  const toolsBar = useHideOnScrollDown<HTMLDivElement>();
  // Ngăn Tin đã ghim; số tin trên nút tròn: tổng khi chưa tìm, lọc
  const pinnedSource = useMemo(() => pinnedPostsSource(viewTeamId), [viewTeamId]);
  const pinnedCount = useQuery(pageQueryOptions(pinnedSource, { ...NO_LIST_CRITERIA, page: 1, pageSize: POST_PAGE_SIZE })).data?.total ?? 0;
  const [pinnedOpen, setPinnedOpen] = useState(false);

  /**
   * Một tin đã đăng ở bảng tin hoặc ngăn Tin đã ghim: mở tệp, sửa, xóa, gỡ.
   * @param post   tin
   * @param query  chữ đang tìm (tô trong tin)
   * @returns      PostCard
   */
  const postedCard = (post: Post, query: string) => (
    <PostCard
      key={post.id}
      post={post}
      viewTeamId={viewTeamId}
      viewTeamName={viewTeamName}
      myTeamIds={myTeamIds}
      query={query}
      onOpenFile={(file) => setPreviewing({ file, postFiles: post.files })}
      onEdit={() => setFormTarget({ kind: 'edit', post })}
      onDelete={() => actions.scheduleDelete(post)}
      onUnshare={() => viewTeamId !== null && actions.scheduleUnshare(post, { id: viewTeamId, name: viewTeamName })}
    />
  );

  // Không có tin: đang tìm / lọc · Tin của tôi khi chưa ở nhóm nào · nhóm chưa có tin
  const emptyNote = hasCriteria ? POST_MESSAGES.noMatch : viewTeamId === null && myTeamsQuery.data?.length === 0 ? POST_MESSAGES.noTeams : POST_MESSAGES.empty;

  return (
    <div className={styles.feed}>
      <div ref={toolsBar.markerRef} className={styles.toolsMarker} aria-hidden="true" />
      <div ref={toolsBar.stickRef} className={`${styles.tools} ${toolsBar.hidden ? styles.toolsHidden : ''}`}>
        <TableToolbar
          {...toolbarProps}
          extraButtons={
            canPost && (
              <Button variant="primary" onClick={() => setFormTarget({ kind: 'add', teamId: viewTeamId })}>
                + Đăng tin
              </Button>
            )
          }
        />
      </div>

      <div ref={postsRef} className={styles.posts}>
        {waitingPosts.map(({ post, files }) => (
          <PostCard
            key={post.id}
            post={post}
            viewTeamId={viewTeamId}
            myTeamIds={myTeamIds}
            query=""
            onOpenFile={() => undefined}
            waitingFiles={files}
            onOpenNew={(file) => setPreviewing({ file: newFilePreview(file), postFiles: [] })}
          />
        ))}
        {errorMessage ? (
          <div className={styles.empty}>
            <LoadError message={errorMessage} />
          </div>
        ) : !postsList.query.data ? (
          <p className={styles.empty}>Đang tải tin…</p>
        ) : postsList.rows.length === 0 ? (
          !waitingPosts.length && <p className={styles.empty}>{emptyNote}</p>
        ) : (
          postsList.rows.map((post) => postedCard(post, searchText))
        )}
        <LoadMore hasMore={postsList.hasMore} loading={postsList.isLoadingMore} onLoadMore={postsList.loadMore} shownCount={postsList.rows.length} />
      </div>

      <PinnedPostsButton count={pinnedCount} onOpen={() => setPinnedOpen(true)} />
      <PinnedPostsSheet
        open={pinnedOpen}
        onClose={() => setPinnedOpen(false)}
        tableId={tableId}
        source={pinnedSource}
        viewTeamId={viewTeamId}
        renderPost={postedCard}
      />

      <FilePreview
        file={previewing?.file ?? null}
        tabs={
          previewing
            ? {
                label: 'Tệp của tin',
                files: previewing.postFiles,
                onSelect: (fileId) => setPreviewing({ ...previewing, file: previewing.postFiles.find((file) => file.id === fileId)! }),
              }
            : undefined
        }
        onClose={() => setPreviewing(null)}
      />
      <PostFormDialog
        target={formTarget}
        onClose={() => setFormTarget(null)}
        onSubmit={(owner, result) => (formTarget?.kind === 'edit' ? actions.scheduleSave(formTarget.post, result) : actions.scheduleCreate(owner, result))}
      />
    </div>
  );
}
