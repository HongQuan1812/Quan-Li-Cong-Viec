/* Bảng tin (newsPage của bản mẫu, docs 11): thẻ Tin tức của nhóm, trang Tin của tôi.
   Thanh trên cùng dùng lại thanh công cụ của bảng, không có Sắp xếp (luôn mới nhất ở trên): ô tìm, Lọc, + Đăng tin (khi đăng được).
   Thanh dính trên cùng khi cuộn: cuộn xuống thì ẩn, cuộn lên là hiện lại ngay (useHideOnScrollDown).
   Tìm, lọc ở máy chủ, nhớ theo bảng (mỗi nhóm một bảng: đổi nhóm thì tìm, lọc về ban đầu). Tin đang chờ đăng luôn ở đầu, không theo tìm / lọc.
   Cuộn tới đâu tải tới đó, mỗi lần POST_PAGE_SIZE tin (useScrollList, docs 09, 11). Tin chưa đọc hiện trên màn hình thì đánh dấu đã đọc (useMarkReadOnView).
   Bấm ảnh, Phóng to: trình xem tệp toàn màn hình. Sửa, xóa, gỡ tin: chờ 10 giây hoàn tác (usePostActions). */
import { useEffect, useMemo, useRef, useState } from 'react';
import { POST_MESSAGES, POST_PAGE_SIZE, postListFields, type FieldOption, type Post, type SourceFile } from '@qlcv/shared';
import type { ListSource } from '../../api/lists';
import { useMyTeams } from '../../api/teams';
import { Button } from '../../components/Button';
import { LoadMore } from '../../components/list/LoadMore';
import { useScrollList } from '../../components/list/useScrollList';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { readTableState, saveTableState } from '../../components/table/tableStateStore';
import { TableToolbar } from '../../components/table/TableToolbar';
import { createFilterGroup, isFilterActive, toListFilters, type FilterGroup } from '../../components/table/tableTools';
import { useSearchText } from '../../components/table/useSearchText';
import { useHideOnScrollDown } from '../../lib/useHideOnScrollDown';
import { FilePreview, type PreviewFile } from '../file-preview/FilePreview';
import { newFilePreview } from '../sources/newSourceFile';
import { PostCard } from './PostCard';
import { PostFormDialog, type PostFormTarget } from './PostFormDialog';
import { useMarkReadOnView } from './useMarkReadOnView';
import { usePostActions, useWaitingPosts } from './usePostActions';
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

/** Giá trị rỗng dùng chung khi chưa tải xong, để thanh Lọc không bị tính lại mỗi lần vẽ. */
const NO_FILTER_OPTIONS: Record<string, FieldOption[]> = {};

/**
 * Bảng tin.
 * @param props  xem NewsFeedProps
 * @returns      thanh tìm / lọc, các tin
 */
export function NewsFeed({ viewTeamId, tableId, source, canPost, viewTeamName = '' }: NewsFeedProps) {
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
  const errorMessage = loadErrorMessage(postsList.query);
  const postsRef = useRef<HTMLDivElement>(null);
  useMarkReadOnView(
    postsRef,
    postsList.rows
      .filter((post) => post.unread)
      .map((post) => post.id)
      .join(' '),
  );
  const filterOptions = postsList.filterOptions ?? NO_FILTER_OPTIONS;
  const myTeamsQuery = useMyTeams();
  const myTeamIds = useMemo(() => new Set((myTeamsQuery.data ?? []).map((team) => team.id)), [myTeamsQuery.data]);
  // Tệp đang xem và các tệp của tin chứa nó (tin nhiều tệp: dải tab tệp; tin chờ đăng: tệp vừa chọn, không có dải tab)
  const [previewing, setPreviewing] = useState<{ file: PreviewFile; postFiles: SourceFile[] } | null>(null);
  const [formTarget, setFormTarget] = useState<PostFormTarget | null>(null);
  const actions = usePostActions();
  const waitingPosts = useWaitingPosts(viewTeamId);
  const toolsBar = useHideOnScrollDown<HTMLDivElement>();

  // Không có tin: đang tìm / lọc · Tin của tôi khi chưa ở nhóm nào · nhóm chưa có tin
  const emptyNote = hasCriteria ? POST_MESSAGES.noMatch : viewTeamId === null && myTeamsQuery.data?.length === 0 ? POST_MESSAGES.noTeams : POST_MESSAGES.empty;

  return (
    <div className={styles.feed}>
      <div ref={toolsBar.markerRef} className={styles.toolsMarker} aria-hidden="true" />
      <div ref={toolsBar.stickRef} className={`${styles.tools} ${toolsBar.hidden ? styles.toolsHidden : ''}`}>
        <TableToolbar
          fields={postListFields(viewTeamId)}
          filterOptions={filterOptions}
          query={query}
          onQueryChange={setQuery}
          searchPlaceholder={POST_MESSAGES.searchPlaceholder}
          searchLabel="Tìm tin"
          filters={filters}
          onFiltersChange={setFilters}
          defaultFilterKey={viewTeamId === null ? 'team' : 'by'}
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
          postsList.rows.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              viewTeamId={viewTeamId}
              myTeamIds={myTeamIds}
              query={searchText}
              onOpenFile={(file) => setPreviewing({ file, postFiles: post.files })}
              onEdit={() => setFormTarget({ kind: 'edit', post })}
              onDelete={() => actions.scheduleDelete(post)}
              onUnshare={() => viewTeamId !== null && actions.scheduleUnshare(post, { id: viewTeamId, name: viewTeamName })}
            />
          ))
        )}
        <LoadMore hasMore={postsList.hasMore} loading={postsList.isLoadingMore} onLoadMore={postsList.loadMore} shownCount={postsList.rows.length} />
      </div>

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
